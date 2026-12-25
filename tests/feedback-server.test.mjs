// "Report a bug" filed by the game itself (--feedback-server): the report
// server's files, and publish.sh's feedback commands against a pretend
// Cloudflare, GitHub and wrangler.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skills/gamegen');
const TPL = join(SKILL, 'templates/feedback');
const PUBLISH = join(SKILL, 'scripts/publish.sh');
const ACCT = '0123456789abcdef0123456789abcdef';
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// The template's JSONC, filled in as publish.sh fills it, then parsed.
function filled(name, repo, origins) {
  let t = readFileSync(join(TPL, 'wrangler.jsonc'), 'utf8');
  for (const [k, v] of [['WORKER_NAME', name], ['GAME_REPO', repo], ['GAME_ORIGINS', origins]]) t = t.replaceAll(k, JSON.stringify(v).slice(1, -1));
  return JSON.parse(t.replace(/^\s*\/\/.*$/gm, ''));
}

test('report server: gh-feedback\'s worker, with a per-address limit, the repo and the origins', async () => {
  const cfg = filled('frog-feedback', 'me/frog', 'https://frog.example.com,app://game');
  assert.equal(cfg.main, 'worker.js');
  assert.equal(cfg.workers_dev, true);
  assert.deepEqual(cfg.vars, { GITHUB_REPO: 'me/frog', ALLOWED_ORIGINS: 'https://frog.example.com,app://game' });
  assert.deepEqual(cfg.durable_objects, { bindings: [{ name: 'SHOTS', class_name: 'Shots' }] });
  assert.deepEqual(cfg.migrations, [{ tag: 'v1', new_sqlite_classes: ['Shots'] }]);
  assert.ok((await import(pathToFileURL(join(TPL, 'worker.js')))).Shots, 'the worker has the Shots class its config names');
  assert.deepEqual(cfg.ratelimits, [{ name: 'REPORTS', namespace_id: '1002', simple: { limit: 5, period: 60 } },
    { name: 'VOICE', namespace_id: '1003', simple: { limit: 10, period: 60 } }]);
  assert.deepEqual(cfg.ai, { binding: 'AI' });
  assert.ok(!/token/i.test(JSON.stringify(cfg)), 'no token in the config');
  // A value with a quote can't break out of its string.
  assert.equal(filled('x', 'me/frog', 'https://a.example","GITHUB_TOKEN":"y').vars.ALLOWED_ORIGINS, 'https://a.example","GITHUB_TOKEN":"y');

  // The bundled worker, run with those settings: the game's address files a
  // report, any other site is refused, and too many from one address wait.
  const { default: worker } = await import(pathToFileURL(join(TPL, 'worker.js')));
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url, ...init }); return new Response(JSON.stringify({ number: 7, html_url: 'https://github.com/me/frog/issues/7' }), { status: 201 }); };
  try {
    let left = 1;
    const env = { ...cfg.vars, GITHUB_TOKEN: 'BOTTOKEN', REPORTS: { limit: async () => ({ success: left-- > 0 }) } };
    const post = (origin, body) => worker.fetch(new Request('https://frog-feedback.zeveck.workers.dev/feedback', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) }), env);
    assert.equal((await post('https://evil.example', { title: 'x' })).status, 403);
    const ok = await post('https://frog.example.com', { title: 'Stuck in the wall', type: 'bug', description: 'Level 2', context: { game: 'Frog', state: 's'.repeat(9000) } });
    assert.equal(ok.status, 201);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, 'https://api.github.com/repos/me/frog/issues');
    assert.match(sent[0].headers.Authorization, /Bearer BOTTOKEN/);
    const issue = JSON.parse(sent[0].body);
    assert.match(issue.body, /^\*\*Type:\*\* Bug/, 'the labeling workflow reads the type from the first line');
    assert.match(issue.body, /Filed from https:\/\/frog\.example\.com via/);
    assert.equal((await post('https://frog.example.com', { title: 'again' })).status, 429);
  } finally { globalThis.fetch = realFetch; }

  // SOURCE names where it comes from (the review checks it matches that release).
  assert.match(read('skills/gamegen/templates/feedback/SOURCE'), /worker\.js is an unchanged copy of worker\/worker\.js/);
});

test('report server: the labeling workflow labels only the report account\'s issues, by type', () => {
  const wf = readFileSync(join(TPL, 'player-report.yml'), 'utf8');
  assert.match(wf, /types: \[opened\]/);
  assert.match(wf, /if: github\.event\.issue\.user\.login == 'BOT_LOGIN'/);
  assert.match(wf, /permissions:\n  issues: write\n/);
  assert.match(wf, /startsWith\(github\.event\.issue\.body, '\*\*Type:\*\* Feature'\) && 'enhancement' \|\| 'bug'/);
  assert.match(wf, /--add-label "\$KIND" --add-label player-report/);
  // The issue's own words never reach the shell.
  const run = wf.split('\n').filter((l) => /^\s+run:/.test(l)).join('\n');
  assert.ok(!run.includes('${{'), 'run uses env, not expressions');
});

// publish.sh's feedback commands, against pretend services.
function feedback(dir, args, { github = {}, deployFails = false, answer = 400 } = {}) {
  const bin = join(dir, '.stub-bin');
  mkdirSync(bin, { recursive: true });
  const log = join(dir, 'calls.log');
  writeFileSync(join(bin, 'curl'), `#!${process.execPath}
const fs = require('fs');
const a = process.argv.slice(2);
let method = 'GET', url = '', out = '', dump = '', headers = '';
for (let i = 0; i < a.length; i++) {
  if (a[i] === '-X') method = a[++i];
  else if (a[i] === '-o') out = a[++i];
  else if (a[i] === '-D') dump = a[++i];
  else if (a[i] === '-H') { const h = a[++i]; headers += h.startsWith('@') ? fs.readFileSync(h.slice(1), 'utf8') : h + '\\n'; }
  else if (a[i] === '-w' || a[i] === '--max-time' || a[i] === '--data') i++;
  else if (!a[i].startsWith('-')) url = a[i];
}
fs.appendFileSync(${JSON.stringify(log)}, method + ' ' + url + '\\n');
const gh = ${JSON.stringify({ login: 'gamefeedback', scopes: 'public_repo', ...github })};
if (url === 'https://api.github.com/user') {
  if (!/^Authorization: Bearer (ghp_BOT|github_pat_BOT)$/m.test(headers)) { fs.writeFileSync(out, '{}'); return process.stdout.write('401'); }
  fs.writeFileSync(dump, 'HTTP/2 200\\r\\nx-oauth-scopes: ' + gh.scopes + '\\r\\n\\r\\n');
  fs.writeFileSync(out, JSON.stringify({ login: gh.login }));
  return process.stdout.write('200');
}
const repo = url.startsWith('https://api.github.com/repos/') && [null, url.slice('https://api.github.com/repos/'.length)];
if (repo) {
  const known = { 'me/frog': false, 'me/secret': true, 'gamefeedback/own': false };
  if (!(repo[1] in known)) { fs.writeFileSync(out, '{"message":"Not Found"}'); return process.stdout.write('404'); }
  fs.writeFileSync(out, JSON.stringify({ full_name: repo[1], private: known[repo[1]] }));
  return process.stdout.write('200');
}
if (url.includes('.workers.dev/')) {
  fs.appendFileSync(${JSON.stringify(log)}, 'origin ' + (headers.match(/^Origin: (.*)$/m) || [])[1] + '\\n');
  fs.writeFileSync(out, JSON.stringify({ error: 'Title is required' }));
  return process.stdout.write(${JSON.stringify(String(answer))});
}
const path = url.replace('https://api.cloudflare.com/client/v4/accounts/${ACCT}/workers', '');
const reply = (code, result) => { fs.writeFileSync(out, JSON.stringify({ success: code === 200, errors: [], result })); process.stdout.write(String(code)); };
if (!/^Authorization: Bearer WKTOKEN$/m.test(headers)) return reply(401, null);
if (path === '/scripts') return reply(200, []);
if (path === '/subdomain') return reply(200, { subdomain: 'zeveck' });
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

test('feedback publish: checks both keys, read-only, and never prints them', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.match(feedback(dir, ['feedback-check']).stdout, /FEEDBACK_GITHUB_TOKEN isn't set in \.env \(README\.md, "Reports without a GitHub account"/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_WRONG\n`);
  assert.match(feedback(dir, ['feedback-check']).stdout, /GitHub refused FEEDBACK_GITHUB_TOKEN/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_BOT\n`);
  assert.match(feedback(dir, ['feedback-check'], { github: { scopes: 'read:user' } }).stdout, /tick public_repo/);
  const r = feedback(dir, ['feedback-check']);
  assert.equal(r.stdout, 'online: ok (it can manage Workers in this account)\naccount: gamefeedback\ntoken: classic\nsubdomain: zeveck\n');
  assert.ok(r.calls.split('\n').filter((l) => /^[A-Z]+ /.test(l)).every((l) => l.startsWith('GET ')), 'read-only');
  assert.ok(!/ghp_BOT|WKTOKEN/.test(r.stdout + r.stderr));
  assert.equal(feedback(dir, ['feedback-check'], { github: { scopes: 'repo, workflow' } }).status, 0);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=github_pat_BOT\n`);
  assert.match(feedback(dir, ['feedback-check'], { github: { scopes: '' } }).stdout, /token: fine-grained/);
});

test('feedback publish: deploys the server, stores the token by stdin, and checks it answers', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_BOT\n`);
  const r = feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', 'https://frog.example.com,app://game']);
  assert.equal(r.stdout, 'account: gamefeedback\nurl: https://frog-feedback.zeveck.workers.dev/feedback\n', r.stderr);
  assert.match(r.calls, /wrangler deploy\ntoken=WKTOKEN account=0123/);
  assert.match(r.calls, /worker: same/);
  assert.match(r.calls, /wrangler secret put GITHUB_TOKEN\ntoken=WKTOKEN account=\w+\nstdin=ghp_BOT\n/);
  assert.ok(!/wrangler .*ghp_BOT/.test(r.calls), 'the token is never in the words');
  assert.match(r.calls, /POST https:\/\/frog-feedback\.zeveck\.workers\.dev\/feedback\norigin https:\/\/frog\.example\.com\n/);
  const cfg = JSON.parse(readFileSync(join(dir, 'deployed.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(cfg.name, 'frog-feedback');
  assert.deepEqual(cfg.vars, { GITHUB_REPO: 'me/frog', ALLOWED_ORIGINS: 'https://frog.example.com,app://game' });
  assert.ok(!/ghp_BOT|WKTOKEN/.test(r.stdout + r.stderr));

  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', 'https://frog.example.com'], { deployFails: true }).stdout,
    /A request to the Cloudflare API failed\.\nfeedback: the deploy failed/);
  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', 'https://frog.example.com'], { answer: 500 }).stdout,
    /isn't answering as it should yet \(HTTP 500/);
  assert.match(feedback(dir, ['feedback-server', 'Frog', 'me/frog', 'https://x']).stdout, /can't be a Worker name/);
  // Origins are scheme and host only, or every player would be refused.
  for (const bad of ['https://zeveck.github.io/frog/', 'https://frog.example.com/', 'frog.example.com'])
    assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', `https://ok.example,${bad}`]).stdout, /isn't an origin/, bad);
  assert.equal(feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', 'https://ok.example, http://localhost:8080 ,app://game']).status, 0);
  // The report account must see the repo, and it must be public.
  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/secret', 'https://x.example']).stdout, /me\/secret is private/);
  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/gone', 'https://x.example']).stdout, /can't see me\/gone \(is it private\?/);
  // A fine-grained token only for the account's own repos.
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=github_pat_BOT\n`);
  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'me/frog', 'https://x.example'], { github: { scopes: '' } }).stdout, /fine-grained token, which can't open issues on me\/frog/);
  assert.equal(feedback(dir, ['feedback-server', 'own-feedback', 'gamefeedback/own', 'https://x.example'], { github: { scopes: '' } }).status, 0);
  assert.match(feedback(dir, ['feedback-server', 'frog-feedback', 'frog']).stdout, /^usage: /);
});
