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
function filled(name, repos) {
  let t = readFileSync(join(TPL, 'wrangler.jsonc'), 'utf8');
  for (const [k, v] of [['WORKER_NAME', name], ['GAME_REPOS', repos]]) t = t.replaceAll(k, JSON.stringify(v).slice(1, -1));
  return JSON.parse(t.replace(/^\s*\/\/.*$/gm, ''));
}

test('report server: one for all the games, filing only in their repos, with a limit and screenshots', async () => {
  const cfg = filled('gamegen-feedback', 'me/frog,my-org/pigeon');
  assert.equal(cfg.main, 'worker.js');
  assert.equal(cfg.workers_dev, true);
  assert.deepEqual(cfg.vars, { ALLOWED_REPOS: 'me/frog,my-org/pigeon', ALLOWED_ORIGINS: '*', GAMEGEN_FEEDBACK: '1' });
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
    assert.match(issue.body, /^\*\*Type:\*\* Bug/, 'the labeling workflow reads the type from the first line');
    assert.match(issue.body, /\*Filed via \[gh-feedback\]/, 'the line change.md looks for');
    assert.equal((await post({ title: 'Other game', repo: 'my-org/pigeon' })).status, 201);
    assert.equal(sent[1].url, 'https://api.github.com/repos/my-org/pigeon/issues');
    assert.equal((await post({ title: 'again', repo: 'me/frog' })).status, 429);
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
function feedback(dir, args, { github = {}, deployFails = false, answer = 400, server = null } = {}) {
  // server: null (none yet), { ours: true, repos: '…' }, or { ours: false }.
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
  const known = { 'me/frog': false, 'Me/frog': false, 'my-org/pigeon': false, 'me/secret': true, 'gamefeedback/own': false };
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

test('feedback publish: checks both keys, read-only, and never prints them', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.match(feedback(dir, ['feedback-check']).stdout, /FEEDBACK_GITHUB_TOKEN isn't set in \.env \(README\.md, "Reports without a GitHub account"/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_WRONG\n`);
  assert.match(feedback(dir, ['feedback-check']).stdout, /GitHub refused FEEDBACK_GITHUB_TOKEN/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_BOT\n`);
  assert.match(feedback(dir, ['feedback-check'], { github: { scopes: 'read:user' } }).stdout, /tick public_repo/);
  const r = feedback(dir, ['feedback-check']);
  assert.equal(r.stdout, 'online: ok (it can manage Workers in this account)\naccount: gamefeedback\ntoken: classic\nsubdomain: zeveck\nserver: not yet\n');
  assert.ok(r.calls.split('\n').filter((l) => /^[A-Z]+ /.test(l)).every((l) => l.startsWith('GET ')), 'read-only');
  assert.ok(!/ghp_BOT|WKTOKEN/.test(r.stdout + r.stderr));
  assert.match(feedback(dir, ['feedback-check'], { server: { ours: true, repos: 'me/frog' } }).stdout, /server: set up\n$/);
  assert.match(feedback(dir, ['feedback-check'], { server: { ours: false } }).stdout, /server: taken/);
  assert.equal(feedback(dir, ['feedback-check'], { github: { scopes: 'repo, workflow' } }).status, 0);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=github_pat_BOT\n`);
  assert.match(feedback(dir, ['feedback-check'], { github: { scopes: '' } }).stdout, /token: fine-grained/);
});

test('feedback publish: one server, set up once and kept up to date, filing for each game\'s owner', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=ghp_BOT\n`);
  const cfg = () => JSON.parse(readFileSync(join(dir, 'deployed.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  // The first game sets it up.
  const r = feedback(dir, ['feedback-server', 'me/frog']);
  assert.equal(r.stdout, 'account: gamefeedback\nrepos: me/frog\nurl: https://gamegen-feedback.zeveck.workers.dev/feedback\n', r.stderr);
  assert.match(r.calls, /wrangler deploy\ntoken=WKTOKEN account=0123/);
  assert.match(r.calls, /worker: same/);
  assert.match(r.calls, /wrangler secret put GITHUB_TOKEN\ntoken=WKTOKEN account=\w+\nstdin=ghp_BOT\n/);
  assert.ok(!/wrangler .*ghp_BOT/.test(r.calls), 'the token is never in the words');
  assert.match(r.calls, /POST https:\/\/gamegen-feedback\.zeveck\.workers\.dev\/feedback\n/);
  assert.equal(cfg().name, 'gamegen-feedback');
  assert.equal(cfg().vars.ALLOWED_REPOS, 'me/frog');
  assert.ok(!/ghp_BOT|WKTOKEN/.test(r.stdout + r.stderr));
  // Later games keep the repos it files in, and add theirs once.
  assert.match(feedback(dir, ['feedback-server', 'my-org/pigeon'], { server: { ours: true, repos: 'me/frog' } }).stdout, /repos: me\/frog,my-org\/pigeon\n/);
  assert.equal(cfg().vars.ALLOWED_REPOS, 'me/frog,my-org/pigeon');
  assert.match(feedback(dir, ['feedback-server', 'Me/frog'], { server: { ours: true, repos: 'me/frog, my-org/pigeon' } }).stdout, /repos: me\/frog,my-org\/pigeon\n/);
  // Gamegen's, with no list (or an empty one): just this repo.
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { server: { ours: true } }).stdout, /repos: me\/frog\n/);
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { server: { ours: true, repos: '' } }).stdout, /repos: me\/frog\n/);
  // A Worker by that name that isn't gamegen's is never touched.
  const fresh = mkdtempSync(join(tmpdir(), 'gamegen-feedback-')); t.after(() => rmSync(fresh, { recursive: true, force: true }));
  writeFileSync(join(fresh, '.env'), readFileSync(join(dir, '.env')));
  const other = feedback(fresh, ['feedback-server', 'me/frog'], { server: { ours: false } });
  assert.match(other.stdout, /isn't gamegen's, so it was left alone/);
  assert.ok(!/wrangler/.test(other.calls), 'nothing deployed');

  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { deployFails: true }).stdout,
    /A request to the Cloudflare API failed\.\nfeedback: the deploy failed/);
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { answer: 500 }).stdout,
    /isn't answering as it should yet \(HTTP 500/);
  assert.match(feedback(dir, ['feedback-server', 'frog']).stdout, /^usage: /);
  // The report account must see the repo, and it must be public.
  assert.match(feedback(dir, ['feedback-server', 'me/secret']).stdout, /me\/secret is private/);
  assert.match(feedback(dir, ['feedback-server', 'me/gone']).stdout, /can't see me\/gone \(is it private\?/);
  // A fine-grained token only for the account's own repos.
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\nFEEDBACK_GITHUB_TOKEN=github_pat_BOT\n`);
  assert.match(feedback(dir, ['feedback-server', 'me/frog'], { github: { scopes: '' } }).stdout, /fine-grained token, which can't open issues on me\/frog/);
  assert.equal(feedback(dir, ['feedback-server', 'gamefeedback/own'], { github: { scopes: '' } }).status, 0);
});
