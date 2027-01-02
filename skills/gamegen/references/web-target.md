# Web games (the default target)

A gamegen web game is a plain web page: HTML, CSS and JavaScript, with no
build step, no frameworks to install and nothing loaded from the internet
while playing. Anyone can serve the `game/` folder with any static server, or
publish it on GitHub Pages, and it works on desktop and on phones, online or
offline. Hoard Hopper (github.com/zeveck/hoardhopper) is a good example of
the result.

## Layout

```
game/
  index.html            the page: canvas, touch controls, meta tags
  game.js               the game (or src/*.js as ES modules for bigger games)
  manifest.webmanifest  install as an app
  sw.js                 offline play, and updates that download only what changed
  pwa.js                installing as an app, and "Update ready: Restart"
                        (and templates/web/load-retry.js, pasted into index.html: see "The page")
  favicon.png  apple-touch-icon.png  icon-192.png  icon-512.png  icon-maskable-512.png
  social-card.jpg       1200x630, for link previews
  fonts/                any font used, bundled, with its license file
  assets/               art and audio (see asset-guide.md)
README.md               the game's README (see readme-template.md)
media/screenshots/      screenshots for the README
media/github-social.png 1280x640, the GitHub repo's preview picture
design/                 gamegen's design documents and play-test screenshots
.github/workflows/pages.yml
```

Plain JavaScript is fine, and a single `game.js` is fine for small and
medium games. For larger ones, split into ES modules (`<script type="module">`)
by job: input, audio, levels, entities, screens. A library is allowed only if
it's vendored into `game/` (no CDNs), and only when it saves a lot of work; a
2D canvas game rarely needs one.

## The page

- `<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, viewport-fit=cover">`
- Stop the page from scrolling, zooming or selecting text while playing:
  `touch-action: none; user-select: none; overflow: hidden` on the body, and
  `preventDefault` on touch and key events the game uses (arrow keys and space
  scroll the page otherwise).
- A theme color, favicon, apple-touch-icon and manifest link, plus the title,
  description and link-preview tags (see "Sharing and search" below).
- **Files the host refuses.** GitHub Pages now and then answers a request
  with an error (a 503, mostly just after an update; about 1 file in 100 in
  one test), and a game would sit on its loading screen for ever over one
  missing file. Paste `${CLAUDE_SKILL_DIR}/templates/web/load-retry.js`
  whole into a `<script>` at the very top of the `<head>`, right after
  `<meta charset>`, before every `<link>` and every other `<script>`, and
  replace `GAME-SLUG` with the game's slug. Inline, never as a file of its
  own: that file could be refused too. If the game starts its own code with
  `import()` and catches the failure itself, call `window.gameLoad.failed()`
  in that catch. Mark scripts the game plays without `data-optional`
  (`pwa.js`, the other-devices notice, the Report a bug form). It asks again for the game's own files (anything
  loaded with `fetch`, and pictures), and loads the page again if a code file or
  style sheet doesn't come, saying so in plain words if it still doesn't. The
  play-test checks it ("Files the host refuses" in playtest-guide.md).

## Drawing and scaling

- Pick a fixed logical resolution in the design (such as 480x270 for pixel
  art, or 1280x720 for painted art) and draw everything in those units.
- Scale the canvas to fit the window, keeping the aspect ratio (letterbox the
  rest), and multiply the canvas's backing size by `devicePixelRatio` so it's
  sharp on phones. For pixel art, scale by whole numbers when possible and set
  `image-rendering: pixelated` and `ctx.imageSmoothingEnabled = false`.
- Recompute on `resize` and `orientationchange`.
- Give the canvas (or a box holding the game, `inset: 0; overflow: hidden`)
  `position: fixed`. Otherwise, when a phone turns to portrait, the canvas
  keeps its landscape width for a moment, the browser fits the page to it
  and zooms everything out, and it stays zoomed (one game's "turn your
  phone" card came out at about 12 px). A fixed element doesn't widen the
  page, and `minimum-scale=1` in the viewport keeps it from zooming out.
- Respect the notch and home bar: keep HUD and touch controls inside
  `env(safe-area-inset-*)`.

## The game loop

- `requestAnimationFrame` with a fixed-timestep update (for example 60 updates
  a second, with an accumulator), so the game plays the same at any frame rate.
- Clamp a huge frame gap (after the tab was hidden) so nothing teleports.
- Pause automatically when the page is hidden (`visibilitychange`) or loses
  focus, and show the pause screen.
- Time anything that changes the game or the screen (a card that opens a
  moment after the last pickup, a door that shuts after a delay) on the
  game's own clock, a countdown run in the update, not with `setTimeout`.
  Then pausing, a menu, or leaving that screen stops or cancels it; a
  `setTimeout` fires anyway, and can open a screen after the player has
  left.

## Input

Build one small input layer that turns keyboard, touch (and optionally
gamepad) into the same game actions, so the game code only asks "is jump
pressed?".

- **Keyboard:** arrow keys and WASD, Space or Enter to act, Escape or P to
  pause, M to mute.
- **Never miss a quick press.** Record "just pressed" when the key or button
  goes down, and clear it after the next update reads it. A tap shorter than
  one frame still counts. (Polling only "is it held right now?" drops quick
  taps, and the play-test's key presses are that quick.)
- **Touch** (when the platform includes mobile): large on-screen buttons or a
  virtual stick, shown only on touch devices (detect the first `touchstart`,
  or `matchMedia('(pointer: coarse)')`). At least 64 CSS pixels each, placed
  where thumbs rest, semi-transparent, and never over the important action.
  Use pointer events and support several fingers at once.
- **What's being played with decides, not what the screen could do.** A
  computer with a touchscreen, or a tablet with a controller, isn't a phone.
  Nor is a Windows computer whose browser claims touch and no mouse: Chrome
  has done that on a desktop with no touchscreen, while the mouse was moving
  (`maxTouchPoints` 10, `pointer: coarse`, no `any-pointer: fine`, no hover).
  So on Windows (`/Windows NT/.test(navigator.userAgent)`) start as on any
  computer, whatever those say: no touch controls, "Tap" wording, phone
  layout or "turn your phone", and nothing hidden (keyboard help, a mode). A
  real touch brings the touch controls. Style rules can't see this, so set a
  class at the top of `<head>`
  (`if (/Windows NT/.test(navigator.userAgent)) document.documentElement.classList.add('pc')`)
  and start each phone-only rule with `html:not(.pc)`.
  Touch controls, touch wording ("Tap to start") and "turn your phone" go
  the moment a key, the mouse or a controller is used, and a touch brings
  them back: a variable that every input sets, never a `const` worked out
  once at load. An arcade page that opens the game in a frame names the
  frame after what the game was picked with, so start without them when
  `/^arcade:(gamepad|keyboard|mouse)$/.test(window.name)`.
- **Menus:** clickable and tappable, not only keyboard-driven.
- **No taps through onto a new card.** A card that appears where a touch
  control sits (a "Next level" button under the jump button) gets pressed by
  the tap that was meant for the game. Ignore clicks and taps on a newly
  shown card (not one that only redraws itself, like a shop after buying) for
  about a second (a delay on keys alone isn't enough), and
  `preventDefault` the touch controls' `touchstart` (in a listener added with
  `{ passive: false }`), so lifting a finger held on them can't make a click; or hide the touch controls while a card shows.
- **Buttons that keep working:** never rebuild a clickable element every
  frame (setting its `innerHTML`, or replacing its icon). If the element under
  the pointer is replaced between press and release, the browser drops the
  click and the button does nothing. Update a button only when its state
  changes (keep the last state and compare).
- **The device it isn't made for:** see "On other devices" below.
- **Orientation:** if the game needs landscape (or portrait), show a friendly
  "turn your phone" overlay in the wrong orientation, and lock it in the
  manifest. Keep the page from zooming out as it turns (see "Drawing and
  scaling").
- A fullscreen button on phones is a nice touch (`requestFullscreen`, where
  supported).

## On other devices

A game made for one kind of device still gets opened on the other, and it
shouldn't just feel broken there. Use the design's "On other devices" line.

**A desktop-only game on a touch-only device** shows a notice first, honest
about what works, for example: "Made for a computer, or a tablet with a
keyboard or controller. With touch alone you can look around, but the
battles can't be played." Its buttons are "Send link to yourself" and a
quieter "Look around anyway"; offer "Play anyway" instead only if the game
can really be finished by touch.

**A mobile-only game on a computer** usually plays fine with a mouse. Only if
it needs what a computer lacks (several fingers at once, tilting), show a
short notice saying so, the same way. A portrait game on a computer shows as
a centred column, not a "turn your phone" message: that overlay is for
touch devices only.

Copy `${CLAUDE_SKILL_DIR}/templates/web/other-devices.js` into the game
unchanged, load it before the game's code (`<script src="other-devices.js" data-optional>`:
the game plays without it), and call it as the game starts,
with the game waiting on its title screen behind it:

```js
window.otherDevices?.show({ kind: 'desktop-only', key: 'pp3',
  heading: 'Made for a computer', text: '…the design\'s words…',
  main: 'Send link to yourself', quiet: 'Look around anyway', onClose });
```

It decides who sees it (the device, not the window's width: never a
Windows computer, a device with a controller, or the desktop app; hidden
again by itself if a mouse turns up or a controller's button is pressed),
draws an HTML overlay with phone-sized text and 44 px buttons, shares or
copies the game's clean address (or shows it to copy by hand), lets Tab,
Enter and Space work its buttons while any other key or Escape dismisses it
without reaching the game, makes it an accessible dialog, puts focus back
afterwards, and remembers that it was dismissed. The game:

- styles `.od-notice`, `.od-box`, `.od-main`, `.od-quiet` and `.od-link` like
  its other screens (the template's own styles are plain defaults the game's
  always win over), and passes its own words for `copied` and `shared`
  ("Link copied", "Link sent") if they differ;
- works the same whether or not the notice shows: `show()` returns `false`
  and calls nothing when it isn't needed, and `onClose` only resumes the
  `AudioContext` (the dismissing press counts as the first input);
- in its controller layer, while `window.otherDevices?.isOpen()`, keeps
  reading button states, calls `window.otherDevices.dismiss()` on a new
  press, and does nothing else with it.

## Audio

- Browsers only allow sound after the first tap or key press. Create or resume
  the `AudioContext` on that first input ("Tap to start" on the title screen
  covers it).
- **Sound that fails comes back.** The computer's sound can fail for a moment.
  The browser suspends the `AudioContext`, and Chrome can then get stuck: if one restart fails too,
  every later `resume()` does nothing, and the game is silent until it's
  reloaded. `suspend()` clears that. So wherever the context is made:

  ```js
  audioCtx.addEventListener('error', () => {
    audioCtx.suspend().catch(() => {});
    for (const e of ['pointerdown', 'keydown'])
      addEventListener(e, () => audioCtx.resume().catch(() => {}), { once: true, capture: true });
  });
  ```

  A controller's presses aren't among those events: in its layer, resume a
  `suspended` context on any press. Never start sound only on the first
  press of the game (`once: true` with nothing after it).
- Use Web Audio (`AudioBuffer`s with `loop = true` for music) for everything:
  effects overlap and start instantly, and music loops cleanly. Avoid
  `<audio>` elements for music: on iPhones they can fail to play files served
  from the offline cache.
- Mute with M and a button on screen; remember the choice in `localStorage`.
  Separate music and sound toggles are a bonus.
- Stop or duck the music when paused, and never stack two copies of a track.
- **Loud moments don't distort.** Music, a voice and a few effects at once
  can add up to more than full volume. Send everything through one limiter,
  which leaves ordinary sound as it is (a `DynamicsCompressorNode` with its
  default settings squashes that too, and makes it louder):

  ```js
  const master = new DynamicsCompressorNode(audioCtx, { threshold: -3, knee: 0, ratio: 20, attack: 0.001, release: 0.1 });
  const level = new GainNode(audioCtx, { gain: 0.82 }); // takes off the boost the browser adds
  master.connect(level).connect(audioCtx.destination); // every sound connects to master
  ```
- **By distance.** A creature's sounds, and the screen shake it causes, come
  only when it's on screen or near it, quieter further away; a looping
  hazard sound fades with distance. Otherwise they play from anywhere in
  the level.
- Without generated audio, synthesize simple effects with oscillators and
  noise (a jump blip, a coin chime, a hit thump).

## Saving

Save progress, best scores and settings to `localStorage` under a key named
for the game, as a small JSON object with a version number. Wrap reads in
`try`/`catch` and fall back to a fresh save if it's missing or broken.
With `--saves`, the game has save slots instead: see saves.md.

## Looking finished

Players notice the words, the icons and the first seconds before anything
else. Aim for:

- **Text that looks finished:** no code or junk showing as text, no lone
  last words in headings, buttons and captions (`text-wrap: balance` helps),
  and nothing cut off or spilling out of its box at any size.
- **A first load that appears once and stays still:** the title shows up
  with its real fonts and art, and nothing jumps or changes after that.
- **Art that's there when a scene starts:** load what each area draws before
  the player gets there: the core art during the title, an area's key art
  (its boss, its main props) on entering the area, and the next scenes in the
  background. An image first requested when it's drawn shows up late, as a
  gap or a stand-in shape. Hide any wait that's left inside a transition the
  game already has.
- **Every symbol in its font:** a bundled font subset often has no arrows
  (← ↑ → ↓) or other symbols, and the browser's fallback can be unreadable
  (a thin ↑ looks like a 1). Include them, or draw them as icons.
- **Screens that hand over cleanly:** closing one screen never shows what's
  underneath unless that's meant to be the next view. When a full-screen
  screen (the title, a story picture, a chapter card) or an overlay in a
  sequence (a dialog line, a toast, one menu replacing another) closes, the
  next often opens a frame or more later: a script carries on after the
  frame is drawn, or awaits an image or a load. For those frames the game
  map (or the scene with no dialog box) flashes through. Any of these fixes
  it:
  - **Hold the closed screen:** keep drawing it, frozen and not clickable,
    until the next one opens, which ends the hold at once. Cap it: about 20
    frames for a full-screen screen (longer from New Game to the first story
    picture while the level loads), 2 or 3 for a dialog line or a toast, so
    the last one in a sequence doesn't hang around.
  - **Open the next before closing the current one,** with its art loaded
    first (with a stack of screens, remove the old one by name, not by
    popping the top).
  - **Reveal the game on purpose,** with a fade, never by the cover simply
    disappearing.
- **One consistent style of icons** that shows up on every device (emoji and
  symbol characters often don't).
- **Pop-up messages** that don't cover each other or the action.

The play-test checks these (see playtest-guide.md).

## Install and offline

- `manifest.webmanifest` with the name, short name, `display: fullscreen` (or
  `standalone`), orientation, colors and the three icons (192, 512, and a 512
  maskable icon with a safe margin).
- Make the icon sizes from one square image in code, for example with
  Python's Pillow (`python3 -c "from PIL import Image; ..."`); anim8gen
  already needs Pillow.
- **Offline play and updates:** copy `${CLAUDE_SKILL_DIR}/templates/web/sw.js`
  and `${CLAUDE_SKILL_DIR}/templates/web/pwa.js` into the game folder and
  replace `GAME-SLUG` in both with the game's slug. The Pages workflow (below)
  stamps `sw.js` with each deploy's version, build time and files, each with a
  hash of its content, so an update downloads only the files that changed.
  `pwa.js` is a plain script: load it with `<script src="pwa.js" data-optional></script>`
  before the game's own script (or `import './pwa.js'` first thing in a
  module), so `window.gamePwa` exists when the game starts.
- **The first script in `index.html`** catches the browser's install offer
  before anything else loads, so it isn't lost:

  ```html
  <script>
    window.__pwa = { bip: null };
    addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__pwa.bip = e; });
    addEventListener('appinstalled', function () { window.__pwa.bip = null; window.__pwa.installedEarly = true; });
  </script>
  ```

- **Register the worker late:** call `gamePwa.registerWorker()` once the
  first screen is up and its sounds are in, never at page load. The worker
  then reuses what the page already downloaded, and a first visit's offline
  copy never competes with the loading bar. It registers only when the game
  isn't running locally, or with `?sw` on the address (how the play-test
  checks offline play), and never in the desktop app.
- **Load sounds by screen** in a game with a lot of audio: the loading bar
  waits only for the first screen's sounds; load each later screen's sounds
  before that screen opens (never playing one late, or a stand-in), and
  stream the rest in the order they'll be needed.
- **Updates wait for the player.** A new version installs in the background
  and waits. When `gamePwa.ready` is true, show a small "Update ready:
  Restart" note on calm screens only (the title, menus, pause), never during
  play. On the title, keep it out of the lower corners: publishing puts the
  gallery and GitHub links there (publish.md), and they only meet online.
  Tapping it (or pressing its button) calls `gamePwa.restart(save)`, where
  `save` saves the game first; the page reloads once.
- **Settings → App**, a section of the game's settings screen (or of the
  title screen's menu, if there's no settings screen), shown when
  `gamePwa.showApp()` is true (never in the desktop app):
  - **Install app**, only when `gamePwa.canInstall()`: calls
    `gamePwa.install()`. Browsers open their install dialog only from a tap,
    click or key press, so with a controller it asks for a tap or a key
    (`gamePwa.install()` shows that as a notice).
  - On iPhone and iPad (`gamePwa.iosHint()`): "To install, tap Share, then Add
    to Home Screen" instead, since Safari has no install button to offer.
  - **Check for updates:** calls `gamePwa.check(true)` and shows
    `gamePwa.statusLine()` ("Checking...", "You're up to date", "Update
    ready: Restart").
  - **The version line:** `gamePwa.versionLine()` ("Version: 13 Dec 2026
    (0123abc)", or "Dev build" locally).
  - Every item works with a controller like the rest of the menu (see
    gamepad.md), and `gamePwa.currentNotice()` ("Installed!") shows on any
    screen but play.
- **No Install button on the title screen** unless the design asks for one
  (a game mainly meant for phones, say: the design says so beside the phone
  orientation); then it uses the same
  `canInstall()`/`iosHint()` as Settings → App.
- Installing as an app needs the game published over https (GitHub Pages is
  fine). From `localhost` on the same computer it works too, but not from
  another device over plain http on your network.

## Sharing and search

Every web game gets these, so links to it look good and search engines
understand it:

- **A title and description**: `<title>` (the game's name and what it is, such
  as "Hoard Hopper: a pixel dragon platformer") and a one or two sentence
  `<meta name="description">` that makes someone want to play.
- **Link previews**: Open Graph and Twitter tags (`og:title`,
  `og:description`, `og:image` with its width, height and alt text,
  `twitter:card` set to `summary_large_image`).
- **A social card**: `social-card.jpg`, 1200x630, the image link previews show.
  Make it from the game's own art, not as a new generated image:
  1. Write `design/social-card.html`: a 1200x630 page with the game's title
     art or a striking screenshot as the background, the main character, and
     the game's name in its own font and colors (load them from `game/` with
     relative paths), and the tagline if it has one. No credit or byline
     unless the person asked for one there. Keep the name large, and keep it and
     the main character whole inside the middle 630x630 (a long name on two
     lines), with only scenery and extras outside: some apps show just that
     square, and others (Teams, Slack, phones) crop to their own shapes, so
     nothing that matters goes within 35 px of the top or bottom either.
  2. Screenshot it with `playwright-cli` at exactly 1200x630: serve the
     project root with `python3 "${CLAUDE_SKILL_DIR}/scripts/serve.py" <port> .`
     (127.0.0.1 only, caching off, and never hidden files like `.env`), open
     the page,
     `resize 1200 630`, `screenshot --filename=design/social-card.png`, then
     stop that server.
  3. Look at it, then save it as `game/social-card.jpg` (Pillow, quality
     about 85).
- **A GitHub preview image**: `media/github-social.png`, 1280x640, the image
  shown when someone shares the link to the game's GitHub repo (otherwise
  GitHub shows a plain card of the repo's name and description, which link
  previews then cache, old wording and all). Same recipe as the social card:
  `design/github-social.html` at 1280x640 (the social card's page, resized
  and rebalanced for the wider shape), screenshotted with `resize 1280 640`
  to `media/github-social.png`, and looked at. Keep the name and characters
  inside the middle 1000x500 or so, with only background in the outer 140 px
  left and right and 70 px top and bottom, so a crop loses background, not
  the game. GitHub's limit is 1 MB: if the PNG is bigger, save
  `media/github-social.jpg` instead (quality about 85).
  GitHub has no way for gamegen to set it; publishing asks the person to
  upload it (see publish.md).
- **Once the game's web address is known** (when publishing, see
  publish.md): a `<link rel="canonical">`, absolute URLs in the preview
  tags (some sites need them for the image), `robots.txt` and a one-page
  `sitemap.xml`. Until then, leave those out rather than guess an address.

## The debug hook (for play-testing)

Expose a small object on `window` that lets the play-test read the game's
state and set up situations, without playing for it:

```js
window.__game = {
  state: () => ({ screen, level, lives, score, player: { x, y }, levelComplete, gameWon }),
  // What was drawn, as [screen, frames] pairs: one pair per change of
  // screen, top screen last ('title', 'map', 'map>dialog'). See below.
  frames: () => frameLog,
  levels: () => /* number of levels */,
  goToLevel: (n) => { /* start level n fresh, as if just arrived */ },
  audioState: () => ({ context: audioCtx?.state, musicMuted, sfxMuted }),
  sounds: () => soundLog, // see "The sound log" below
  // Only in a game that moves on by itself: see "Stopping time" below.
  step: (seconds) => { /* stop, and move on that long */ }, resume: () => {},
  setUp: (moment) => { /* { health: 1, x: 300, enemies: 'idle' }, whatever this game has */ },
  // Only when menus are drawn on the canvas: what's pressable on screen now.
  buttons: () => [{ label: 'Credits', x, y, w, h }],
};
```

**Stopping time.** A real-time game runs on while a tester reads a
screenshot. `step` stops it (it keeps drawing, but stops updating) and
moves it on that many seconds in its own fixed updates, so `step(0)` only
stops it; `resume` sets it going at full speed. `setUp` puts it straight
into a moment that's hard to reach by playing. (3D games: 3d.md has more.)

```js
let frozen = false; // in the loop: if (!frozen) update(DT), then draw as usual
step: (seconds) => { frozen = true; for (let i = Math.round(seconds / DT); i > 0; i--) update(DT); return state(); },
resume: () => { frozen = false; },
```

**The frame log** records what each drawn frame showed, so the play-test
can catch a screen that flashes for a frame or two (see "Screens that hand
over cleanly"). Push it where the frame is drawn (`draw()` or the
`requestAnimationFrame` callback), naming what's actually on screen,
including a screen that's being held after it closed. Name screens, not
their contents: a fade or an animation keeps one name all the way through.
Keep only changes, and at most 200 of them:

```js
const frameLog = [];
function logFrame(name) { // call once per drawn frame
  const last = frameLog[frameLog.length - 1];
  if (last && last[0] === name) last[1]++;
  else { frameLog.push([name, 1]); if (frameLog.length > 200) frameLog.shift(); }
}
```

With a stack of screens, the name is their kinds joined with `>`. With a
single `screen` variable, it's that plus any open overlay
(`screen + (dialogOpen ? '>dialog' : '')`). For menus made of HTML elements,
log the visible ones in a `requestAnimationFrame` callback (for example the
ids of `[data-screen]:not([hidden])`, joined with `>`).

**The sound log** says what came of each sound the game wanted, as
`[name, what]`, the last 300. Push it where sounds are played: `played` as
one starts; `missed` when it couldn't (not loaded yet, or failed to load);
or why it was left out on purpose: `muted`, `far`, or `locked`, only before
the first press. The press that starts the sound counts as after it, so its
own sound is `played` or `missed`.

Keep it harmless: it shouldn't change normal play. The play-test drives the
game with real key presses and touches, and uses the hook only to read state
and jump to a level. Each level gets a recorded solution that finishes it
(see playtest-guide.md), so make levels deterministic: same start, same
result for the same inputs (seed any randomness per level).

## Publishing on GitHub Pages

Copy `${CLAUDE_SKILL_DIR}/templates/web/pages.yml` to
`.github/workflows/pages.yml` **in the game folder** (beside `game/`), with
`GAME_DIR` replaced by `game`. That's the root of the game's own repository,
now or once it's published. Inside somebody's bigger repository it does
nothing there (GitHub runs workflows only at the root), which is what's
wanted: never put it at that repository's root, where every push to their
project would try to publish the game.
Skip this if the game folder is the root of a repository that already has a
Pages workflow or site that gamegen didn't add: don't replace someone's
existing site. gamegen's own site is built by this workflow (`gh api
repos/<owner>/<repo>/pages --jq .build_type` says `workflow`, and this
`pages.yml`, with its "Stamp service worker" step, is at the repository's
root). Any other site is the person's: publishing (publish.md, step 1.2) says
so and asks before switching it to this workflow, even with `--no-confirm`. Once the game's
repository is on GitHub, turning on Pages (Settings, Pages, Source: GitHub
Actions) publishes the game on every push to `main`.
Publishing on Cloudflare Pages (`--publish cloudflare`) swaps this
`pages.yml` for `templates/web/cloudflare.yml`, which stamps the service
worker the same way (publish-cloudflare.md); a game has one or the
other, never both.

