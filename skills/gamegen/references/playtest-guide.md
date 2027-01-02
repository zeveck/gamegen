# Play-testing

The game isn't done until it's been played: every screen, every level, at
every targeted size, with no errors. This guide is for web games; for other
targets, see other-targets.md.

Games with a controller, a "Report a bug" button, save slots or online
play get extra checks: the "Play-testing it" sections of gamepad.md,
feedback.md, saves.md and online.md.

## Set up once

**Work from one folder.** Run every `playwright-cli` command from the project
root (the folder holding `game/`), and don't `cd` elsewhere: `playwright-cli`
reads its settings from `.playwright/cli.config.json` in the current folder,
and its sessions belong to that folder. If the config is missing, create it:

```json
{
  "browser": {
    "browserName": "chromium",
    "launchOptions": { "headless": true, "args": ["--no-sandbox"] }
  },
  "outputDir": ".playwright/output"
}
```

**Serve the game** from the project root, in the background, and leave it
running for the whole play-test (any free port):

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/serve.py" 8123 game
```

It's `python3 -m http.server` with caching turned off (`Cache-Control:
no-store`), on 127.0.0.1 only. The plain server lets the browser keep using
cached files, so a long-lived `playwright-cli` session can go on testing old
code after an edit, without any sign of it. If an earlier session was opened
against a caching server, open a fresh one.

Stop it with the background task controls when you're done. Never use
`kill -9`, `pkill` or `killall`: they can take down other things in the
container.

**Close every browser you open,** on the way out of a failure too:
`playwright-cli -s=<name> close` for each session. Each one costs 1 to 3 GB,
and one left running can take the machine down hours later. Open a second
session alongside a running one only when
`bash "${CLAUDE_SKILL_DIR}/scripts/browsers.sh"` says `room for another: yes`;
before you report, run it again: nothing of yours should be left. Use your
own session names, port and folders, never another helper's.

**The service worker stays off while testing.** The game registers its
offline service worker only when it isn't on `localhost`/`127.0.0.1`, or when
the address has `?sw=1` (see web-target.md). Otherwise a cached copy would
keep serving old files after every fix.

## Open it at each size

Use one session per size, so desktop and phone stay separate:

```bash
playwright-cli -s=desktop open http://127.0.0.1:8123/
playwright-cli -s=desktop resize 1280 720

playwright-cli -s=phone open --device "iPhone 15" http://127.0.0.1:8123/
playwright-cli -s=phone eval "matchMedia('(pointer: coarse)').matches"
```

The device name is case-sensitive: `"iPhone 15"` works, while a lowercase
name silently opens a desktop browser. The last command must print `true`; if
it doesn't, the phone session isn't really a phone.

Test the sizes the platform setting covers:

- **desktop:** 1280x720, and a small window such as 800x600.
- **mobile:** the phone in the game's orientation (`resize 852 393` for
  landscape on an iPhone 15), and the wrong orientation to check the "turn
  your phone" overlay. Turn it there and back (`resize 393 852`, then
  `resize 852 393`) and check `eval "visualViewport.scale"` is still 1 each
  time: a page that zooms out on turning shows everything tiny.
- **both:** all of the above.

**The other kind of device** (for `desktop` or `mobile` games): open it
there too, and check its notice (see "On other devices" in web-target.md).

- **A desktop game, in a phone session** (`--device "iPhone 15"`, or
  `--mobile`). First make sure the session counts as touch-only:
  `eval "navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches"`
  prints `true`.
  - The notice shows, reads well and fits. "Send link to yourself" says
    what it did.
  - "Look around anyway" dismisses it, and after a reload it stays gone.
  - Clear it (`eval "localStorage.clear()"`), reload, and dismiss it with a
    key press. The game must not also start. With controller support, try
    the pretend controller too (gamepad.md).
  - It never shows in the desktop sessions, nor on a Windows computer whose
    browser wrongly claims touch and no mouse. Try that in any game, not only
    these: a page with `hasTouch: true`, `isMobile: true` and a Windows
    `userAgent` shows the same words and layout as the desktop session.
- **A mobile game, in a desktop session:** it plays with a mouse, or says
  why it can't, and a portrait game shows as a centred column with no "turn
  your phone" message.

## Play it with real input

Drive the game the way a player would: real key presses, clicks and touches.
Use JavaScript in the page (`eval`) only to read state, check results and jump
to a level with the debug hook; never to fake the player's actions.

**Single actions** work as separate commands:

```bash
playwright-cli -s=desktop press Enter
playwright-cli -s=desktop eval "JSON.stringify(window.__game.state())"
```

**Timed play** (holding a direction while jumping) doesn't: each command
takes about half a second, and `press` holds a key for a millisecond. Script
the timing inside one `run-code`, which takes a function:

```bash
playwright-cli -s=desktop run-code "async page => {
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.down('Space');
  await page.waitForTimeout(150);
  await page.keyboard.up('Space');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  return await page.evaluate(() => window.__game.state());
}"
```

**Stop a real-time game while you look at it.** It runs on between
commands: one tester lost two matches while reading screenshots. Call
`__game.step(0)` to stop it, press or hold keys as usual, `step(0.1)` to
move it on, and take the screenshot; `__game.setUp(...)` goes straight to a
rare moment (web-target.md, "Stopping time"). Then `__game.resume()`:
judge how it feels, and finish every level, at full speed.

**Touch.** A tap is `page.touchscreen.tap(x, y)`. Holding a button, or two
fingers at once (move and jump), needs the browser's touch events:

```bash
playwright-cli -s=phone run-code "async page => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const move = { x: 80, y: 330, id: 1 }, jump = { x: 780, y: 330, id: 2 };
  await touch('touchStart', [move]);
  await page.waitForTimeout(300);
  await touch('touchStart', [move, jump]);
  await page.waitForTimeout(200);
  await touch('touchEnd', [jump]);   // touchEnd lets go of the fingers it lists: jump up, still moving
  await page.waitForTimeout(300);
  await touch('touchEnd', [move]);
  return await page.evaluate(() => window.__game.state());
}"
```

**Batch steps in one `run-code`.** Each `playwright-cli` command takes a
second or more, so a loop of separate commands (go to each level,
screenshot, read state) soon hits the Bash tool's time limit. Put a loop's
steps in one `run-code` (`page.screenshot({ path })` saves a screenshot from
inside it), and split a long one by level.

Read the controls' real positions from the page (`eval` on their bounding
boxes) rather than guessing coordinates.

**Clicks like a person's.** A person holds a click for about a tenth of a
second; Playwright's default click is near-instant, so it can pass where a
real one fails (when the game redraws the button between press and release).
Click on-screen buttons with a real press: `page.mouse.move(x, y)`,
`page.mouse.down()`, wait about 120 ms, `page.mouse.up()`. On a phone, the
same with `touchStart` and `touchEnd`, as above. Never `el.click()` from
`eval`: it skips the pointer.

## Long runs

A replay of every solution, or a whole-game run, can take a long time, and a
run that's stuck (losing the same fight over and over, waiting on a screen
that never comes) looks just like a healthy one from outside. So every long
run:

- **Reports progress as it goes:** one line per level or fight, with win or
  loss and the time, somewhere you can read while it runs. Not only at the
  end, and not behind a filter that prints at the end.
- **Has limits:** a time limit for the whole run, and a stop after 3
  straight failures at the same place.
- **Gets checked:** look at its progress on a schedule (every few minutes,
  or when you'd expect a level to be done). Only say a run is "still going"
  after checking that it is moving.
- **Starts small:** try a short run first (one or two levels), and estimate
  the whole run's time from it before starting.
- **Reports repeated losses as findings:** a level the run keeps losing is a
  result (a balance problem, or a broken solution), not something to wait
  out.

`playwright-cli run-code` can't `import()` Node modules, so it can't write a
log file itself. Keep progress in the page (for example `window.__runLog`,
pushed to as each level ends) and read it with a separate `eval`
(`playwright-cli -s=desktop eval "() => window.__runLog"`). A long run in
the foreground hits the Bash tool's timeout, so start a long `run-code` with
the Bash tool's `run_in_background` option, or split it into one `run-code`
per level, and check its progress with that `eval` while it runs. A slow
scene can outlast the default 30-second timeout of a click; pass a longer
`timeout` to that call rather than letting the run fail.

## Prove every level can be finished

For each level, record a solution while building it: an input timeline (keys
or touches with timings) that finishes the level, saved as
`design/solutions/level-<n>.json`. The play-test replays each one with
`run-code` from the start of its level (`window.__game.goToLevel(n)`) and
checks `window.__game.state()` says the level is complete. Replay all of them
after every change to levels, physics or controls; a solution that stops
working means the level broke (or the solution needs re-recording, if the
level was meant to change).

A solution recorded outside the browser (by a Node script running the game's
update loop) is only proven once it has been replayed in the browser and
finishes there. Replay it there twice and compare the end states: a solution
that doesn't finish the same way twice isn't proof yet. One made a fixed step
at a time can't be replayed with real key presses (their timing jitters by a
step or two); give the debug hook a `replay(solution)` that feeds its inputs
through the game's own input layer, one per fixed step, and replay it with
that. A replay proves the level can be finished; it isn't playing it, so
still play each level with real input.

Any script that replays the solutions, or checks balance or reachability,
lives in the project's `tools/` folder. It belongs to the game, not this
machine: it's published with the solutions (see publish.md), so a later
change on a fresh machine can replay them.

Generated levels: the generator itself checks each level is solvable before
using it (for example, a search over the moves the player can make), and the
play-test replays a few seeds.

Prove the whole game can be finished, too: at least once, after the last
fixes, play from New Game to the win screen in one run, with real input and
no jumps. Other endings can start from a save made along the way. Have the
next section's recorder on for it.

## Art that's never shown

A finished picture that nobody wired in looks to a player like missing art,
and nothing fails. Load the recorder before the game in the sessions that play
it through, and save what it saw at the end of each:

```bash
mkdir -p .gamegen && rm -f .gamegen/seen-*.txt   # once, before the first session
playwright-cli -s=desktop run-code "async page => { await page.addInitScript({ path: '${CLAUDE_SKILL_DIR}/scripts/seen-art.js' }); await page.reload(); }"
playwright-cli -s=desktop eval "window.__artSeen()" > .gamegen/seen-desktop.txt
python3 "${CLAUDE_SKILL_DIR}/scripts/unseen-art.py" game .gamegen/seen-*.txt
```

The list is for looking into, never a score to bring to zero, and it's only as
good as the run: one that skips half the game lists half its art. For each
picture, check the asset list, then look at it beside what's shown in its
place now:

- On a path the run didn't take: go there and see.
- It makes its moment better: wire it in.
- It was replaced, or doesn't fit: set it aside, with the reason ("Budget" in
  asset-guide.md). Don't use a picture just because it exists.
- You can't tell: leave it, and say so in the report.

## What to check

Work through the design's definition of done. At minimum:

1. **No errors.** `playwright-cli -s=desktop console` after loading and after
   each screen; no errors, and no failed requests (`requests`).
2. **Every screen, and everything they open.** Title, how to play, gameplay,
   pause, level complete, game over, victory, settings, and everything every
   button on them opens (see "Open every screen" below). Each one looks right
   and can be left again.
3. **Every level can be finished:** replay every recorded solution. Play the
   first level from the title screen with no help.
4. **Losing works.** Lose a life and lose the game; retry; nothing gets stuck.
   Then play it wrong (below).
5. **Controls.** Every action on the keyboard; on the phone, every on-screen
   control, holding a button, and two at once. Click every on-screen button
   (pause, mute, map, settings) with a real press ("Clicks like a
   person's" above), and check it does what it says. A mark that says "use
   this" (an arrow, a glow, a line) points at the thing itself, where it's
   drawn.
6. **Audio.** After the first input, `eval "JSON.stringify(window.__game.audioState())"`
   shows the audio context `running`, and it shows muted after the M key and
   after clicking the mute button on screen (each one, on its own). Then
   check every sound is heard the first time it's wanted. In a fresh
   session with the sound files slowed (this machine loads them too fast to
   show it), play from the title into the first level:

   ```bash
   playwright-cli -s=sounds run-code "async page => { await page.route(/\\.(mp3|ogg|wav|m4a|webm)(\\?|$)/, async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue(); }); await page.reload(); }"
   playwright-cli -s=sounds eval "JSON.stringify(window.__game.sounds().filter(([, what]) => what === 'missed'))"
   ```

   It must print `[]`: load what's missed before the screen that wants it
   ("Load sounds by screen" in web-target.md). An empty `sounds()` is a
   broken log, not a pass.
7. **Saving.** Make progress, reload, and check it's still there
   (`localstorage-list`).
8. **Pausing.** Pausing, switching tabs and coming back, and resizing in the
   middle of a level all work.
9. **The first load and screen changes** (see "The first load" and "Screen
   changes, frame by frame" below): the title appears once, in its real
   fonts and art, and nothing jumps afterwards; and no screen flashes
   between two others, from New Game on. Entering each area for the first
   time shows its art (characters, bosses, props) from the first frame, with
   nothing popping in.
10. **Memory over a long session,** in a game with a lot of art. Note the
    browser's memory (`browsers.sh` prints it) after the first level or
    match and again after several different ones: it should level off, not
    climb with each. One game kept the art of every character met, and nine
    matches took it from 1.15 to 2.05 GB; let go of what's no longer shown.
11. **The words on screen** pass the text scanner at every screenshot (see
    "Screenshots").
12. **Offline** (web games that install): on a stamped copy, which caches
   the whole game the way the live site does
   (`bash "${CLAUDE_SKILL_DIR}/scripts/stamp-copy.sh" game <copy folder>`,
   served with `serve.py` on its own port; the unstamped `sw.js` caches only
   what's been visited, so offline it fails in any area not yet seen). In a
   fresh session, open the copy with `?sw=1`, reload once so the service
   worker takes over, then `network-state-set offline`, reload, and play,
   into an area you haven't visited. Close that session after, so the cached
   copy doesn't follow you into later tests. Do this after the last edit to
   the game, with a fresh copy and a fresh session.
13. **Updates and installing** (web games that install), on the stamped copy
   in a fresh session with `?sw=1`, closed afterwards like step 12:
   - **An update:** once the worker is in, change the served `sw.js` (add a
     comment), then call `gamePwa.check(true)`: "Update ready: Restart"
     appears on the title, menus and pause, never during play. Restart
     reloads the page once, and the game is still there afterwards (no reload
     loop, nothing lost).
   - **Installing:** dispatch a fake install offer
     (`const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e);`):
     Settings → App shows Install app; clicking it sets `__prompted`, and
     after `dispatchEvent(new Event('appinstalled'))` the button is gone.
     With Install app showing, screenshot Settings at the smallest size: on
     the stamped copy its version line shows too, as it will online, and
     everything still fits.
   - **iPhone:** with an iPhone user agent, Settings → App shows the Share,
     then Add to Home Screen hint instead of a button.
   - `window.__pwaState()` reports what Settings → App shows, for checking.

## Open every screen

A screen nobody opened is a screen nobody checked. On the title, pause,
game-over and end screens (and settings, and anything else with buttons),
press every button that opens something: credits, help, settings, about,
achievements, a map. Screenshot what it opens, scan its text, and close it
again the way a player would. Read each screen's buttons from the page
(`snapshot`, or `eval` over the visible `button` and `[role=button]`
elements); for menus drawn on the canvas, the debug hook's `buttons()` lists
them (see web-target.md). Do this at every size: a popup that fits a desktop
can run off a phone held sideways.

## Play it wrong

A recorded solution proves the right path works, not that a player who goes
the wrong way can't get stuck. Play it wrong on purpose in the first level
(a curious player's first move is often the wrong way) and wherever a move
can't be taken back (one-way drops, doors that lock, things used up): go the
wrong way first, use things in the wrong order, waste what
can be wasted, fall into the pits. Right after something that opens a
screen a moment later (the last pickup, a goal), pause, or leave at
once. Then check the game can still go on, by
playing. The rule is "No soft-locks" in review-roles.md. If the game has a tool that
proves levels can be finished, have it also prove the reverse: every place
the player can reach can still get to an exit, a checkpoint or the goal.
A guide for the game's kind (`references/genres/`, see SKILL.md) can add
ways to play it wrong; play those too.

## The first load

Screenshots are taken after the page has settled, so they can't show what a
player sees while it loads: text in a stand-in font that then jumps, words
on a blank screen before the art arrives, a button whose label changes.
Film it instead, on a slowed connection, in a fresh session at each size
(open the session, `resize`, then):

```bash
bash "${CLAUDE_SKILL_DIR}/scripts/first-load.sh" phone http://127.0.0.1:8123/ design/screenshots/first-load-phone.png
```

It saves a filmstrip of about 20 frames and prints when the fonts finished
loading and when the picture changed. Look at the filmstrip. The title should
appear once, in its real fonts and with its art, and then stay put: every
change after it appears is a flicker or a jump to fix (see "Looking finished"
in web-target.md). A fade-in as the title appears is fine. The connection is
slowed to make those changes easy to see; how long the load takes on it
isn't a problem in itself.

**The heaviest pictures.** List them, the first screen's (what had loaded
once the title was up, in a fresh session), then the whole game's:

```bash
playwright-cli -s=desktop eval "JSON.stringify(performance.getEntriesByType('resource').filter(e => /\\.(png|jpe?g|webp|gif|avif)(\\?|$)/.test(e.name)).sort((a, b) => b.encodedBodySize - a.encodedBodySize).slice(0, 8).map(e => Math.round(e.encodedBodySize / 1024) + ' KB ' + e.name.split('/').pop()))"
find game -type f \( -name '*.png' -o -name '*.jp*g' -o -name '*.webp' -o -name '*.gif' \) -size +100k -printf '%k KB %p\n' | sort -rn | head -12
```

It's a prompt to look, not a failure: some pictures have to be big. A
painted one that's still a PNG, or lossless, probably doesn't ("Light files"
in asset-guide.md).

## Files the host refuses

Check that the game still starts when the host refuses files (the copy of
`templates/web/load-retry.js` in `index.html`: "Files the host refuses" in
web-target.md), with the game served as for the rest of the play-test:

```bash
node "${CLAUDE_SKILL_DIR}/scripts/refuse-check.cjs" http://127.0.0.1:8123/ design/screenshots/refused
```

It opens the game as it is, then with every one of its files refused once,
then with one code file refused every time, and prints PASS when the second
reaches the first screen and the third ends on the plain "didn't arrive"
message. It waits for the debug hook's screen; give `--ready "<js>"` if the
game says it's ready another way. Look at `refused-plain.png` and
`refused-refused-once.png`: the same screen, with all its art and sound. A
picture or sound that's missing only in the second is one the game loads
some other way (a CSS background, an `<audio>` element): load it through
`fetch` or an `Image` instead.

## Screen changes, frame by frame

A screen that flashes for a frame or two between two others (the game map
between the title and the first story picture, the scene with no dialog box
between two lines of a conversation) never shows in a screenshot: they're
taken once things have settled. The debug hook's frame log shows it (see
web-target.md). Play through, then read it:

- New Game, through any intro, to the first moment the player is in control;
- every chapter card or story picture, and each scripted conversation;
- losing, winning and the ending.

After each, list the screens that showed for half a second or less between
two others:

```bash
playwright-cli -s=desktop eval "(() => { const log = window.__game.frames(); const frames = log.reduce((t, [, n]) => t + n, 0); const flashes = log.filter(([, n], i) => i > 0 && i < log.length - 1 && n <= 30).map(([s, n]) => s + ' x' + n); return JSON.stringify({ frames, changes: log.length, flashes }); })()"
```

- **`frames` is 0 or tiny:** the log isn't working (or a 3D game is still
  in `quiet` mode); fix that first, or the check proves nothing.
- **Each entry in `flashes`** is a screen to fix ("Screens that hand over
  cleanly" in web-target.md), unless it's meant to be there (a fade
  between two screens, or a deliberate one-frame white flash on a hit).
- **Look at the whole log too** (`frames()`): the game view showing between
  two full-screen screens is a flash however long it lasts, unless it's a
  deliberate pause.

## Screenshots

Take a screenshot of every screen and every level at each size, straight into
the design folder:

```bash
playwright-cli -s=desktop screenshot --filename=design/screenshots/desktop-level-2.png
```

Banners and pop-ups that come and go ("Round 2: your turn") need one too, while
they show, at each size: stop time first (web-target.md, "Stopping time"). In
one game a banner broke into four stacked lines, and every ordinary
screenshot missed it.

**Scan the text at every screenshot.** `scripts/scan-text.js` reads the words
on screen the way a player sees them. Load it once before the game, so it
also notices text a canvas draws only once, and then scan:

```bash
playwright-cli -s=desktop run-code "async page => { await page.addInitScript({ path: '${CLAUDE_SKILL_DIR}/scripts/scan-text.js' }); await page.reload(); }"
playwright-cli -s=desktop run-code "async page => {
  return await page.evaluate(() => window.__scanText());
}"
```

It reports these, each with the text and the element:

- `junk`: code or markup showing as text (`undefined`, `NaN`,
  `[object HTMLElement]`, tags, `&amp;`, template braces). Always a bug: fix
  it before going on.
- `orphan`: a heading, button, caption or other short text whose last line
  is one lone word.
- `clipped`: text cut off by its own box (including a "…"), by a box around
  it, or by the edge of the screen.
- `canvas`: this game draws text on a canvas, with some of it. The scanner
  reads that only for junk, so nothing else found is not a pass: look for
  cut-off and split lines in every screenshot, by eye. (A game that draws
  letters from a picture isn't noticed: the same goes for it.)

Clear every `orphan` and `clipped` finding too: fix the cause (see "Looking
finished" in web-target.md), then scan again.

Then look at the screenshots (Read each image), or have a review agent look
at them and report back, to keep your own context free, against the polish
checklist in review-roles.md, plus controls covering the action and things
too small to read on a phone. Copy the best few into `media/screenshots/`
for the README.

## Never silence a check

When a check flags something, fix the cause or make the check more precise.
Never tell it to skip an element: the skip stays after the harmless thing it
was added for changes, and hides the real problem that comes next. If an
exception truly can't be avoided, write down why beside it, take a
screenshot showing it looks right, and check it again whenever the CSS
around it changes.

## When something's broken

Fix it, then play that part again. If something truly can't be made to work,
say so plainly in the report, with what works and what doesn't.

## Without playwright-cli

If `playwright-cli` isn't installed, try `npx playwright` (it may need
`npx playwright install chromium` first) and run the same checks as a short
Playwright script. If no browser automation works at all, check what you can
(replaying solutions headlessly if the game's update loop runs in Node, a
syntax check with `node --check`, loading the page with `curl`), and in the
report, say clearly that the game hasn't been played in a browser and list
what to try first.
