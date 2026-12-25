# Bug reports from players (`--feedback`)

Read this for `--feedback` (`on`, `hidden` or `off`). It puts a **"Report a
bug"** button in the game. A player picks it, writes what went wrong, and
lands on a GitHub issue in the game's repo, already filled in with the
game's details. A screenshot of the moment is on their clipboard, ready to
paste. Those issues are what `--fix #12` fixes.

It's for web games and web exports only, not engine targets.

Write the setting in `design/STATUS.md` (`Feedback: on`, `hidden` or `off`),
so `--change`, `--continue` and `--publish` keep it.

- **`on`** (also plain `--feedback`): the button is always there.
- **`hidden`**: the button appears only after the game is opened once with
  `?feedback` on its address (`https://pp3.synapticnoise.com/?feedback`). The
  game remembers that for that player, in `localStorage`, until they open it
  with `?feedback=off`. For testers, without showing everyone a bug button.
- **`off`**: take it out (both bundled files, the button, the `gameReport`
  calls, and `.github/ISSUE_TEMPLATE/bug.yml`).

Given alone on a finished game (`/gamegen --feedback hidden`), it's a small
change: follow "Changing a finished game" in change.md, with no design
review. With a game description, build it in with everything else. With
`--change`, do both.

## What players need

With a report server (`--feedback-server`, "Filing reports from the game"
below), players need nothing: the game files the report itself. Without
one, reports are filed by the player, from their own GitHub account. That
means:

- **A GitHub account.** The form says so before they submit ("Opens GitHub to
  finish your report"), so nobody is surprised.
- **A repo with issues turned on that they can see.** In a public repo,
  that's anyone. In a private repo, only people with access to it can file a
  report (others get a GitHub page they can't open), which suits a developer
  or testers playing it before it goes public: it's kept, with a warning (see
  "Publishing"). The button only works once the game is published (it needs
  the repo's name), so until then it isn't shown at all.

## Building it

### The component

The form is gh-feedback (github.com/zeveck/gh-feedback), bundled with gamegen
so games stay offline and every game gets the same tested copy. Copy
`${CLAUDE_SKILL_DIR}/templates/feedback/gh-feedback.js` and
`${CLAUDE_SKILL_DIR}/templates/feedback/report.js` into `game/vendor/`
unchanged (on `--change` too, so a game picks up the latest copies). Load
`report.js` in `<head>` (or before the game's first script), so it runs
before the game and an error in the game can't stop it. Load the component
and add the element once, at the end of `<body>`:

```html
<script type="module" src="vendor/gh-feedback.js" data-optional></script>
<gh-feedback id="report" trigger="none" repo="" template="bug.yml" voice gamepad
  heading="Report a bug" types="bug,feature" theme="dark" color="#e0a030"></gh-feedback>
```

- `trigger="none"`: there's no floating button. The game opens it.
- `gamepad`: only for a game with controller support (below).
- `voice`: a **Speak** button, so the player can say what went wrong
  instead of typing it; the words fill the description, and the title
  from the first sentence. It uses the browser's speech-to-text (Chrome,
  Edge, Safari; the form says the browser may send the audio to its
  maker). Where the browser can't (Firefox, the desktop app), the button
  is there only with a report server (`voice-server`, set when publishing:
  "Filing reports from the game"), which writes the recording down; with
  none, `report.js` takes it off in the desktop app, and Firefox shows no
  button.
- `data-optional`: the game plays without the form, so if the host refuses
  it the page isn't loaded again for it ("Files the host refuses" in
  web-target.md). `report.js` stays required: the game calls it.
- `repo` stays empty until publishing fills it in (see publish.md). Empty
  means no button and no shortcut.
- `theme` and `color` (and `popup-color`) match the game's UI: dark or light,
  and its accent color. `heading` matches the button's words.
- The page's CSS gives it the game's font (`gh-feedback { font-family:
  'Fredoka', sans-serif; }`), so the whole form, buttons included, matches.
- With no server set up, it runs in "link mode": no keys, no server.

A game made before `report.js` has these pieces written into its own code.
Leave that alone, or switch it over completely, never half: remove its
shortcut script, `reportShortcut`, `showReport`, the `?feedback` block, the
error listeners, `const fb`, `pauseShot` and the `fb.*` hooks, the
`gh-feedback:open` listener and the CSS; replace `fb?.isOpen`, `fb.open()`
and `fb?.close()` with the `window.gameReport?.` calls below; have pausing
and resuming call `snapshot()` and `resumed()`; and pass its old key prefix
as `key`, so testers keep their `?feedback`.

### Connecting it to the game

`report.js` does the plumbing: the shortcut, `?feedback` and remembering it,
the screenshot, the details sent with the report (the game, its address,
when this version went up, web or desktop app, browser, screen, the game's
state and the last few errors), links in the desktop app, and the style that
lets iPhones type in the form. The game calls it once as it starts (the
calls below use `window.gameReport?.` so the game still runs if the file is
missing):

```js
window.gameReport?.setup({ game: 'Pomegranate Panic 3', key: 'pp3', visibility: 'on',
  state: () => window.__game.state(), pause, grab, releaseAll });
```

- `key`: the game's save-key prefix. `visibility`: `'on'` or `'hidden'`, from
  the setting.
- `state`: the debug hook's (web-target.md). Keep it short and useful:
  screen, level, position, lives, score.
- `pause`: pauses the game the usual way, and does nothing if it's already
  paused (never a toggle). The shortcut calls it; if the game is stuck and it
  fails, the form still opens.
- `grab`: a Promise of the play canvas as a PNG, `() => new Promise((r) =>
  canvas.toBlob(r, 'image/png'))`. In a WebGL (3D) game it calls `render()`
  first, in the same call: the canvas is blank once a frame has been shown.
- `releaseAll`: the input layer's "let go of everything", called as the form
  opens, so nothing is stuck down when the game resumes.
- `letter`: only when the shortcut isn't F (below).
- `padButton`: `8` when the game has controller support and doesn't use
  Select/Back (below), else left out.

Then, in the game:

- **The snapshot.** As the game pauses (from any cause), right after its last
  frame is drawn and before the pause screen, it calls
  `window.gameReport?.snapshot()`, and `window.gameReport?.resumed()` as it resumes. The form
  then shows what the player saw, not the pause menu. HUD or menus made of
  HTML elements aren't in the canvas; the state covers them.
- **While the form is open, the game ignores its own input:** the player is
  typing. Its key, pointer and touch handlers return first thing while
  `window.gameReport?.isOpen()`, before any `preventDefault()` (a touch handler that
  cancels every touch would stop phones from focusing the form's text
  boxes). The form already keeps its own keys, clicks and touches from
  reaching the page, lets go of pointer lock, leaves full screen, and closes
  on Escape, leaving the game on its pause menu.
- **With a controller** (when the game has controller support), the
  `<gh-feedback>` element gets `gamepad`, and the form reads the controller
  itself while it's open: the d-pad moves between its parts, A (✕) presses,
  holding Y (△) talks (with `voice`), X (□) stops speaking or clears the
  description, Start sends, B (○) closes as it's let go, and a line in the
  form names the buttons in the controller's own names (Nintendo's too).
  Only controllers with the standard layout: in Firefox, some don't have
  it, and the form leaves them alone (gamepad.md's controls-screen note
  covers that). So a player
  with only a controller can file a whole report by speaking it. The game's
  input layer keeps tracking button states while the form is open, and skips
  every action, so no press does anything in the game as well. The form
  closes as B is let go, so the game, which saw B held all along, never
  takes it as a press: the game stays on its pause menu. (A
  game made before this, whose input layer calls
  `window.gameReport?.close()` on button 1 itself, can keep doing so: it's
  harmless.)
- **Holding Select to report** (with a controller): if the game doesn't use
  the Select/Back button (standard button 8: Share on a PS5 controller,
  View on Xbox) for anything, pass `padButton: 8` to `setup()`, and holding
  it for 2 seconds opens the report from anywhere, like the shortcut, even
  mid-level. Never a button the game uses, and never instead of the "Report
  a bug" button in the menus, which a controller reaches as it reaches the
  rest. If the game uses Select, leave `padButton` out: the menus are the
  way in. The design says which, next to the controls.

### The button

"Report a bug" goes in the **pause menu** and the **settings** screen (or the
title screen's menu, if there's no settings screen), drawn in the game's own
style like the other buttons, and usable by mouse, touch, keyboard and
controller. Never a floating button over the play area. The menus show it
when `window.gameReport?.shown()` (checked each time they draw, so a repo set later
still shows it), and picking it calls `window.gameReport?.open()`, leaving the game
paused.

In the desktop app (`window.desktop`), there's no address to add
`?feedback` to, so `hidden` means no button there; `on` works as on the web.
The shortcut works in both.

### The shortcut: Ctrl+Shift+F

**Ctrl+Shift+F** opens the report from anywhere, even when the game is stuck
and its menus can't be reached. It works whenever the game has a repo, with
`on` or `hidden`, on the web and in the desktop app. It's Ctrl on a Mac
too (Cmd+Shift+F switches some Mac browsers to full screen).

**Adding the report never changes the game's existing controls.** Not a
key, not a modifier, not how a menu is driven: the shortcut fits around the
game, never the other way round. If one of the game's own keys is Shift or
Ctrl and it also fires as the player presses the shortcut, leave it; the
game pauses a moment later anyway.

It's F even when F is one of the game's keys: the shortcut stops that F from
reaching the game, and F alone never opens it. Only if the game itself uses
Ctrl and Shift together as controls, use another letter the game doesn't
use, from L, X or Z (browsers keep most others), pass it as `letter`, and
write it in the design next to the controls.

With `on`, the controls screen lists it ("Ctrl+Shift+F: report a bug", with
the game's own letter if it isn't F, and "Hold Select: report a bug", in the
game's names for the button, with `padButton`). With `hidden`, it stays off-screen;
gamegen's report to the person mentions it, with the `?feedback` link, for
testers.

## Publishing

Publishing (publish.md) sets it up, in a public or a private repo: it fills
in `repo="<owner>/<repo>"` and adds the issue form
(`${CLAUDE_SKILL_DIR}/templates/feedback/bug.yml`) in step 3, item 7, then
creates the `bug` and `player-report` labels and checks issues are on once
the repo exists (after step 4.1, or "Updating" step 3). In a private repo,
the confirmation and the report warn that only people with access to it can
file a report; with `Feedback: hidden`, the warning goes with the `?feedback`
link. Only `--feedback off`, or the person saying so, takes it out.
With a report server, publishing also sets that up ("Filing reports from
the game", above).

## Filing reports from the game (`--feedback-server`)

With a report server, the form files the report itself: the player presses
Send and it's an issue in the game's repo, with the screenshot, with no
GitHub account and no new tab. It's decided each time the game is
published: on for a game with `--feedback on` or `hidden` in a public repo
when `FEEDBACK_GITHUB_TOKEN` is set in `.env`, and off otherwise (link
mode). `--feedback-server off` keeps a game on GitHub links: write
`Feedback server: off` in `design/STATUS.md` then, and only then, so later
runs keep it (`--feedback-server` alone takes that line out again).
`--feedback-server` on a game without the token says what to set up
(README.md, "Reports without a GitHub account").

- **How it works:** a small Cloudflare Worker per game
  (`<repo>-feedback.<subdomain>.workers.dev`) runs gh-feedback's
  `worker.js` (`${CLAUDE_SKILL_DIR}/templates/feedback/worker.js`, an
  unchanged copy, named in `SOURCE`) and files the issue with the report
  account's token, stored only as the Worker's secret: never in the game,
  the repo or a command line. It keeps the screenshot (in a small Durable
  Object, at an address nobody can guess) and shows it in the issue. It
  answers only the game's own pages in a browser, at most 5 reports a
  minute from one address, and clips long details to fit. A program can
  still send reports to it, so anyone can: if spam comes, deleting the
  Worker (or the token) stops it.
- **Speaking where the browser can't:** in Firefox and the desktop app
  (and browsers like Brave whose own speech service never answers), Speak
  records what the player says (at most a minute) and the Worker turns it
  into text with Cloudflare's Whisper (Workers AI). The account's free
  daily allowance covers about 200 minutes of speech: past it, a free
  account's speaking stops until the next day (the form says to type
  instead), and a paid one is billed, about a twentieth of a cent a minute
  (pennies a day). At most 10 recordings a minute from one address and 300
  a day in all, so a stranger sending recordings with a program can cost a
  paid account a few dollars a day at the very worst; the README says so. The form says the recording
  is sent to the game's server.
- **The report account:** reports show as filed by whichever GitHub account
  the token belongs to: one made for it ("gamefeedback") so they don't show
  the developer's name, or the developer's own. It's never added to the
  game's repo as a collaborator (on a personal repo that's full write
  access, so a leaked token could change the game). Anyone can open an
  issue on a public repo, so it needs none: its token is a classic one with
  `public_repo`. A fine-grained token works only for repos the same
  account owns.
- **Labels:** GitHub drops the labels a non-collaborator asks for, so the
  repo gets `.github/workflows/player-report.yml`
  (`${CLAUDE_SKILL_DIR}/templates/feedback/player-report.yml`, with
  `BOT_LOGIN` set to the report account), which adds `bug` (or
  `enhancement` for a feature) and `player-report` to that account's issues
  with the repo's own token. When the report account is the developer's
  own, it labels their own hand-filed issues too, which is harmless.
- **A public repo only:** the report account can't see a private one. For a
  private repo, the game stays on link mode, and the confirmation and the
  report say why.
- **Players are anonymous:** there's no one to reply to, and anyone can
  send one. Each issue ends "Filed from <address> via gh-feedback", and
  `--fix` treats these as filed by someone else (change.md), whoever's
  account filed them: they wait for the developer's OK.

Nothing changes in the game while it's made: the element has no
`endpoint` until publishing, so it's in link mode, and with `repo` empty
the button isn't shown.

### Publishing it

**Before the confirmation** (with publish.md's step 1 checks, or
"Check" for Cloudflare), when it's on:

1. **The keys.** `publish.sh feedback-check`. It needs the Workers token
   and account of online play (`CLOUDFLARE_WORKERS_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID`; online.md, "Publishing it", step 1) and
   `FEEDBACK_GITHUB_TOKEN`. If one is missing or refused, say which and
   where it comes from (README.md, "Reports without a GitHub account"), and
   offer to publish with GitHub links instead. It prints `account:` (the
   report account's GitHub name) and `token: classic` or `fine-grained`;
   a fine-grained token works only when that account owns the repo: if it
   doesn't, say so (a classic token with `public_repo` is needed) and offer
   links instead. `subdomain: none`: choose the account's workers.dev name
   first, as online.md's step 2 says.
2. **Public or private.** From step 1.5: a private repo stays on link mode
   (above), and nothing below happens.
3. **The Worker's name:** `<repo>-feedback`, in lower case. If the game's
   `<gh-feedback>` already has an `endpoint`, it's that Worker's name, being
   updated. Otherwise `publish.sh online-worker <repo>-feedback`, and use
   the free name it gives (a taken one is someone else's Worker: never
   reuse it). If the repo's name can't make one (it says why), use a
   shorter lower-case one, with only letters, digits and dashes.
4. **Confirm** with the rest of the publish (step 2), in a sentence: "Players'
   bug reports go straight into the repo's issues, with a screenshot, filed
   by <account>, through a small server in your Cloudflare account (free),
   so they don't need a GitHub account." On an update, say so only when it
   changes: switching on, a new account, or switching off.

**Then, in step 3, item 7:**

5. **Deploy:** `publish.sh feedback-server <worker> <owner>/<repo>
   <origins>`, where `<origins>` is the game's addresses as origins (scheme
   and host only: `https://pp3.synapticnoise.com,https://zeveck.github.io`,
   or its `pages.dev` one), plus `app://game` for its desktop app,
   comma-separated. It checks the report account can see the repo and that
   it's public, deploys the Worker, stores the token, checks the Worker
   answers from the game's address (without filing anything), and prints
   `url:`. If it fails, say why (it prints the reason) and offer to publish
   with links instead.
6. **Into the game:** `endpoint="<url>"`, `send-screenshot` and
   `voice-server` on the `<gh-feedback>` element (with `repo`, as now), and the labeling workflow
   copied to `.github/workflows/player-report.yml` with `BOT_LOGIN` set to
   the account name. The issue form (`bug.yml`) is copied as always.

On every update, do all six again (with the same Worker name): the
addresses may have changed, and so may the token, its account (`BOT_LOGIN`)
or gamegen's copy of the worker. It's quick, and nothing is lost: the
screenshots stay where they are.

**When it's off** (`Feedback server: off`, `--feedback off`, no token any
more, or the repo turned private), and the game has an `endpoint`: remove
it, `send-screenshot`, `voice-server` and `player-report.yml`, so the game is back on
links. gamegen never deletes the Worker: the report says it can be deleted
in the Cloudflare dashboard (Workers & Pages), by name, once the old
reports' screenshots aren't needed (they go with it).

**When the token expires or is replaced,** every game's reports stop
until it's published again ("GitHub token invalid or expired" in the
form): the report after a publish that found a new token says so, and that
each game with a report server needs `/gamegen --publish` once.

## Play-testing it

1. With `repo` empty (before publishing), "Report a bug" isn't shown.
2. Set a repo for the test and stub `window.open` so no tab opens, before
   every load, so both survive reloads (with `run-code` and a reload, as in
   gamepad.md):

   ```js
   await page.addInitScript(() => {
     window.__opened = []; window.open = (u) => (window.__opened.push(u), {});
     addEventListener('DOMContentLoaded', () =>
       document.getElementById('report')?.setAttribute('repo', 'test/test'));
   });
   ```

   For `hidden`, load with `?feedback`. Pause, pick "Report a bug" (by mouse,
   by keyboard, and by controller when the game has one): the form opens,
   with a thumbnail of the game, not the pause menu.
3. Type a title, pressing the game's keys (arrows, Space, P, M, Escape last):
   the game doesn't move, unpause or mute while you type, and Escape closes
   the form, leaving the game paused. With a controller, on the pretend
   controller from gamepad.md (each press held 50 ms, then let go): from
   the pause menu, pick "Report a bug" with the controller alone. In the
   form, the button line shows; the d-pad moves a ring between its parts;
   with the pretend speech-to-text (step 7) set up, hold button 3, send it
   words, let go: they're in the description. Button 9 sends it (stub the
   request, as in step 4), and button 1 closes the form, the game still
   paused and unmoved. With `padButton: 8`, mid-level: hold button 8 for
   2.5 s: the form opens over the paused game; 1 s isn't enough.
4. Submit (link mode): the link in `__opened` starts
   `https://github.com/test/test/issues/new?`, and its `description` holds
   the details (game, address, state, errors). The form says the screenshot
   is copied.

   With a report server, test it too, in a load of its own: set `endpoint`,
   `send-screenshot` and `voice-server` as well, in the init script
   (`setAttribute('endpoint', 'https://report.test/feedback')`), and answer
   it with `page.route('https://report.test/**', …)`: 201 with
   `{"issueNumber": 7, "issueUrl": "https://github.com/test/test/issues/7"}`.
   Open the form from the pause menu: the same thumbnail of the game.
   Submit: the request carries the title, the type, the details (game,
   address, state, errors) and `screenshot` (a JPEG `data:` URL of the
   game, not the pause menu), `__opened` stays empty, and the form says
   it's filed, with the link. Answer 429 once, with the Worker's body
   (`{"error": "Too many reports from here just now. Try again in a
   minute."}`): the form shows that and keeps what was typed.
5. **The shortcut:** mid-level, not paused, press Ctrl+Shift+F (or the
   game's own letter): the form opens over the paused game, with a picture of
   the level. Escape leaves the game on its pause menu. Nothing sticks:
   hold an arrow, press the shortcut, release the arrow, Escape, resume, and
   the player doesn't move. Then resume, stop the
   game's loop as a crash would, and press it again: the form still opens.
   To stop the loop, turn off animation frames just long enough for the
   game's next one to be lost, then turn them back on (the form needs them):
   `page.evaluate(() => { const raf = requestAnimationFrame; window.requestAnimationFrame = () => 0; setTimeout(() => { window.requestAnimationFrame = raf; }, 150); })`,
   then wait 300 ms.
6. **Never by accident:** count opens
   (`page.evaluate(() => { const fb = document.getElementById('report'), o = fb.open.bind(fb); window.__reports = 0; fb.open = () => (window.__reports++, o()); })`),
   replay every level's recorded solution, and check `__reports` is still 0.
7. On a phone size: the form fits, and its text boxes take typing.
   **Speaking:** before the load, put a pretend speech-to-text in the page
   (`window.SpeechRecognition = window.webkitSpeechRecognition = class {
   start() { window.__rec = this; } stop() { setTimeout(() => this.onend?.(), 10); }
   abort() { this.stop(); } }`), open the form, press Speak, and send it
   words: `__rec.onresult({ results: [Object.assign([{ transcript: 'I fell through the floor. Near the tree.' }], { isFinal: true })] })`.
   The description shows them, the title says "I fell through the floor",
   and the game didn't move while it listened. Press Stop, then send it.
   With a report server, also through it, in its load: no speech-to-text
   (`delete window.SpeechRecognition; delete window.webkitSpeechRecognition`),
   a pretend microphone (`MediaDevices.prototype.getUserMedia = async () =>
   ({ getTracks: () => [{ stop() {} }] })`) and recorder (`window.MediaRecorder
   = class { static isTypeSupported() { return true; } constructor() { this.state = 'inactive'; }
   start() { this.state = 'recording'; }
   stop() { this.state = 'inactive'; setTimeout(() => { this.ondataavailable?.({ data: new Blob(['a'], { type: 'audio/webm' }) }); this.onstop?.(); }) } }`),
   and `https://report.test/transcribe**` answered with
   `{"text": "Stuck on the ladder."}`: Speak, Stop, and the words appear.
8. For `hidden`: load without `?feedback` in a fresh browser (run step 2's
   init script in the new session too): no button,
   but the shortcut still opens the form. With `?feedback`: button. Again
   without: still there. `?feedback=off`: gone.
9. Screenshot the form over the game, and look at it: readable, in the game's colors and font.

## In the report and README

The README's "How to play" gets one line: "Found a bug? Pause and pick
'Report a bug', or press Ctrl+Shift+F (you'll need a GitHub account)." (with
the game's own letter, if it isn't F; with a report server, without the
part in brackets). For
`hidden`, the README says nothing; the report to the person gives the
`?feedback` address and the shortcut to hand to testers. Either way, the report says that reports arrive as issues in the
game's repo, and `/gamegen --fix #12` fixes one.
