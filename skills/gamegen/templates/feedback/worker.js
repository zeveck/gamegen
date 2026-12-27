// gh-feedback proxy worker
// Setup:
//   1. Edit wrangler.toml: set GITHUB_REPO to your "owner/repo"
//   2. Set ALLOWED_ORIGINS to your site's origin (not "*" in production!)
//   3. npx wrangler secret put GITHUB_TOKEN
//   4. npx wrangler deploy
// Or sign in as a GitHub App (any repo it's installed on, private ones too, with only
// the permissions it has): set GITHUB_APP_ID and the secret GITHUB_APP_KEY (its private
// key, as GitHub gives it) instead of GITHUB_TOKEN.
// One worker for many repos: instead of GITHUB_REPO, set ALLOWED_REPOS to the
// repos (owner/name, comma-separated) it may file in; each report names its repo
// (the component sends it), and only those are accepted.
// To check a repo is set up, POST {"check": true} (with "repo", for ALLOWED_REPOS): it
// answers {"ready": true}, or false with the reason, and files nothing.
// Optional: a REPORTS rate-limit binding (see wrangler.toml) caps reports per address.
// Optional: a SHOTS Durable Object binding (see wrangler.toml) keeps the screenshot a
// page sends (with send-screenshot) and shows it in the issue, served from /shot/<id>.
// Without it, a screenshot sent is left out and the report still goes.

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

// --- Signing in as a GitHub App ---

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textB64url = (s) => b64url(new TextEncoder().encode(s));

/** The app's private key (GitHub's PEM, PKCS#1 or PKCS#8, or its base64) as a CryptoKey. */
async function appKey(pem) {
  let text = String(pem).trim();
  if (!text.includes('-----BEGIN')) { try { text = atob(text.replace(/\s+/g, '')); } catch { /* not base64 */ } }
  const pkcs1 = text.includes('BEGIN RSA PRIVATE KEY');
  const der = Uint8Array.from(atob(text.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  // GitHub hands out PKCS#1; Web Crypto takes PKCS#8: wrap it (rsaEncryption, NULL).
  const pkcs8 = pkcs1 ? derSeq([new Uint8Array([2, 1, 0]),
    derSeq([new Uint8Array([6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0])]).slice(0),
    derTag(4, der)]) : der;
  return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}
function derLen(n) {
  if (n < 128) return [n];
  const out = []; for (let v = n; v > 0; v >>= 8) out.unshift(v & 255);
  return [128 | out.length, ...out];
}
function derTag(tag, body) { return new Uint8Array([tag, ...derLen(body.length), ...body]); }
function derSeq(parts) {
  const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { body.set(p, at); at += p.length; }
  return derTag(0x30, body);
}

/** A JSON Web Token for the app, good for 9 minutes. */
async function appJwt(env) {
  const now = Math.floor(Date.now() / 1000);
  const head = textB64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = textB64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: String(env.GITHUB_APP_ID) }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await appKey(env.GITHUB_APP_KEY), new TextEncoder().encode(`${head}.${claims}`));
  return `${head}.${claims}.${b64url(sig)}`;
}

// Tokens for each repo, kept for most of their hour, per running copy of the worker.
const appTokens = new Map();

/** A token for one repo where the app is installed: { token } or { error, status }. */
async function appToken(env, repo) {
  const kept = appTokens.get(repo.toLowerCase());
  if (kept && kept.until > Date.now()) return { token: kept.token, isPrivate: kept.isPrivate };
  const headers = { 'Authorization': `Bearer ${await appJwt(env)}`, 'Accept': 'application/vnd.github+json',
    'User-Agent': 'gh-feedback-proxy/1.0', 'Content-Type': 'application/json' };
  const inst = await fetch(`https://api.github.com/repos/${repo}/installation`, { headers });
  if (inst.status === 404) return { error: 'The reporting app isn\'t installed on this repository', status: 404 };
  if (inst.status === 401) return { error: 'The reporting app\'s key was refused', status: 401 };
  if (!inst.ok) return { error: 'GitHub API error', status: 502 };
  const { id, suspended_at } = await inst.json();
  if (suspended_at) return { error: 'The reporting app is suspended', status: 403, suspended: true };
  const res = await fetch(`https://api.github.com/app/installations/${id}/access_tokens`, { method: 'POST', headers,
    body: JSON.stringify({ repositories: [repo.split('/')[1]], permissions: { issues: 'write', metadata: 'read' } }) });
  if (!res.ok) return { error: res.status === 422 ? 'The reporting app needs the Issues permission' : 'GitHub API error', status: res.status === 422 ? 403 : 502 };
  const { token, expires_at, repositories } = await res.json();
  const isPrivate = !!(repositories || [])[0]?.private;
  appTokens.set(repo.toLowerCase(), { token, isPrivate, until: Math.min(Date.parse(expires_at) || 0, Date.now() + 3_600_000) - 300_000 });
  return { token, isPrivate };
}

/**
 * Could a report for this repo be filed now? Asks GitHub afresh and files nothing:
 * { ready: true }, or { ready: false, reason, error } with, when the app needs
 * installing, install: the page to do it on.
 */
async function checkRepo(env, repo) {
  const no = (reason, error, more = {}) => ({ ready: false, reason, error, ...more });
  let token = env.GITHUB_TOKEN;
  if (env.GITHUB_APP_ID && env.GITHUB_APP_KEY) {
    appTokens.delete(repo.toLowerCase());     // a kept token could outlive the app's access
    const got = await appToken(env, repo);
    if (got.status === 404) {
      const res = await fetch('https://api.github.com/app', { headers: { 'Authorization': `Bearer ${await appJwt(env)}`,
        'Accept': 'application/vnd.github+json', 'User-Agent': 'gh-feedback-proxy/1.0' } });
      const app = res.ok ? await res.json() : {};
      return no('not_installed', got.error, { ...(app.slug && { app: app.slug, install: `https://github.com/apps/${app.slug}/installations/new` }), ...(app.owner?.login && { owner: app.owner.login }) });
    }
    if (got.suspended) return no('suspended', got.error);
    if (got.error) return no({ 401: 'key_refused', 403: 'no_permission' }[got.status] || 'github', got.error);
    token = got.token;
  }
  const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: { 'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json', 'User-Agent': 'gh-feedback-proxy/1.0' } });
  if (res.status === 401) return no('key_refused', 'GitHub refused the token');
  if (res.status === 404) return no('not_found', 'GitHub can\'t find this repository');
  if (!res.ok) return no('github', 'GitHub API error');
  const info = await res.json();
  if (info.archived) return no('archived', 'This repository is archived, so it takes no issues');
  if (info.has_issues === false) return no('issues_off', 'Issues are turned off in this repository');
  return { ready: true };
}

/** One screenshot, kept in its own Durable Object (SQLite storage). */
export class Shots {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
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
    if (url.pathname !== '/' && url.pathname !== '/feedback') return json({ error: 'Not found' }, 404, cors);
    if (!originAllowed(origin, env)) return json({ error: 'Origin not allowed' }, 403, cors);
    const hasAuth = env.GITHUB_TOKEN || (env.GITHUB_APP_ID && env.GITHUB_APP_KEY);
    if (!hasAuth || !(env.GITHUB_REPO || env.ALLOWED_REPOS)) return json({ error: 'Server misconfigured' }, 500, cors);
    if (env.REPORTS) {
      const key = request.headers.get('CF-Connecting-IP') || 'unknown';
      let ok = true;
      try { ({ success: ok } = await env.REPORTS.limit({ key })); } catch { /* a broken limiter never blocks reports */ }
      if (!ok) return json({ error: 'Too many reports from here just now. Try again in a minute.' }, 429, cors);
    }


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

    // Which repo: GITHUB_REPO, or (with ALLOWED_REPOS) the report's own, if it's listed.
    const normal = (r) => String(r).trim().replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/$/, '');
    let repo;
    if (env.ALLOWED_REPOS) {
      repo = typeof body.repo === 'string' ? normal(body.repo) : '';
      const allowed = env.ALLOWED_REPOS.split(',').map(r => normal(r).toLowerCase()).filter(Boolean);
      if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo) || !allowed.includes(repo.toLowerCase()))
        return json({ error: 'This server doesn\'t file reports for that repository' }, 403, cors);
    } else {
      repo = normal(env.GITHUB_REPO);
    }

    // Only asking whether a report could be filed here: answers, and files nothing.
    if (body.check === true) {
      try { return json(await checkRepo(env, repo), 200, cors); } catch { return json({ error: 'Failed to reach GitHub API' }, 502, cors); }
    }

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
    // As an app, which can make new labels in the repo, only the type's label and
    // the ones ALLOWED_LABELS names, so nobody can fill a repo with labels.
    if (env.GITHUB_APP_ID && env.GITHUB_APP_KEY) {
      const allowed = new Set([TYPE_LABELS[type], 'priority: high', 'priority: critical', ...String(env.ALLOWED_LABELS || '').split(',').map(l => l.trim()).filter(Boolean)]);
      labels = labels.filter(l => allowed.has(l));
    }

    // As a GitHub App (GITHUB_APP_ID and GITHUB_APP_KEY), with a short-lived token
    // for this one repo; else with GITHUB_TOKEN.
    let token = env.GITHUB_TOKEN, isPrivate = false;
    if (env.GITHUB_APP_ID && env.GITHUB_APP_KEY) {
      let got;
      try { got = await appToken(env, repo); } catch { return json({ error: 'Failed to reach GitHub API' }, 502, cors); }
      if (got.error) return json({ error: got.error }, got.status, cors);
      ({ token, isPrivate } = got);
    }
    const gh = (path, init = {}) => fetch(`https://api.github.com${path}`, { ...init,
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json',
        'Accept': 'application/vnd.github+json', 'User-Agent': 'gh-feedback-proxy/1.0' } });

    let ghRes;
    try {
      ghRes = await gh(`/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify({ title: body.title, body: issueBody, labels }) });
    } catch { return json({ error: 'Failed to reach GitHub API' }, 502, cors); }

    // A token refused (the app reinstalled, or this repo taken off it) is dropped,
    // so the next report gets a fresh one.
    if ([401, 403, 404].includes(ghRes.status)) appTokens.delete(repo.toLowerCase());

    if (ghRes.status === 201) {
      const data = await ghRes.json();
      // As an app, add any labels GitHub didn't set at creation (an app with issues
      // access may; a token without push access can't, so it isn't asked).
      const got = new Set((data.labels || []).map(l => (typeof l === 'string' ? l : l.name)));
      const missing = labels.filter(l => !got.has(l));
      if (missing.length && env.GITHUB_APP_ID && env.GITHUB_APP_KEY) {
        try { await gh(`/repos/${repo}/issues/${data.number}/labels`, { method: 'POST', body: JSON.stringify({ labels: missing }) }); } catch { /* the report is filed */ }
      }
      // In a private repo the reporter can't open the issue, so the form doesn't link it
      // (an app's token says whether the repo is private).
      return json({ issueNumber: data.number, issueUrl: data.html_url, ...(isPrivate ? { private: true } : {}) }, 201, cors);
    }

    const errors = { 401: 'GitHub token invalid or expired', 403: 'GitHub rate limit exceeded or insufficient permissions',
      404: 'Repository not found (or private) — check the repo', 422: 'GitHub rejected the issue — check labels and repo settings' };
    return json({ error: errors[ghRes.status] || 'GitHub API error' }, errors[ghRes.status] ? ghRes.status : 502, cors);
  },
};
