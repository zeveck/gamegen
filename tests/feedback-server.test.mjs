// "Report a bug" filed by the game itself (--feedback-server): the report
// server's files, and publish.sh's feedback commands against a pretend
// Cloudflare, GitHub and wrangler.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, spawn } from 'node:child_process';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import http from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skills/gamegen');
const TPL = join(SKILL, 'templates/feedback');
const PUBLISH = join(SKILL, 'scripts/publish.sh');
const ACCT = '0123456789abcdef0123456789abcdef';
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// The template's JSONC, filled in as publish.sh fills it, then parsed.
function filled(name, repos) {
  let t = readFileSync(join(TPL, 'wrangler.jsonc'), 'utf8');
  for (const [k, v] of [['WORKER_NAME', name], ['GAME_REPOS', repos]]) t = t.replaceAll(k, JSON.stringify(v).slice(1, -1));
  return JSON.parse(t.replace(/^\s*\/\/.*$/gm, ''));
}

test('report server: one for all the games, filing only in their repos, with a limit and screenshots', async () => {
  const cfg = filled('gamegen-feedback', 'me/frog,my-org/pigeon');
  assert.equal(cfg.main, 'worker.js');
  assert.equal(cfg.workers_dev, true);
  assert.deepEqual(cfg.vars, { ALLOWED_REPOS: 'me/frog,my-org/pigeon', ALLOWED_LABELS: 'player-report', ALLOWED_ORIGINS: '*', GAMEGEN_FEEDBACK: '1' });
  assert.deepEqual(cfg.ratelimits, [{ name: 'REPORTS', namespace_id: '1002', simple: { limit: 5, period: 60 } }]);
  assert.deepEqual(cfg.durable_objects, { bindings: [{ name: 'SHOTS', class_name: 'Shots' }] });
  assert.deepEqual(cfg.migrations, [{ tag: 'v1', new_sqlite_classes: ['Shots'] }]);
  assert.equal(cfg.ai, undefined, 'no speech-to-text on the server');
  assert.ok(!/token/i.test(JSON.stringify(cfg)), 'no token in the config');
  // A value with a quote can't break out of its string.
  assert.equal(filled('x', 'me","GITHUB_TOKEN":"y').vars.ALLOWED_REPOS, 'me","GITHUB_TOKEN":"y');

  // The bundled worker, run with those settings: a game's report goes to the
  // repo it names, another owner's repo is refused, and too many wait.
  const worker = await import(pathToFileURL(join(TPL, 'worker.js')));
  assert.ok(worker.Shots, 'the worker has the Shots class its config names');
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url, ...init }); return new Response(JSON.stringify({ number: 7, html_url: 'https://github.com/me/frog/issues/7' }), { status: 201 }); };
  try {
    let left = 4;   // the limit counts every report, the refused one too
    const env = { ...cfg.vars, GITHUB_TOKEN: 'BOTTOKEN', REPORTS: { limit: async () => ({ success: left-- > 0 }) } };
    const post = (body) => worker.default.fetch(new Request('https://gamegen-feedback.zeveck.workers.dev/feedback', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://frog.example.com' }, body: JSON.stringify(body) }), env);
    assert.equal((await post({ title: 'x', repo: 'someone-else/game' })).status, 403);
    assert.equal((await post({ title: 'x', repo: 'me/not-a-game' })).status, 403, 'only the games, not the owner\'s other repos');
    const ok = await post({ title: 'Stuck in the wall', type: 'bug', repo: 'me/frog', description: 'Level 2', context: { game: 'Frog', state: 's'.repeat(9000) } });
    assert.equal(ok.status, 201);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, 'https://api.github.com/repos/me/frog/issues');
    assert.match(sent[0].headers.Authorization, /Bearer BOTTOKEN/);
    const issue = JSON.parse(sent[0].body);
    assert.match(issue.body, /\*Filed via \[gh-feedback\]/, 'the line change.md looks for');
    assert.equal((await post({ title: 'Other game', repo: 'my-org/pigeon' })).status, 201);
    assert.equal(sent[1].url, 'https://api.github.com/repos/my-org/pigeon/issues');
    assert.equal((await post({ title: 'again', repo: 'me/frog' })).status, 429);
  } finally { globalThis.fetch = realFetch; }

  // SOURCE names where it comes from (the review checks it matches that release).
  assert.match(read('skills/gamegen/templates/feedback/SOURCE'), /worker\.js is an unchanged copy of worker\/worker\.js/);
});

// The reports app's key, made here as GitHub makes them (PKCS#1).
const { privateKey: APP_PEM, publicKey: APP_PUB } = generateKeyPairSync('rsa', { modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const APP_ENV = (extra = '') => `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_APP_ID=4242\nFEEDBACK_APP_SLUG=frog-reports\nFEEDBACK_APP_KEY=${Buffer.from(APP_PEM).toString('base64')}\n${extra}`;

// publish.sh's feedback commands, against pretend services. github: what the
// pretend GitHub answers (installed repos, the app's permission, a refused key).
function feedback(dir, args, { github = {}, deployFails = false, answer = 400, server = null } = {}) {
  // server: null (none yet), { ours: true, repos: '…' }, or { ours: false }.
  const bin = join(dir, '.stub-bin');
  mkdirSync(bin, { recursive: true });
  const log = join(dir, 'calls.log');
  const gh = { installed: ['me/frog', 'me/secret', 'my-org/pigeon', 'Me/frog'], issues: 'write', refuse: false, ...github };
  writeFileSync(join(dir, 'pub.pem'), APP_PUB);
  writeFileSync(join(bin, 'curl'), `#!${process.execPath}
const fs = require('fs'), crypto = require('crypto');
const a = process.argv.slice(2);
let method = 'GET', url = '', out = '', headers = '';
for (let i = 0; i < a.length; i++) {
  if (a[i] === '-X') method = a[++i];
  else if (a[i] === '-o') out = a[++i];
  else if (a[i] === '-H') { const h = a[++i]; headers += h.startsWith('@') ? fs.readFileSync(h.slice(1), 'utf8') : h + '\\n'; }
  else if (a[i] === '-w' || a[i] === '--max-time' || a[i] === '--data' || a[i] === '-D') i++;
  else if (!a[i].startsWith('-')) url = a[i];
}
fs.appendFileSync(${JSON.stringify(log)}, method + ' ' + url + '\\n');
const gh = ${JSON.stringify(gh)};
const send = (code, body) => { fs.writeFileSync(out, JSON.stringify(body)); process.stdout.write(String(code)); };
if (url.startsWith('https://api.github.com/')) {
  // Only the app's own short-lived token, signed with its key, gets in.
  const jwt = ((headers.match(/^Authorization: Bearer (.*)$/m) || [])[1] || '').split('.');
  let ok = false;
  try {
    const claims = JSON.parse(Buffer.from(jwt[1], 'base64url'));
    ok = crypto.createVerify('RSA-SHA256').update(jwt[0] + '.' + jwt[1]).verify(fs.readFileSync(${JSON.stringify(join(dir, 'pub.pem'))}, 'utf8'), Buffer.from(jwt[2], 'base64url'))
      && claims.iss === '4242' && claims.exp - claims.iat <= 660;
  } catch {}
  if (!ok || gh.refuse) return send(401, { message: 'Bad credentials' });
  const path = url.slice('https://api.github.com'.length);
  if (path === '/app') return send(200, { slug: 'frog-reports', name: 'Frog Bug Reports', owner: { login: 'me' }, permissions: { issues: gh.issues, metadata: 'read' } });
  if (path === '/app/installations') return send(200, gh.installed.length ? [{ id: 1 }] : []);
  const m = path.match(/^\\/repos\\/(.+)\\/installation$/);
  if (m) return gh.installed.includes(m[1]) ? send(200, { id: 1 }) : send(404, { message: 'Not Found' });
  return send(404, {});
}
if (url.includes('.workers.dev/')) {
  fs.writeFileSync(out, JSON.stringify({ error: 'Title is required' }));
  return process.stdout.write(${JSON.stringify(String(answer))});
}
const path = url.replace('https://api.cloudflare.com/client/v4/accounts/${ACCT}/workers', '');
const reply = (code, result) => { fs.writeFileSync(out, JSON.stringify({ success: code === 200, errors: [], result })); process.stdout.write(String(code)); };
if (!/^Authorization: Bearer WKTOKEN$/m.test(headers)) return reply(401, null);
if (path === '/scripts') return reply(200, []);
if (path === '/subdomain') return reply(200, { subdomain: 'zeveck' });
if (path === '/scripts/gamegen-feedback/settings') {
  const sv = ${JSON.stringify(server)};
  if (!sv) return reply(404, null);
  const bindings = sv.ours ? [{ type: 'plain_text', name: 'GAMEGEN_FEEDBACK', text: '1' }, ...(sv.repos === undefined ? [] : [{ type: 'plain_text', name: 'ALLOWED_REPOS', text: sv.repos }])] : [{ type: 'plain_text', name: 'SOMETHING', text: 'x' }];
  return reply(200, { bindings });
}
reply(405, null);
`);
  chmodSync(join(bin, 'curl'), 0o755);
  // A pretend wrangler: keeps what it was given (its folder, its words, its input).
  writeFileSync(join(bin, 'wrangler'), `#!/bin/sh
{ echo "wrangler $*"; echo "token=$CLOUDFLARE_API_TOKEN account=$CLOUDFLARE_ACCOUNT_ID"; } >> "${log}"
case "$1" in
  deploy) cp wrangler.jsonc "${join(dir, 'deployed.jsonc')}"; cmp -s worker.js "${join(TPL, 'worker.js')}" && echo "worker: same" >> "${log}"; ${deployFails ? 'echo "✘ [ERROR] A request to the Cloudflare API failed."; exit 1' : 'exit 0'} ;;
  secret) printf 'stdin=%s\\n' "$(cat)" >> "${log}" ;;
esac
`);
  chmodSync(join(bin, 'wrangler'), 0o755);
  const r = spawnSync('bash', [PUBLISH, ...args], { cwd: dir, encoding: 'utf8',
    env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, FEEDBACK_WRANGLER: 'wrangler', FEEDBACK_PAUSE: '0', FEEDBACK_TRIES: '2' } });
  return { ...r, calls: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('feedback publish: checks the Workers key and the reports app, read-only, and never prints the key', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.equal(feedback(dir, ['feedback-check']).stdout, 'online: ok (it can manage Workers in this account)\napp: none\nsubdomain: zeveck\nserver: not yet\n');
  writeFileSync(join(dir, '.env'), APP_ENV());
  const r = feedback(dir, ['feedback-check']);
  assert.equal(r.stdout, 'online: ok (it can manage Workers in this account)\napp: frog-reports (Frog Bug Reports, on me\'s account)\ninstalled: yes\nsubdomain: zeveck\nserver: not yet\n', r.stderr);
  assert.ok(r.calls.split('\n').filter((l) => /^[A-Z]+ /.test(l)).every((l) => l.startsWith('GET ')), 'read-only');
  assert.ok(!r.stdout.includes(APP_PEM.slice(40, 80)) && !/WKTOKEN/.test(r.stdout + r.stderr));
  assert.match(feedback(dir, ['feedback-check'], { github: { installed: [] } }).stdout, /installed: no \(https:\/\/github\.com\/apps\/frog-reports\/installations\/new\)/);
  assert.match(feedback(dir, ['feedback-check'], { github: { issues: 'read' } }).stdout, /permission: the app can't write issues/);
  assert.match(feedback(dir, ['feedback-check'], { github: { refuse: true } }).stdout, /GitHub refused the reports app's key/);
  assert.match(feedback(dir, ['feedback-check'], { server: { ours: true, repos: 'me/frog' } }).stdout, /server: set up\n$/);
  assert.match(feedback(dir, ['feedback-check'], { server: { ours: false } }).stdout, /server: taken/);
  writeFileSync(join(dir, '.env'), APP_ENV().replace(/FEEDBACK_APP_KEY=.*/, 'FEEDBACK_APP_KEY=bm90IGEga2V5'));
  assert.match(feedback(dir, ['feedback-check']).stdout, /FEEDBACK_APP_KEY in \.env isn't a whole key/);
});

test('feedback publish: one server, set up once and kept up to date, signed in as the app, for each game\'s repo', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), APP_ENV());
  const cfg = () => JSON.parse(readFileSync(join(dir, 'deployed.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  // The first game sets it up.
  const r = feedback(dir, ['feedback-server', 'me/frog']);
  assert.equal(r.stdout, 'app: frog-reports\nrepos: me/frog\nurl: https://gamegen-feedback.zeveck.workers.dev/feedback\n', r.stderr);
  assert.match(r.calls, /wrangler deploy\ntoken=WKTOKEN account=0123/);
  assert.match(r.calls, /worker: same/);
  assert.match(r.calls, /wrangler secret put GITHUB_APP_ID\ntoken=WKTOKEN account=\w+\nstdin=4242\n/);
  assert.ok(r.calls.includes(`wrangler secret put GITHUB_APP_KEY\ntoken=WKTOKEN account=${ACCT}\nstdin=${Buffer.from(APP_PEM).toString('base64')}\n`));
  assert.ok(!/wrangler [^\n]*(4242|BEGIN|LS0t)/.test(r.calls), 'the key is never in the words');
  assert.match(r.calls, /POST https:\/\/gamegen-feedback\.zeveck\.workers\.dev\/feedback\n/);
  assert.equal(cfg().name, 'gamegen-feedback');
  assert.equal(cfg().vars.ALLOWED_REPOS, 'me/frog');
  assert.ok(!/GITHUB_TOKEN|GITHUB_APP_KEY/.test(JSON.stringify(cfg())), 'no key in the config');
  // A private repo works, the app being installed there.
  assert.equal(feedback(dir, ['feedback-server', 'me/secret']).status, 0);
  // Later games keep the repos it files in, and add theirs once.
  assert.match(feedback(dir, ['feedback-server', 'my-org/pigeon'], { server: { ours: true, repos: 'me/frog' } }).stdout, /repos: me\/frog,my-org\/pigeon\n/);
  assert.equal(cfg().vars.ALLOWED_REPOS, 'me/frog,my-org/pigeon');
  assert.match(feedback(dir, ['feedback-server', 'Me/frog'], { server: { ours: true, repos: 'me/frog, my-org/pigeon' } }).stdout, /repos: me\/frog,my-org\/pigeon\n/);
  // Gamegen's, with no list (or an empty one): just this repo.
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { server: { ours: true } }).stdout, /repos: me\/frog\n/);
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { server: { ours: true, repos: '' } }).stdout, /repos: me\/frog\n/);
  // A Worker by that name that isn't gamegen's is never touched.
  const fresh = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(fresh, { recursive: true, force: true }));
  writeFileSync(join(fresh, '.env'), APP_ENV());
  const other = feedback(fresh, ['feedback-server', 'me/frog'], { server: { ours: false } });
  assert.match(other.stdout, /isn't gamegen's, so it was left alone/);
  assert.ok(!/wrangler/.test(other.calls), 'nothing deployed');
  // Not installed on the game's repo: the install link, and nothing deployed.
  const notHere = feedback(fresh, ['feedback-server', 'me/other-game']);
  assert.match(notHere.stdout, /isn't installed on me\/other-game: install it at https:\/\/github\.com\/apps\/frog-reports\/installations\/new/);

  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { deployFails: true }).stdout,
    /A request to the Cloudflare API failed\.\nfeedback: the deploy failed/);
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { answer: 500 }).stdout,
    /isn't answering as it should yet \(HTTP 500/);
  assert.match(feedback(dir, ['feedback-server', 'frog']).stdout, /^usage: /);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.match(feedback(dir, ['feedback-server', 'me/frog']).stdout, /no reports app yet \(publish\.sh feedback-app-setup/);
});

// The one-click setup, against a pretend GitHub.
async function pretendGitHub() {
  const seen = [];
  const server = http.createServer((q, r) => {
    seen.push(`${q.method} ${q.url}`);
    const m = q.url.match(/^\/app-manifests\/([^/]+)\/conversions$/);
    if (q.method === 'POST' && m) {
      if (m[1] !== 'GOODCODE123') { r.writeHead(404); return r.end('{}'); }
      r.writeHead(201, { 'content-type': 'application/json' });
      return r.end(JSON.stringify({ id: 99, slug: 'frog-bug-reports', pem: APP_PEM, owner: { login: 'me' }, html_url: 'https://github.com/apps/frog-bug-reports' }));
    }
    r.writeHead(404); r.end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, seen, close: () => server.close() };
}

test('the reports app in one click: GitHub is given its description, and what comes back is saved', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), 'OPENAI_API_KEY=keep-me\n');
  const gh = await pretendGitHub(); t.after(gh.close);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const env = { ...process.env, FEEDBACK_SETUP_PORT: String(port), FEEDBACK_GITHUB_API: gh.url, FEEDBACK_GITHUB_WEB: 'https://github.example', TMPDIR: dir };
  const child = spawn('bash', [PUBLISH, 'feedback-app-setup', 'Frog Bug Reports', 'https://me.example/games'], { cwd: dir, env: { ...env, FEEDBACK_SETUP_WAIT: '20' } });
  t.after(() => child.kill());
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  const until = async (re) => { for (let i = 0; i < 100 && !re.test(out); i++) await new Promise((ok) => setTimeout(ok, 50)); assert.match(out, re); };
  await until(/^open: http:\/\/127\.0\.0\.1:\d+\/\nor: https:\/\/gamegen\.synapticnoise\.com\/reports-app\.html#\S+\n/);
  // The same page from gamegen's site: the description after the #, never sent to the site.
  const or = JSON.parse(decodeURIComponent(out.match(/^or: \S+#(\S+)$/m)[1]));
  assert.equal(or.manifest.name, 'Frog Bug Reports');
  assert.match(or.state, /^[0-9a-f]{32}$/);
  const site = readFileSync(join(ROOT, 'docs/reports-app.html'), 'utf8');
  assert.match(site, /f\.action = 'https:\/\/github\.com\/settings\/apps\/new\?state=' \+ state/);
  assert.match(site, /JSON\.parse\(decodeURIComponent\(location\.hash\.slice\(1\)\)\)/);
  // It only posts an app that sends the code back here and asks for issues alone.
  const checks = site.match(/const perms[\s\S]*?throw new Error\(\);/)[0];
  const ok = (m) => { try { new Function('manifest', checks)(m); return true; } catch { return false; } };
  assert.equal(ok(or.manifest), true, 'what setup prints passes');
  assert.equal(ok({ ...or.manifest, redirect_url: 'https://evil.example/done' }), false);
  assert.equal(ok({ ...or.manifest, default_permissions: { issues: 'write', contents: 'write', metadata: 'read' } }), false);
  assert.equal(ok({ ...or.manifest, public: true }), false);
  assert.equal(ok({ ...or.manifest, hook_attributes: { url: 'https://evil.example', active: true } }), false);
  const start = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  // The page posts the app's description to GitHub's "new app" page, with a state.
  const action = start.match(/action="([^"]+)"/)[1];
  const state = new URL(action).searchParams.get('state');
  assert.equal(action, `https://github.example/settings/apps/new?state=${state}`);
  const manifest = JSON.parse(start.match(/name="manifest" value="([^"]+)"/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  assert.deepEqual(manifest.default_permissions, { issues: 'write', metadata: 'read' });
  assert.equal(manifest.name, 'Frog Bug Reports');
  assert.equal(manifest.public, false);
  assert.equal(manifest.redirect_url, `http://127.0.0.1:${port}/done`);
  assert.equal(manifest.hook_attributes.active, false);
  // Back from GitHub with someone else's state: refused.
  assert.equal((await fetch(`http://127.0.0.1:${port}/done?code=GOODCODE123&state=wrong`)).status, 400);
  // Back with the code: saved, and sent on to install it.
  const done = await (await fetch(`http://127.0.0.1:${port}/done?code=GOODCODE123&state=${state}`)).text();
  assert.match(done, /https:\/\/github\.example\/apps\/frog-bug-reports\/installations\/new/);
  await new Promise((ok) => child.on('exit', ok));
  assert.equal(child.exitCode, 0);
  assert.match(out, /app: frog-bug-reports\nsaved: .*\.env\ninstall: https:\/\/github\.example\/apps\/frog-bug-reports\/installations\/new\n$/);
  assert.ok(!out.includes('PRIVATE KEY') && !out.includes(Buffer.from(APP_PEM).toString('base64').slice(0, 40)), 'the key is never printed');
  const saved = readFileSync(join(dir, '.env'), 'utf8');
  assert.match(saved, /^OPENAI_API_KEY=keep-me\n/);
  assert.match(saved, /\nFEEDBACK_APP_ID=99\nFEEDBACK_APP_SLUG=frog-bug-reports\nFEEDBACK_APP_KEY=[A-Za-z0-9+/=]+\n$/);
  assert.equal(Buffer.from(saved.match(/FEEDBACK_APP_KEY=(.*)/)[1], 'base64').toString(), APP_PEM);
});

test('the reports app from a pasted address, when the page couldn\'t load; a new app replaces the old lines', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), 'FEEDBACK_APP_ID=1\nFEEDBACK_APP_SLUG=old\nFEEDBACK_APP_KEY=old\nGEMINI_API_KEY=x\n');
  const gh = await pretendGitHub(); t.after(gh.close);
  const env = { ...process.env, FEEDBACK_GITHUB_API: gh.url, FEEDBACK_GITHUB_WEB: 'https://github.example', TMPDIR: dir };
  // Not spawnSync: the pretend GitHub runs in this process and must keep answering.
  const runIn = (cwd, arg, e = env) => new Promise((ok) => {
    const c = spawn('bash', [PUBLISH, 'feedback-app-code', arg], { cwd, env: e });
    let stdout = ''; c.stdout.on('data', (d) => { stdout += d; });
    c.on('exit', (status) => ok({ status, stdout }));
  });
  const run = (arg) => runIn(dir, arg);
  assert.match((await run('http://127.0.0.1:8766/done?code=BADCODE999&state=x')).stdout, /didn't accept the code/);
  assert.match((await run('not a code!')).stdout, /isn't a code from GitHub/);
  const r = await run('http://127.0.0.1:8766/done?code=GOODCODE123');
  assert.equal(r.status, 0, r.stdout);
  const saved = readFileSync(join(dir, '.env'), 'utf8');
  assert.equal((saved.match(/FEEDBACK_APP_ID=/g) || []).length, 1);
  assert.match(saved, /^GEMINI_API_KEY=x\n/m);
  assert.match(saved, /FEEDBACK_APP_ID=99\n/);
  // No .env at all: says so before anything is made (setup too), and makes none.
  const none = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(none, { recursive: true, force: true }));
  const before = gh.seen.length;
  const r2 = await runIn(none, 'GOODCODE123', { ...env, TMPDIR: none });
  assert.match(r2.stdout, /no \.env found/);
  assert.equal(gh.seen.length, before, 'the code is never used without somewhere to keep the key');
  const setupNone = spawnSync('bash', [PUBLISH, 'feedback-app-setup', 'X'], { cwd: none, env: { ...env, TMPDIR: none }, encoding: 'utf8' });
  assert.match(setupNone.stdout, /^feedback: no \.env found/);
});
