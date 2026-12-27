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
  that's anyone. In a private repo (without a report server), only people with access to it can file a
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
  from the first sentence. It uses the browser's own speech-to-text, so
  it's there in Chrome, Edge and Safari (the form says the browser may
  send the audio to its maker), and not in Firefox; in the desktop app
  `report.js` takes it off (Electron can't use it).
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
and resuming call `snapshot()` and `resumed()`; take out any code of its own that
watches for a held Create or Select; and pass its old key prefix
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


Then, in the game:

- **The picture** is the whole page as the player sees it, the canvas with
  the HTML menus, titles and HUD on top: `report.js` redraws it from a copy
  of the page, in the player's browser, without asking for anything. The
  shortcut and holding Create take it before the game pauses. What's typed in
  the page's fields is left blank. Where the page
  can't be redrawn, the game's own picture goes (below); where there's none,
  the details carry a few of the words on the page (never what's typed in a
  field).
- **The snapshot.** As the game pauses (from any cause), right after its last
  frame is drawn and before the pause screen, it calls
  `window.gameReport?.snapshot()`, and `window.gameReport?.resumed()` as it resumes. A
  report from the pause menu then shows the menu, and that last moment of
  play below it (beside it, on a phone held upright).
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
- **Holding Create to report** (with a controller): holding Create
  (standard button 8: View on Xbox, − on Nintendo) for a second opens the
  report from anywhere, like the shortcut. `report.js` watches for it itself
  when the element has `gamepad`, so it works even when the game is stuck or
  never started; the game does nothing to turn it on. A game that uses
  Create for something of its own (often sound) does that as the button is
  **let go**, not as it goes down, and only while the form isn't open:
  a hold has opened the form by then, so it never does both. So when `report.js` or the
  `gamepad` attribute is brought up to date on `--change`, move Create's own
  action in the same change. If Create does something while it's held (a map
  that shows only while it's down, say), don't change it: ask the person.
  Nothing else about the game's controls changes, and the "Report a bug" button stays in the
  menus.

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
key, not a modifier, not how a menu is driven (the one exception: Create's own
action waits for its release, above): the shortcut fits around the
game, never the other way round. If one of the game's own keys is Shift or
Ctrl and it also fires as the player presses the shortcut, leave it; the
game pauses a moment later anyway.

It's F even when F is one of the game's keys: the shortcut stops that F from
reaching the game, and F alone never opens it. Only if the game itself uses
Ctrl and Shift together as controls, use another letter the game doesn't
use, from L, X or Z (browsers keep most others), pass it as `letter`, and
write it in the design next to the controls.

With `on`, the controls screen and How to Play list it ("Ctrl+Shift+F: report a
bug", with the game's own letter if it isn't F, and, with controller support,
"Hold Create: report a bug", in the controller's own name for the button). With `hidden`, it stays off-screen;
gamegen's report to the person mentions it, with the `?feedback` link, for
testers.

## Publishing

Publishing (publish.md) sets it up, in a public or a private repo: it fills
in `repo="<owner>/<repo>"` and adds the issue form
(`${CLAUDE_SKILL_DIR}/templates/feedback/bug.yml`) in step 3, item 7, then
creates the `bug` and `player-report` labels and checks issues are on once
the repo exists (after step 4.1, or "Updating" step 3). In a private repo
without a report server, the confirmation and the report warn that only
people with access to it can file a report; with `Feedback: hidden`, the warning goes with the `?feedback`
link. Only `--feedback off`, or the person saying so, takes it out.
With a report server, publishing also sets that up ("Filing reports from
the game", above).

## Filing reports from the game (`--feedback-server`)

**Is it set up?** `publish.sh feedback-ready <owner>/<repo> [...]` asks the
report server whether it can file in that repo right now, and files nothing
(it answers 5 a minute: for more repos than that, allow the command 10
minutes).
Never leave someone with "it can't tell", and never file a real report to
find out. Run it whenever they ask, and in the report of every publish of a
game with a report server say its answer:
- `reports: ready`: "Bug reports are set up."
- `reports: no`: it says what's wrong and what to do. Pass that on in plain
  words, with its link, as something only they can do ("**One thing only you
  can do:** let your reports app into this game's repo. Open <link>, choose
  <owner>, pick **All repositories**, so new games are covered too, and
  Save."), and offer to check again once they have. The game is fine to
  publish meanwhile: only sending a report fails.
- `reports: can't tell`: do what it says (update the server, or try again),
  then ask it again.

With a report server, the form files the report itself: the player presses
Send and it's an issue in the game's repo, public or private, with the
screenshot, with no GitHub account and no new tab. It's decided each time
the game is published: on for a game with `--feedback on` or `hidden` once
the person has a reports app (`publish.sh feedback-check` says `app:` with
anything but `none`), and off otherwise (link mode): with no Cloudflare
Workers keys, no `endpoint` in the game and nobody asking for
`--feedback-server`, it's off, and there's no need to mention it. `--feedback-server` makes the reports app if there
isn't one yet ("The reports app", below) and turns it on. `--feedback-server
off` keeps a game on GitHub links: write `Feedback server: off` in
`design/STATUS.md` then, and only then, so later runs keep it
(`--feedback-server` alone takes that line out again).

- **The reports app:** a GitHub App on the person's own account, made once
  in a couple of clicks, with one permission, Issues (read and write): it can open
  and label issues, and nothing else (no code, no settings). It's
  installed on their repos (all, or the ones they pick), public or private:
  only repos of the account that made it (an organization's repo stays on
  links). Reports show as filed by the app, under its short name
  ("synaptic-noise-bug-reports [bot]"). There's no second account and no
  token to expire.
- **The server:** one small Cloudflare Worker serves all of the person's
  games: `gamegen-feedback.<subdomain>.workers.dev`, in their Cloudflare
  account, set up the first time a game needs it. It runs gh-feedback's
  `worker.js` (`${CLAUDE_SKILL_DIR}/templates/feedback/worker.js`, an
  unchanged copy, named in `SOURCE`) signed in as the app (its key is the
  Worker's secret: never in a game, a repo or a command line), and files
  each report in the repo the game names, but only in the games' own repos
  (`ALLOWED_REPOS`: each game published with it adds its repo). It adds the
  `bug` (or `enhancement`) and `player-report` labels, keeps the screenshot
  (in a small Durable Object, at an address nobody can guess) and shows it
  in the issue. At most 5 reports a minute from one address, and long
  details are clipped to fit. Anyone can send reports to it with a program
  (that's the point: players have no account): if spam comes, suspending
  the app on GitHub stops it at once, for every game.
- **A private repo works too:** the "filed" screen then says "Thanks, it's
  been sent", without a link the player couldn't open.
- **Players are anonymous:** there's no one to reply to, and anyone can
  send one. Each issue ends "Filed via gh-feedback", and `--fix` treats
  these as filed by someone else (change.md): they wait for the
  developer's OK.

Nothing changes in the game while it's made: the element has no
`endpoint` until publishing, so it's in link mode, and with `repo` empty
the button isn't shown.

### The reports app

Made once, the first time it's needed (on with `--feedback-server`, or the
person asking), never without asking:

1. **Its name,** asked once (with `--no-confirm` too: it's public, on every
   report): suggest one from their gallery's or site's name, else their
   GitHub name ("Synaptic Noise Bug Reports"), at most 34 characters, unique
   on GitHub. Its homepage: their gallery's address, else their GitHub
   profile.
2. **Make it:** `publish.sh feedback-app-setup "<name>" <homepage>` prints
   `open:` and a link. Give them that link, and say all of it up front:
   "Open this, and press **Create GitHub App** on the page GitHub shows.
   You'll then see a page with a code: copy it, and paste it back here."
3. **Save it:** `publish.sh feedback-app-code "<what they pasted>"` (the code
   works once, for an hour). It prints `app:`, `saved:` and `install:`; give
   them the install link: "Choose **All repositories** (or the games you
   want), then **Install**."
4. **Installed?** `publish.sh feedback-check` says `installed: yes`, or no,
   with the install link to give them.

If GitHub refuses the name (taken), ask for another and run step 2 again.

**An app they made by hand,** or a new key for the one they have: on the
app's settings page on GitHub, **Generate a private key** downloads a `.pem`
file. `publish.sh feedback-app-key <that file> [App ID]` checks it with
GitHub and saves it (the App ID is at the top of the same page; it's needed
the first time). An app made by hand needs Issues: Read and write, and no
webhook. They should delete the `.pem` file afterwards.

**After making a new app or key when the server is already there,** run
`publish.sh feedback-server <owner>/<repo> --new-key` once, to give it to the
server.

**Where it's kept:** `~/.config/gamegen/env`, which every game on this
computer finds, whatever folder it's in. The Cloudflare keys can live there
too: `publish.sh keys-everywhere` copies them (and the app's) from the
nearest `.env`. Offer it when a game can't find keys another game has. A
game's own `.env` wins. The app's key is only needed to make the server,
which keeps it from then on: another computer needs just the Cloudflare
keys.

### Publishing it

**Before the confirmation** (with publish.md's step 1 checks, or
"Check" for Cloudflare), when it's on:

1. **The keys.** `publish.sh feedback-check`. It needs the Workers token
   and account of online play (`CLOUDFLARE_WORKERS_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID`; online.md, "Publishing it", step 1); if one is
   missing or refused, say which and where it comes from, and offer to
   publish with GitHub links instead. `app: none`: make it ("The reports
   app"). `app: in the server`: all is well, and its key isn't needed here. `installed: no`: give them the install link. `subdomain: none`:
   choose the account's workers.dev name first, as online.md's step 2 says.
   `server: taken`: a Worker of theirs is already called `gamegen-feedback`
   and isn't gamegen's; say so and publish with links (never touch it).
2. **Confirm** with the rest of the publish (step 2). When `feedback-check`
   said `server: not yet`: "Players' bug reports go straight into the
   repo's issues, with a screenshot, filed by your reports app, through one
   small server in your Cloudflare account (free) that all your games
   share, so players don't need a GitHub account." When it's set up and
   the game is switching on: "…through your games' report server." On an
   update that changes nothing about it, say nothing.

**Then, in step 3, item 7:**

3. **The server:** first, for a new repo, make it now (publish.md, step 4,
   item 1), since the app can't be found on a repo that isn't there yet. Then
   `publish.sh feedback-server <owner>/<repo>`. It checks
   the app is installed on the repo (if not, it prints the install link:
   give it to them, and run it again once they have; for a repo of another
   account, such as an organization, it says the game stays on links),
   deploys (or updates) the one server, adding this repo to the ones it files
   in, checks it answers for this repo (without filing anything), and prints
   `url:`. The app's key is stored only when the server is made. It ends by
   asking the server whether it can file in this repo ("Is it set up?",
   below). `reports: no` after `url:` isn't a failure: use the url and pass on
   what to do. If it stops with no `url:`, say why (it prints the reason) and
   offer to publish with links instead.
4. **Into the game:** `endpoint="<url>"`, `send-screenshot` and
   `labels="player-report"` on the `<gh-feedback>` element (with `repo`, as
   now). The issue form (`bug.yml`) is copied as always.

On every publish of a game with it on, do 3 and 4 again: it's quick, and
it keeps the one server on gamegen's current worker, for every game at
once.

**When it's off** (`Feedback server: off`, `--feedback off`, or no app any
more), and the game has an `endpoint`: remove it, `send-screenshot` and
`labels`, so the game is back on links. Never delete or change the
server, or the app: other games use them.

### Switching a published game over

`/gamegen --feedback-server` on a game that's already published, with
nothing else asked for, is a light change: not a publish, and no full
play-test. It needs `Feedback: on` or `hidden`. With `--feedback-server all`,
do it for each of the person's games that has the form: the ones whose
folders are beside this one (or that they name). List them, and any
gamegen can't do (no folder here, no "Report a bug"), and confirm once for
all of them. One game at a time, 2D before 3D.

1. **Look first.** `git pull --ff-only`; stop if the folder has unfinished
   work or its branch isn't the published one. `publish.sh feedback-check`,
   and "The reports app" above if there's none.
2. **Confirm:** which games, and that players' reports will be filed for
   them, with a screenshot, with no GitHub account ("Publishing it", step 2).
3. **The game's files:** the current `gh-feedback.js` and `report.js` in
   `game/vendor/`; a game with the plumbing in its own code moved to
   `report.js` ("The component"). On the element: `endpoint`,
   `send-screenshot`, `labels="player-report"`, `voice`, and `gamepad` when
   the game has controller support. With a controller: it follows the one in
   use (gamepad.md), and holding Create reports, with Create's own action on
   release ("Connecting it to the game"); its controls list says so. The
   README's line loses "(you'll need a GitHub account)". No other
   control changes. Take out a `Feedback server: off` line.
4. **The server:** `publish.sh feedback-server <owner>/<repo>`, one game at a
   time (two at once can lose one).
5. **Check it,** on the local copy, served as in the play-test:

   ```bash
   node "${CLAUDE_SKILL_DIR}/scripts/feedback-check.cjs" http://127.0.0.1:8123/ design/screenshots/report
   ```

   It opens the form, sends a report to a stand-in (nothing is filed), and,
   with controller support, tries a controller listed twice and holding
   Create. It ends in `PASS`; look at the pictures it saved. A game whose debug
   hook has no `screen` or `scene` needs `--ready "<js>"`, true once its
   title is up. When Create has
   its own action, check by hand too that a tap still does it and a hold
   doesn't. When the plumbing moved to `report.js`, also check "Report a
   bug" in the menus, and that the picture shows the menu and the game.
6. **Put it online:** the check before committing (publish.md, step 3, item
   9), commit, push, and wait for that commit's deploy (step 4.4). Then the
   live page has `endpoint=`.
7. **Tell them** what's switched over, and how to see the new version of a
   game that works offline (publish.md, step 6).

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
   with a thumbnail of the pause menu, and the game as it was below it.
3. Type a title, pressing the game's keys (arrows, Space, P, M, Escape last):
   the game doesn't move, unpause or mute while you type, and Escape closes
   the form, leaving the game paused. With a controller, on the pretend
   controller from gamepad.md (each press held 50 ms, then let go): from
   the pause menu, pick "Report a bug" with the controller alone. In the
   form, the button line shows; the d-pad moves a ring between its parts;
   with the pretend speech-to-text (step 7) set up, hold button 3, send it
   words, let go: they're in the description. Button 9 sends it (stub the
   request, as in step 4), and button 1 closes the form, the game still
   paused and unmoved. Mid-level, hold button 8 for 1.3 s: the form
   opens over the paused game. A tap of 0.3 s doesn't open it, and, if the
   game uses that button, does the game's own action, which the hold never
   does.
4. Submit (link mode): the link in `__opened` starts
   `https://github.com/test/test/issues/new?`, and its `description` holds
   the details (game, address, state, errors). The form says the screenshot
   is copied.

   With a report server, test it too, in a load of its own: set `endpoint`
   and `send-screenshot` as well, in the init script
   (`setAttribute('endpoint', 'https://report.test/feedback')`), and answer
   it with `page.route('https://report.test/**', …)`: 201 with
   `{"issueNumber": 7, "issueUrl": "https://github.com/test/test/issues/7"}`.
   Open the form from the pause menu: the same thumbnail.
   Submit: the request carries the title, the type, the details (game,
   address, state, errors) and `screenshot` (a JPEG of the same picture), `__opened` stays empty, and the form says
   it's filed, with the link. Answer 429 once, with the Worker's body
   (`{"error": "Too many reports from here just now. Try again in a
   minute."}`): the form shows that and keeps what was typed.
5. **The shortcut:** mid-level, not paused, press Ctrl+Shift+F (or the
   game's own letter): the form opens over the paused game, with a picture of
   the level and its HUD, not the pause menu. Escape leaves the game on its pause menu. Nothing sticks:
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
