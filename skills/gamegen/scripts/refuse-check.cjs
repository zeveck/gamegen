// refuse-check.cjs: does the game still start when the host refuses files? ("Files the host refuses" in
// web-target.md and playtest-guide.md.) Opens the game three times in its own browser:
//   1. as it is,
//   2. with every one of the game's own files refused once (a 503), the page itself apart,
//   3. with one code file refused every time: it should end on the plain "didn't arrive" message.
// Each run waits until `ready` is true in the page (default: the debug hook's screen is up and isn't a
// loading one), up to `secs`, and saves a screenshot. Compare runs 1 and 2: the same screen, in its art.
//
//   node refuse-check.cjs <url> <out-prefix> [--ready "<js>"] [--secs 60] [--code src/some.js] [--rate 0.05]
//
// --code names the code file for run 3 (default: the first own script the page asks for after itself, but
// the Report a bug form's, which the game plays without).
// Exit code 0 when run 2 reaches ready and run 3 shows the message. Playwright comes with playwright-cli:
// $(npm root -g)/@playwright/cli/node_modules/playwright-core.
'use strict';
const path = require('path');
const { execSync } = require('child_process');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const [url, out] = args;
if (!url || !out) { console.error('usage: node refuse-check.cjs <url> <out-prefix> [--ready "<js>"] [--secs 60] [--code src/x.js]'); process.exit(2); }
const READY = opt('--ready', "window.__game && window.__game.state && (function (s) { var n = s && (s.screen || s.scene); return n && !/load|boot/i.test(n); })(window.__game.state())");
const SECS = +opt('--secs', 60), RATE = +opt('--rate', 1);
// --rate p: in run 2, each file is refused on its first ask with chance p (a fixed sequence), not always
let seed = 7; const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let pw;
for (const t of [process.env.PLAYWRIGHT_CORE, 'playwright-core', path.join(execSync('npm root -g').toString().trim(), '@playwright/cli/node_modules/playwright-core')].filter(Boolean)) { try { pw = require(t); break; } catch (e) { /* next */ } }
if (!pw) { console.error('playwright-core not found: set PLAYWRIGHT_CORE'); process.exit(2); }

(async () => {
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page0 = new URL(url).pathname;
  let code = opt('--code', null), result = {};
  const run = async (name, refuse) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage(), asked = {}, errors = [];
    let refused = 0, loads = 0;
    page.on('load', () => loads++);
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== new URL(url).origin) return r.continue();
      const f = u.pathname, n = (asked[f] = (asked[f] || 0) + 1);
      if (!code && f !== page0 && r.request().resourceType() === 'script' && !/gh-feedback|report\.js|other-devices|pwa\.js/.test(f)) code = f;
      if (f !== page0 && refuse(f, n)) { refused++; return r.fulfill({ status: 503, body: 'Service Unavailable' }); }
      return r.continue();
    });
    const t0 = Date.now();
    await page.goto(url).catch(() => {});
    let ready = false, message = '';
    while (Date.now() - t0 < SECS * 1000) {
      await page.waitForTimeout(700);
      const s = await page.evaluate(`[!!(${READY}), [...document.querySelectorAll('[role=alert]')].filter((e) => e.getClientRects().length > 0 && /arrive/i.test(e.textContent)).map((e) => e.textContent)[0] || '']`).catch(() => [false, '']);
      ready = s[0]; message = s[1];
      if (ready || message) break;
    }
    if (ready) await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}-${name}.png` }).catch(() => {});
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    console.log(`${name}: ${ready ? 'READY' : message ? 'MESSAGE' : 'STUCK'} after ${secs} s, ${refused} refused, ${loads} page load(s)${message ? `: "${message}"` : ''}${errors.length ? `, page errors: ${errors.slice(0, 3).join(' | ')}` : ''}`);
    await ctx.close();
    return { ready, message };
  };
  result.plain = await run('plain', () => false);
  const pick = {};
  result.once = await run('refused-once', (f, n) => n === 1 && (RATE >= 1 || (pick[f] ??= chance() < RATE)));
  result.never = code ? await run('code-never', (f) => f === code) : { message: '' };
  if (code) console.log(`(run 3 refused ${code} every time)`);
  await browser.close();
  const ok = result.plain.ready && result.once.ready && (!code || !!result.never.message);
  if (!code) console.log('(no code file of its own to refuse: run 3 skipped)');
  console.log(ok ? 'PASS' : 'FAIL');
  process.exit(ok ? 0 : 1);
})();
