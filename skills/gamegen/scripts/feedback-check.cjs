// feedback-check.cjs: does a game's "Report a bug" open and send? ("Switching a published game over" in
// feedback.md.) Opens the game in its own browser, with the report server answered by a stand-in, so
// nothing is ever filed, and with a pretend controller that's listed twice, the first a copy that never
// changes. Checks, in a published (endpoint set) game:
//   1. the form has its server settings, and the bundled files are gamegen's current ones,
//   2. Ctrl+Shift+F opens it, and Send sends the title, the game's details and a screenshot that isn't blank,
//      on a title screen too,
//   3. with controller support: a press is noticed despite the dead copy (when the game's state() says
//      what's in use), a tap of Create doesn't open the form, and holding it for a second does.
//
//   node feedback-check.cjs <url of the local copy> <out-prefix> [--ready "<js>"] [--secs 60]
//
// `ready` is as in refuse-check.cjs. Saves a screenshot of the form each time it opens. Exit code 0 when
// everything passes.
'use strict';
const path = require('path'), fs = require('fs');
const { execSync } = require('child_process');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const [url, out] = args;
if (!url || !out) { console.error('usage: node feedback-check.cjs <url> <out-prefix> [--ready "<js>"] [--secs 60]'); process.exit(2); }
const READY = opt('--ready', "window.__game && window.__game.state && (function (s) { var n = s && (s.screen || s.scene); return n && !/load|boot/i.test(n); })(window.__game.state())");
const SECS = +opt('--secs', 60);
let pw;
for (const t of [process.env.PLAYWRIGHT_CORE, 'playwright-core', path.join(execSync('npm root -g').toString().trim(), '@playwright/cli/node_modules/playwright-core')].filter(Boolean)) { try { pw = require(t); break; } catch (e) { /* next */ } }
if (!pw) { console.error('playwright-core not found: set PLAYWRIGHT_CORE'); process.exit(2); }

(async () => {
  let failed = 0;
  const say = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
  // 2D canvases on the processor (several times faster here), WebGL still there for 3D games.
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    const sent = [];
    // Everything but the game's own files is answered here: no report can leave.
    await page.route((u) => u.origin !== new URL(url).origin && /^https?:$/.test(u.protocol), (r) => {
      const q = r.request();
      if (q.method() !== 'POST') return r.abort();
      sent.push({ url: q.url(), body: (q.postDataBuffer() || Buffer.alloc(0)).toString('latin1') });
      return r.fulfill({ status: 201, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ issueNumber: 7, issueUrl: 'https://github.com/test/test/issues/7' }) });
    });
    await page.addInitScript({ path: path.join(__dirname, 'fake-gamepad.js') });
    await page.addInitScript(() => { window.__pad.deadCopy(); window.open = () => null; });
    await page.goto(url);
    const attrs = await page.evaluate(() => { const f = document.getElementById('report'); return f && Object.fromEntries([...f.attributes].map((a) => [a.name, a.value])); });
    if (!attrs) { say(false, 'the page has <gh-feedback id="report">'); return; }
    say(!!attrs.repo && /^https:\/\/.+\/feedback$/.test(attrs.endpoint || '') && 'send-screenshot' in attrs && attrs.labels === 'player-report', 'the form names its repo and the report server');
    for (const f of ['gh-feedback.js', 'report.js']) {
      const got = await page.evaluate(async (f) => { const r = await fetch('vendor/' + f); return r.ok ? r.text() : ''; }, f);
      say(got === fs.readFileSync(path.join(__dirname, '../templates/feedback', f), 'utf8'), `vendor/${f} is the current one`);
    }
    const until = async (js, secs) => { for (const t = Date.now(); Date.now() - t < secs * 1000;) { if (await page.evaluate(js).catch(() => false)) return true; await page.waitForTimeout(150); } return false; };
    if (!await until(`!!(${READY})`, SECS)) { say(false, `the game is ready within ${SECS} s`); return; }
    const OPEN = "!!document.getElementById('report').isOpen";
    const pad = 'gamepad' in attrs;
    const press = async (i, ms) => { await page.evaluate((i) => window.__pad.button(i, true), i); await page.waitForTimeout(ms); await page.evaluate((i) => window.__pad.button(i, false), i); await page.waitForTimeout(200); };

    await page.keyboard.press('Control+Shift+KeyF');
    say(await until(OPEN, 5), 'Ctrl+Shift+F opens the form');
    await page.waitForTimeout(800);
    // The picture is drawn while the form is open; a player is still typing by then.
    await until("!document.getElementById('report').shadowRoot.querySelector('.shot').hidden", 20);
    await page.screenshot({ path: `${out}-form.png` });
    await page.evaluate(() => { const s = document.getElementById('report').shadowRoot; s.querySelector('#ghf-desc').value = 'gamegen check: the door is stuck. Second sentence.'; s.querySelector('.submit-btn').click(); });
    for (let i = 0; i < 200 && !sent.length; i++) await page.waitForTimeout(100);
    const body = sent[0]?.body || '';
    say(sent[0]?.url === attrs.endpoint, 'Send goes to the report server (a stand-in here)');
    say(body.includes(`"repo":"${attrs.repo}"`) && body.includes('"title":"gamegen check: the door is stuck"') && body.includes('"player-report"'), 'with the repo, the label, and a title from the description');
    say(/"state":"\{/.test(body) && /"browser":"/.test(body), "with the game's state and details");
    say(/filename="screenshot\.jpg"/.test(body) && body.length > 5000, 'with a screenshot');
    const shot = body.match(/filename="screenshot\.jpg"\r\n[^]*?\r\n\r\n([^]*?)\r\n--/);
    if (shot) fs.writeFileSync(`${out}-sent.jpg`, Buffer.from(shot[1], 'latin1'));
    const real = shot && await page.evaluate(async (b64) => {
      const im = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
      const g = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d');
      g.drawImage(im, 0, 0, 64, 36);
      const d = g.getImageData(0, 0, 64, 36).data;
      return !d.every((v, i) => Math.abs(v - d[i % 4]) < 8);
    }, Buffer.from(shot[1], 'latin1').toString('base64'));
    say(real, "the screenshot isn't blank");
    await page.evaluate(() => document.getElementById('report').close());
    await page.waitForTimeout(500);

    if (pad) {
      await page.evaluate(() => window.__pad.button(13, true));
      await page.evaluate(() => window.__pad.connect());
      await page.waitForTimeout(200);
      await page.evaluate(() => window.__pad.button(13, false));
      await page.waitForTimeout(200);
      await press(13, 120);
      const input = await page.evaluate(() => window.__game?.state?.()?.input);
      if (input === undefined) console.log("     (the game's state() doesn't say what's in use: check by hand that it follows the controller)");
      else say(/pad|controller/i.test(typeof input === 'string' ? input : JSON.stringify(input)), `a press is noticed with a dead copy listed first (input: ${JSON.stringify(input)})`);
      await press(8, 300);
      say(!await page.evaluate(OPEN), "a tap of Create doesn't open it");
      await page.evaluate(() => window.__pad.button(8, true));
      say(await until(OPEN, 4), 'holding Create opens it');
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${out}-hold.png` });
      await page.evaluate(() => window.__pad.button(8, false));
    } else console.log('     (the form has no `gamepad` attribute: right only if the game has no controller support)');
    say(sent.length === 1, 'one report sent in all');
  } finally {
    await browser.close();
    console.log(failed ? 'FAIL' : 'PASS');
    process.exitCode = failed ? 1 : 0;
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
