// gh-feedback proxy worker
// Setup:
//   1. Edit wrangler.toml: set GITHUB_REPO to your "owner/repo"
//   2. Set ALLOWED_ORIGINS to your site's origin (not "*" in production!)
//   3. npx wrangler secret put GITHUB_TOKEN
//   4. npx wrangler deploy
// Optional: a REPORTS rate-limit binding (see wrangler.toml) caps reports per address.
// Optional: a SHOTS Durable Object binding (see wrangler.toml) keeps the screenshot a
// page sends (with send-screenshot) and shows it in the issue, served from /shot/<id>.
// Without it, a screenshot sent is left out and the report still goes.
// Optional: an AI binding (Workers AI) turns recordings sent to /transcribe into text
// (voice-server), with a VOICE rate-limit binding to cap them per address, and
// (with SHOTS) a daily total of VOICE_PER_DAY recordings.

const TYPE_LABELS = { bug: 'bug', feature: 'enhancement', question: 'question', ui: 'ui', docs: 'documentation', performance: 'performance' };
const TYPE_DISPLAY = { bug: 'Bug', feature: 'Feature Request', question: 'Question', ui: 'UI', docs: 'Documentation', performance: 'Performance' };
const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const MAX_LABEL_LENGTH = 50;      // GitHub's own limit on a label name
const MAX_CONTEXT_BYTES = 8000;   // JSON size of the context object, once clipped
const MAX_CONTEXT_VALUE = 1500;   // characters in one context value
const MAX_CONTEXT_ROWS = 40;
const MAX_BODY_BYTES = 32768;     // the whole request, apart from a screenshot
const MAX_SHOT_BYTES = 1_000_000; // one screenshot

/**
 * A screenshot sent as a file (multipart) -> { bytes, ext, type }, or a reason
 * it isn't one. Its kind comes from its first bytes, never from what it claims,
 * so nothing but a picture is ever served as one.
 */
async function readShot(file) {
  if (file.size > MAX_SHOT_BYTES) return { error: 'Screenshot too large', status: 413 };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...b) => b.every((v, i) => bytes[i] === v);
  const webpTag = String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP';
  const kind = starts(0xFF, 0xD8, 0xFF) ? ['jpg', 'image/jpeg']
    : starts(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A) ? ['png', 'image/png']
    : starts(0x52, 0x49, 0x46, 0x46) && webpTag ? ['webp', 'image/webp'] : null;
  if (!kind) return { error: 'Screenshot must be a JPEG, PNG or WebP picture', status: 400 };
  return { bytes, ext: kind[0], type: kind[1] };
}

/** The request's body, stopping as soon as it passes cap bytes (then null). */
async function readCapped(request, cap) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    let chunk;
    try { chunk = await reader.read(); } catch { return new Uint8Array(0); }
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > cap) { reader.cancel().catch(() => {}); return null; }
    parts.push(chunk.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out;
}

// Speaking a report where the browser can't turn speech into text (voice-server):
// the recording goes to /transcribe, and Workers AI's Whisper writes it down.
const MAX_AUDIO_BYTES = 1_000_000;   // a minute of speech is well under this
const VOICE_PER_DAY = 300;           // recordings a day in all, so nobody can run up the bill (VOICE_PER_DAY overrides)
const AUDIO_TYPES = /^audio\/(webm|ogg|mp4|mpeg|x-m4a|aac|wav)$/;

async function transcribe(request, env, url, origin, cors) {
  if (!env.AI) return json({ error: 'Not found' }, 404, cors);
  if (!originAllowed(origin, env)) return json({ error: 'Origin not allowed' }, 403, cors);
  if (env.VOICE) {
    let ok = true;
    try { ({ success: ok } = await env.VOICE.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' })); } catch { /* never blocks */ }
    if (!ok) return json({ error: 'Too many recordings from here just now. Try again in a minute.' }, 429, cors);
  }
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!AUDIO_TYPES.test(type)) return json({ error: 'Send the recording as audio (webm, ogg, mp4 or wav)' }, 415, cors);
  if (Number(request.headers.get('Content-Length')) > MAX_AUDIO_BYTES) return json({ error: 'Recording too long' }, 413, cors);
  const audio = await readCapped(request, MAX_AUDIO_BYTES);
  if (audio === null) return json({ error: 'Recording too long' }, 413, cors);
  if (!audio.length) return json({ text: '' }, 200, cors);
  // A daily total, kept in the SHOTS storage when there is one: past it, speaking
  // stops until tomorrow (UTC), whoever's sending.
  if (env.SHOTS) {
    let n = 0;
    try {
      const day = new Date().toISOString().slice(0, 10);
      n = Number(await (await env.SHOTS.get(env.SHOTS.idFromName('voice-' + day)).fetch('https://shot/count', { method: 'POST' })).text());
    } catch { /* never blocks */ }
    if (n > (Number(env.VOICE_PER_DAY) || VOICE_PER_DAY))
      return json({ error: 'Speaking has been used a lot today: type it instead.' }, 503, cors);
  }
  const lang = /^[a-z]{2}\b/i.exec(url.searchParams.get('lang') || '')?.[0].toLowerCase();
  let result;
  try {
    // The bytes go as they are (no re-encoding), with their type.
    result = await env.AI.run('@cf/openai/whisper-large-v3-turbo',
      { audio: { body: new Response(audio).body, contentType: type }, ...(lang ? { language: lang } : {}) });
  } catch {
    // Past the account's daily allowance, or the model unavailable: say so plainly.
    return json({ error: 'Speaking isn\'t available right now: type it instead.' }, 503, cors);
  }
  return json({ text: typeof result?.text === 'string' ? result.text.trim().slice(0, 2000) : '' }, 200, cors);
}

/** One screenshot, kept in its own Durable Object (SQLite storage). */
export class Shots {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    // A day's count of recordings (one object per day, by name), for the daily cap.
    if (new URL(request.url).pathname === '/count') {
      const n = ((await this.storage.get('n')) || 0) + 1;
      await this.storage.put('n', n);
      return new Response(String(n));
    }
    if (request.method === 'PUT') {
      await this.storage.put('shot', { bytes: await request.arrayBuffer(), type: request.headers.get('Content-Type') });
      return new Response(null, { status: 204 });
    }
    const shot = await this.storage.get('shot');
    if (!shot) return new Response('Not found', { status: 404 });
    return new Response(shot.bytes, { headers: { 'Content-Type': shot.type } });
  }
}

/** Clip a context object to fit: each value, then the last rows if still too big. */
function fitContext(ctx) {
  // Never cut a character in two (an emoji is two UTF-16 units).
  const clip = (s, n) => {
    if (s.length <= n) return s;
    let end = n - 1;
    if (/[\uD800-\uDBFF]/.test(s[end - 1])) end--;
    return s.slice(0, end) + '…';
  };
  const text = (v) => {
    if (typeof v === 'string') return v;
    try { return JSON.stringify(v) ?? String(v); } catch { return String(v); } // circular, BigInt
  };
  const rows = Object.entries(ctx).slice(0, MAX_CONTEXT_ROWS)
    .map(([k, v]) => [clip(String(k), 60), clip(text(v), MAX_CONTEXT_VALUE)]);
  while (rows.length && JSON.stringify(Object.fromEntries(rows)).length > MAX_CONTEXT_BYTES) rows.pop();
  return rows;
}

/** Stop "@name" from pinging a GitHub user (a zero-width space after the @). */
function noMentions(s) {
  return String(s).replace(/(^|[^\w])@(?=\w)/g, '$1@\u200B');
}

/** Make a value safe inside one cell of a Markdown table. */
function escCell(s) {
  return noMentions(String(s)
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([|`*_~])/g, '\\$1'));
}

function corsHeaders(origin, env) {
  const ao = env.ALLOWED_ORIGINS || '*';
  const allowedOrigin = ao === '*' ? '*' : (originAllowed(origin, env) ? origin : 'null');
  return { 'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
}

function originAllowed(origin, env) {
  const ao = env.ALLOWED_ORIGINS || '*';
  return ao === '*' || ao.split(',').map(s => s.trim()).includes(origin);
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '*';
    const cors = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    // A stored screenshot, for the issue (GitHub fetches it from its own servers).
    const shotPath = /^\/shot\/([0-9a-f-]{36})\.(jpg|png|webp)$/.exec(url.pathname);
    if (shotPath && (request.method === 'GET' || request.method === 'HEAD')) {
      if (!env.SHOTS) return new Response('Not found', { status: 404 });
      const res = await env.SHOTS.get(env.SHOTS.idFromName(shotPath[1])).fetch('https://shot/get');
      if (!res.ok) return new Response('Not found', { status: 404 });
      return new Response(request.method === 'HEAD' ? null : res.body, { headers: {
        'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      } });
    }
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, cors);
    if (url.pathname === '/transcribe') return transcribe(request, env, url, origin, cors);
    if (url.pathname !== '/' && url.pathname !== '/feedback') return json({ error: 'Not found' }, 404, cors);
    if (!originAllowed(origin, env)) return json({ error: 'Origin not allowed' }, 403, cors);
    if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return json({ error: 'Server misconfigured' }, 500, cors);
    if (env.REPORTS) {
      const key = request.headers.get('CF-Connecting-IP') || 'unknown';
      let ok = true;
      try { ({ success: ok } = await env.REPORTS.limit({ key })); } catch { /* a broken limiter never blocks reports */ }
      if (!ok) return json({ error: 'Too many reports from here just now. Try again in a minute.' }, 429, cors);
    }

    // Normalize GITHUB_REPO — accept full URL or owner/repo
    const repo = env.GITHUB_REPO.replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/$/, '');

    const tooBig = () => json({ error: 'Report too large' }, 413, cors);
    // A report is JSON; with a screenshot, it's a form: the JSON as "report"
    // and the picture as the file "screenshot" (read as bytes: no decoding).
    const contentType = request.headers.get('Content-Type') || '';
    const multipart = /^multipart\/form-data\b/i.test(contentType);
    const cap = MAX_BODY_BYTES + (multipart ? MAX_SHOT_BYTES + 4096 : 0);
    if (Number(request.headers.get('Content-Length')) > cap) return tooBig();
    // Read at most cap bytes, whatever the request claims (or doesn't).
    const raw = await readCapped(request, cap);
    if (raw === null) return tooBig();
    let text, file = null;
    if (multipart) {
      let form;
      try { form = await new Response(raw, { headers: { 'Content-Type': contentType } }).formData(); } catch { return json({ error: 'Invalid form' }, 400, cors); }
      text = form.get('report');
      if (typeof text !== 'string') return json({ error: 'Invalid form' }, 400, cors);
      const f = form.get('screenshot');
      if (f && typeof f === 'object') file = f;
    } else {
      text = new TextDecoder().decode(raw);
    }
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return tooBig();
    let body;
    try { body = JSON.parse(text); } catch { return json({ error: 'Invalid JSON' }, 400, cors); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Body must be a JSON object' }, 400, cors);

    if (!body.title || typeof body.title !== 'string' || !body.title.trim().length) return json({ error: 'Title is required' }, 400, cors);
    if (body.title.length > 120) return json({ error: 'Title must be 120 characters or fewer' }, 400, cors);
    const type = body.type || 'bug';
    if (typeof type !== 'string' || !Object.hasOwn(TYPE_LABELS, type)) return json({ error: 'Invalid type — must be bug, feature, question, ui, docs, or performance' }, 400, cors);
    if (body.description != null && typeof body.description !== 'string')
      return json({ error: 'Description must be a string' }, 400, cors);
    if (body.description && body.description.length > 2000)
      return json({ error: 'Description must be 2000 characters or fewer' }, 400, cors);
    if (body.severity != null && body.severity !== '' && !SEVERITIES.includes(body.severity))
      return json({ error: 'Invalid severity — must be low, medium, high, or critical' }, 400, cors);
    const hasContext = body.context != null && typeof body.context === 'object' && !Array.isArray(body.context);
    const contextRows = hasContext ? fitContext(body.context) : [];

    // Kept only when there's somewhere to keep it; without SHOTS it's left out.
    let shot = null;
    if (file && env.SHOTS) {
      shot = await readShot(file);
      if (shot.error) return json({ error: shot.error }, shot.status, cors);
    }

    const desc = body.description ? noMentions(body.description) : 'No description provided.';
    let issueBody = `**Type:** ${TYPE_DISPLAY[type]}\n\n`;
    if (body.severity) issueBody += `**Severity:** ${body.severity}\n\n`;
    issueBody += `${desc}\n\n`;
    if (shot) {
      const id = crypto.randomUUID();
      try {
        const put = await env.SHOTS.get(env.SHOTS.idFromName(id)).fetch('https://shot/put',
          { method: 'PUT', headers: { 'Content-Type': shot.type }, body: shot.bytes });
        if (put.ok) issueBody += `![Screenshot](${url.origin}/shot/${id}.${shot.ext})\n\n`;
      } catch { /* the report still goes, without the picture */ }
    }
    if (contextRows.length) {
      issueBody += `<details>\n<summary>Context</summary>\n\n| Key | Value |\n|-----|-------|\n`;
      issueBody += contextRows.map(([k, v]) => `| ${escCell(k)} | ${escCell(v)} |`).join('\n');
      issueBody += `\n\n</details>\n\n`;
    }
    // Which site sent it, when only named sites may (with "*" any page could claim any origin).
    const from = (env.ALLOWED_ORIGINS || '*') !== '*' ? ` from ${escCell(origin)}` : '';
    issueBody += `---\n*Filed${from} via [gh-feedback](https://github.com/zeveck/gh-feedback)*`;

    let labels = [TYPE_LABELS[type]];
    if (Array.isArray(body.labels)) {
      for (const l of body.labels) {
        if (typeof l !== 'string' || !l.trim() || l.length > MAX_LABEL_LENGTH) continue;
        if (!labels.includes(l)) labels.push(l);
      }
    }
    labels = labels.slice(0, 10);

    let ghRes;
    try {
      ghRes = await fetch(`https://api.github.com/repos/${repo}/issues`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${env.GITHUB_TOKEN}`, 'Content-Type': 'application/json',
          'Accept': 'application/vnd.github+json', 'User-Agent': 'gh-feedback-proxy/1.0' },
        body: JSON.stringify({ title: body.title, body: issueBody, labels }),
      });
    } catch { return json({ error: 'Failed to reach GitHub API' }, 502, cors); }

    if (ghRes.status === 201) {
      const data = await ghRes.json();
      return json({ issueNumber: data.number, issueUrl: data.html_url }, 201, cors);
    }

    const errors = { 401: 'GitHub token invalid or expired', 403: 'GitHub rate limit exceeded or insufficient permissions',
      404: 'Repository not found — check GITHUB_REPO', 422: 'GitHub rejected the issue — check labels and repo settings' };
    return json({ error: errors[ghRes.status] || 'GitHub API error' }, errors[ghRes.status] ? ghRes.status : 502, cors);
  },
};
