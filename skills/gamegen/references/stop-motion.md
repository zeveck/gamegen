# Stop-motion clay games

Read this only for a stop-motion game: one made with `--stop-motion`, or
whose request asked for claymation, stop-motion or clay figures (see
SKILL.md). Most are 3D games, and then 3d.md applies too; this file says
where stop-motion changes it, and wins where the two differ. A 2D one
(`3D: no`: clay sprites in a flat world) follows "2D stop-motion" below
instead of 3d.md and the three.js sections. Give this file (and 3d.md, for a
3D one) to the design reviewers, the final reviewers and the polish reviewer
along with their roles.

The models come from **claygen**: characters, creatures and props sculpted
in code from soft shapes, with lumps, thumb dents and finger marks, posed
and animated on twos, like puppets shot a frame at a time. Use it through
its own skill (`/claygen`) and follow its instructions (its SKILL.md,
`references/modelling.md` and `references/puppets.md`); its
`references/runtime.md` covers the kit in more detail than this file.
claygen calls no service: no key, no credits.

**Clay only, unless asked.** Every model in a stop-motion game comes from
claygen. Use meshgen as well only when the request asks for a mix (say,
Meshy humanoids in a clay world): then 3d.md's meshgen parts apply to those
models, the setup check also needs the Meshy key, and the design says
plainly that the meshgen models won't look like clay. With no meshgen
models, never ask for a Meshy key.

## Design

For a 3D one, 3d.md's design section holds, with these changes; a 2D one
keeps the cast, the picture-first and the look below (warm light, soft
clay colours), and takes its camera and layout from the 2D game it is:

- **What moves how:** every character, creature and prop is a claygen
  puppet. It isn't limited to humanoids: a snail, a bird or a teapot can
  have clips (claygen poses rigid parts from pivots). List each model's
  clips; looping ones (idle, walk, run) and one-shots (jump, hit, die).
- **Keep the cast small.** The budget here is time, not money. A character
  takes 5 to 6 rounds of sculpting and checking, about 15 minutes of an
  agent; a prop 3 to 4 rounds, sometimes up to 7. A small game has two or three characters
  and a handful of props; levels are built in code from those props plus
  simple shapes, which `applyClay` turns to clay too.
- **Camera:** close enough that the characters are big on screen. The
  sculpting and the stepped moves are the point, and a camera that shows a
  whole tabletop at once turns the puppets into specks.
- **The look:** a miniature set. Warm studio light, soft shadows, clay
  colours (five or six main ones, soft, in one family of warmth), and the
  lens: a light tilt-shift blur, vignette and grain. Choose a light
  (`studio`, `morning`, `golden`, `overcast` or `night`) per area.
- **Saying what it is:** the look is claymation-style, made in code; nothing
  is real clay. Where players read about the game (the title, the page's
  description, the README), call it claymation-style or a stop-motion clay
  look, never "handmade", "made of clay" or "in clay", and don't explain
  it further. The Credits screen says "Made with gamegen and claygen",
  each name a link inside the line, not a button (github.com/zeveck/gamegen,
  github.com/zeveck/claygen); claygen credits what it's built on itself.
- **The asset list** marks each model with tool `claygen`, its height in
  meters and its clips, and each concept picture with tool `imagegen2`.
  Held items are separate models.

The Builder reviewer checks the cast is small enough to sculpt well, and
that every clip the design needs is in the asset list.

- **Scenes, only where they suit the game.** claygen can put several models
  together in a little clay set (a "scene"): a title screen that's a diorama
  of the game's world, a story card between chapters, an ending tableau.
  Decide per game whether a moment like that would help; most games need
  none, and none is the default. When one does, the design names the moment,
  the models in it (from the game's own cast and props, so nothing extra is
  sculpted) and the room or set around them. See "Scenes" below for building
  one.

## Assets

**Picture first, always.** Before sculpting a model, make a claymation
concept picture of it with imagegen2, in claygen's style (the prompt is in
claygen's `references/concepts.md`), and look at it. The picture is what
makes the sculpts good: proportions, colours and the face come from it. The
main character's picture is the style anchor: pass it as `--image` for every
other picture, so the cast matches. Pictures cost a few cents each; record
them in `design/ASSETS.md` as usual. Remake a picture that's off before
sculpting from it: a picture costs cents, a round of sculpting costs minutes.

**Sculpting.** Write each model file in `design/clay/`, where it's kept (a
later change starts from it; for
example `design/clay/hero.model.js`, with `meta.reference` pointing at its
picture) and make it with `--dir` pointing at the game's candidates folder:

```bash
node <claygen skill folder>/claygen.cjs make design/clay/hero.model.js --height 1.2 \
  --dir <game>/.gamegen/candidates/models --draft
```

Use `--draft` while iterating, and make the last round without it. Give each
`make` a 5-minute time limit. Each model gets a folder with `<name>.glb`,
`claygen.json`, `preview/sheet.png` and `source/`. In a 3D game, copy only
the accepted `<name>/<name>.glb` to `game/assets/models/`; a 2D one copies
no `.glb` (it uses the sprites rendered from them, below).

**Look at every preview sheet** and check it against claygen's checklist:
it reads as clay at first glance, matches its picture, stands on the floor
facing the red arrow at the right height, and every clip moves the way its
name says. The JSON's `warnings` list is empty. Expect 5 to 6 rounds for a
character and 3 to 4 for a prop (a detailed one can take 7); the first is
never the one to keep.

**Triangles:** under 30,000 per character (claygen's `triangles` in the
JSON); big pieces at detail 40 to 60. A scene stays under about 300,000.

**Size.** claygen models are small (under a megabyte for a character, with no
textures), so a stop-motion game loads much faster than a meshgen one.

**Budget:** only the concept pictures, the 2D art (title, icons) and the
audio cost money. Record each model's sculpting rounds in `design/ASSETS.md`
instead of credits.

## 2D stop-motion

A 2D stop-motion game (`3D: no`) is an ordinary 2D game whose characters,
creatures and props are clay sprites rendered from claygen models. It uses
none of the three.js sections below; the art guidance in SKILL.md and
asset-guide.md holds, with these changes.

- **Sculpt as usual**, with the pictures and preview sheets above, then
  render each model's clips as sprites:
  `node <claygen skill folder>/claygen.cjs sprites <name> --dir <game>/.gamegen/candidates/models --clips idle,walk,jump --angle side --size 256 --out <game>/game/assets/sprites`.
  Each clip becomes a strip of transparent frames, on twos, with the clay's
  boil and the set's light in them: `<name>-<clip>.png`, or
  `<name>-<clip>-<direction>.png` with `--dirs 4` (front, right, back,
  left) or 8 (and the diagonals). `<name>.json` says the frame size, the
  feet anchor (the same for every clip and direction), and for each clip its
  frames, fps, whether it loops, and its files by direction. A model with no
  clips gives one still, as a clip called `still`.
- **Shadows:** each frame has a soft contact shadow painted under the feet,
  so it moves with the sprite. That suits characters that stay on the
  ground (a top-down game). In a platformer, where the game moves the
  character up for a jump or a fall, render with `--no-shadow` and draw the
  shadow on the ground below in the game; its jump and fall clips stay in
  place (the game does the jumping), or the jump would be twice as high.
- **The angle the game is seen from:** `--angle side` with `--dirs 1` for a
  side-scroller (the sprites face right; flip them for left, which flips
  their light too, rarely noticed);
  `--angle three-quarter` or `top` with `--dirs 4` (or 8) for top-down and
  isometric games.
- **Scenery and props:** a model with no clips renders as one still, so
  platforms, trees and pickups can be clay too; or paint backgrounds to
  match, in the same soft clay colours and warm light. Each clip in the
  JSON has `opaque: [x0, y0, x1, y1]`, the box round what's drawn, in the
  frame's pixels. Tile ground pieces by its width (`x1 - x0`), each
  overlapping the next by about 1% (clay ends are lumpy), and line
  platforms up by its top edge (`y0`). From the side the near foot is
  drawn 1 to 3 pixels below the anchor and the far one about as much above
  it: the anchor still goes on the ground line.
- **Loading:** clay sprite strips are heavy (several megabytes for a cast).
  Load only what the title shows first (the cast's idle strips, say), and
  the rest behind it while the player reads the title and picks; a game
  that waits for every strip can take most of a minute on a slow phone
  connection. The later load adds clips to what's there, never replaces a
  character's set with a partial one (one game's bear slid around in his
  standing pose, the walk lost to a partial load).
- **Sizes:** `--height-px 160` (instead of `--size`) makes the model itself
  that many pixels tall, whatever room its clips need: use it once you know
  the size the game draws it. `--size` is a frame's height in pixels: 256
  suits a character shown up to about that size; smaller sprites (64 to
  128) for small characters and props keep the files small. Render a sprite at about the
  size it's drawn, counting the screen's own pixels (a game's units times
  the canvas scale and `devicePixelRatio`): a little larger on screen is
  fine, much larger turns soft. The frame fits every pose of every clip,
  so it isn't the model's height (a jump with raised arms leaves room above
  the head): either way, draw each one at its own height with the JSON's `heightPx`,
  at a scale of `height * pixelsPerMeter / heightPx`, with one
  `pixelsPerMeter` for the whole cast. A strip is a frame's width times its
  frames: keep each under 4096 pixels wide (some phones draw nothing
  wider), with a smaller sprite or fewer frames for a wide model (fewer frames
  play faster: lower that clip's fps to match, so its cycle keeps its
  length).
- **Clay sprites instead of anim8gen** for every clay character; anim8gen
  stays for anything that isn't clay (when the request asks for a mix).
- **Playing them:** show frame `Math.floor(t * fps) % frames` of the strip,
  where `t` is the time since the clip started, and hold the last frame of a
  one-shot (`loop` false). A walk or run is the exception: step it by the
  distance moved, one cycle per stride (frame `Math.floor(((d / stride) % 1
  + 1) % 1 * frames)`, with `d` going up the way it faces), still a whole
  frame at a time, so the feet don't slide when the speed changes. Make the
  walk with `walkCycle({ planted: true, ... })` and a run with `run: true`
  (claygen's puppets.md): their feet stay where they're put, and the JSON
  has each one's `stride`, in the same units as `height` (so in the game's
  pixels it's `stride * pixelsPerMeter`). At full speed it steps `speed * frames / stride`
  frames a second: keep that at most about 24 (stop-motion shoots fast
  action "on ones", 24 a second; much faster and the stepped look is lost).
  A walk that would step faster than about 15 needs a run (`run: true`, about
  twice the stride on the same legs), and a run that would pass 24 a slower
  speed. Check it on a test page: moved at full speed, the planted foot
  stays put. Switch clips on a frame boundary. Draw each frame with its
  anchor at the character's feet, so nothing slides when clips change, and
  flip it for left about the anchor, not the frame's middle (the feet are
  rarely in the middle), so it turns on the spot.
- **Scenes:** a 2D game shows a claygen scene (see "Scenes" below, for when
  one helps) as its rendered still or looping WebP (`renders/still.png`,
  `renders/loop.webp`), on a title or an ending screen; it has no three.js
  to show the live one.
- **Play-testing**, instead of the 3D play-testing below: idles and other
  breathing loops are slow (a breath every two or three seconds; quicker
  reads as head-banging), the strips step on
  twos, the feet stay on the ground between clips and directions, flipped
  sprites face the right way, and no sprite shows a dark edge or a box
  around it. In play, a walking character's picture changes: two
  screenshots a few frames apart differ around it (`state()` naming the
  walk clip doesn't prove its frames are drawn).

## Building for the web

For a 3D stop-motion game (a 2D one: see "2D stop-motion" above). 3d.md's
rules hold, with these changes:

- **The kit:** `node <claygen skill folder>/claygen.cjs kit game/vendor/claygen`
  copies claygen's kit and three.js r186 (with the addons it uses and
  three's LICENSE, and the kit's `LICENSE-claymation.txt`) into the game.
  Point the import map at that copy:

  ```html
  <script type="importmap">
  { "imports": { "three": "./vendor/claygen/three/three.module.js", "three/addons/": "./vendor/claygen/three/addons/" } }
  </script>
  ```

  With meshgen models in the game too, keep one copy of three.js and one
  import map: the two plugins ship the same revision.
- **Making it clay:** `claySet` for the lights (hide its backdrop in a game
  world: `set.backdrop.visible = false`), `setupRenderer`, and `applyClay`
  once on each loaded model; `SkeletonUtils.clone(model)` (from
  `three/addons/utils/SkeletonUtils.js`) for more copies, which keeps bending
  limbs working (they share the clay materials). `applyClay` on the level's own shapes too, so the
  world is clay as well.
- **Boil the puppets, not the set.** The boil (every clay surface shifting
  a little on each frame) belongs on the characters. A set that boils as
  much pulses, and its outlines crawl, worst on big pieces like trees and
  doors. claygen models with no clips don't boil at all by themselves;
  pass `applyClay(root, { still: true })` for any other set dressing, and
  give scenery made in code `boil: 0`. Even a little boil on the set shows
  as shimmering outlines, most against a dark background.
- **Playing clips: stop-motion time, no crossfade.** This replaces 3d.md's
  0.2-second crossfade. One `StopClock({ fps: 12 })`, ticked in the game's
  `update()`. On each new clock frame:
  - switch clips there, on the frame boundary, with no crossfade (a
    crossfade blends stepped clips into smooth motion, and the stop-motion
    look is gone);
  - seek with the kit's `seekClip(mixer, action, clock.t - since)`: the time
    since the clip started, never the clock's own time, and never plain
    `mixer.setTime` (three.js pauses a finished one-shot, and `setTime` then
    snaps it back to its first pose for good; `seekClip` holds its last);
  - one-shots (`clip.userData.loop` false: jump, hit, die) play with
    `THREE.LoopOnce` and `clampWhenFinished`; a one-shot is done when
    `clock.t - since >= clip.duration` (the mixer's `finished` event fires
    on every seek past the end, so don't act on it).

  claygen's `references/runtime.md` has the whole loop. Render every frame:
  the character's movement, the input and the camera stay smooth; only the
  puppets' poses and the clay's boil step on twos. Time game events (the
  frame a hit lands) by clip frames (`clip.userData.frames`).
- **Held items** on the `RightHand` and `LeftHand` nodes, hats on `HeadTop`
  (the same names as meshgen's rigs). The model is scaled by its root node,
  so undo that scale on a holder group.
- **The lens in play:** keep the tilt-shift blur low (`blur` 1 to 1.5) so the
  player can see what matters, with the vignette and grain on. Use the
  stronger blur only for the title screen and other still moments.
- **Drawing efficiently** (claygen's runtime.md, "Drawing efficiently"): the
  clay is worked out for every pixel, so a frame's cost grows with the pixels
  drawn.
  - A pixel ratio of at most 1.5 on every device, not only phones
    (`renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`).
  - Create the renderer with `antialias: false`: the lens smooths edges
    itself.
  - Still screens (the title, a scene, a story card) draw only when
    something changed: a new stop-motion frame, the camera moving, a
    resize. During play, draw every frame as usual.
  - If frames drawn back to back are more than about 25 ms apart (and
    slower than the display's own pace), drop to a pixel ratio of 1 (then
    `lens.setSize()`).
- **Phones:** also `applyClay(root, { prints: 0 })` and one shadow-casting
  light with a 1024 shadow map.

## Scenes

(In a 3D game; a 2D one shows a scene's rendered still or loop: see "2D
stop-motion".) A scene is a claygen scene file (claygen's `references/scenes.md` describes
it: models placed by `on`, `in` and `against`, heroes, a room in clay, lights,
a looping time) shown by the kit's `kit/scene.js`, which `claygen kit` copies
with the rest of the kit:

- Put the scene file in the game (`src/scenes/title.scene.js`), using the
  game's own models by name.
- Build it with `buildScene({ mod, load })`. Give it its own copies of the
  models: `load(name)` loads the GLB again with its own `GLTFLoader` (it
  comes from the browser's cache, so it's quick), because `buildScene`
  places, sizes and clays what it's given, which would change the game's own
  copy.
- A scene is its own world: `buildScene` returns `world.scene`,
  `world.camera` and `world.set` (its own lights), separate from the game's.
  Don't mix the two sets of lights; while the scene is on screen, draw only
  it. Don't use the kit's `startScenePage`: that's a whole page, with its own
  renderer and loop.
- Showing it, with the game's renderer (as claygen's own scene page does):
  - build the scene and its lens once, the first time it's needed, and keep
    them: showing it again reuses them (a lens holds big screen-sized
    buffers, so a new one each visit would run a phone out of memory);
  - when it comes on screen: `setupRenderer(renderer, world.set)` (its
    exposure can differ from the game's), `renderer.shadowMap.autoUpdate =
    false`,
    `world.frameShot(world.camera, width / height)`, and a lens for it,
    `clayLens(renderer, world.scene, world.camera, { focus: 0.5, band: 0.22,
    blur: 1.4, vignette: 0.3, grain: 0.015 })`;
  - on each new stop-motion frame: `world.seek(clock.t)` (seconds; it loops
    by itself) and `renderer.shadowMap.needsUpdate = true`;
  - whenever it has changed (it's a still screen: see "Drawing
    efficiently" above): draw with `lens.render(clock.frame)`, having once
    called `lens.track(world.focusPoint)` so the lens stays on the heroes;
  - on resize: `lens.setSize()`, then `world.frameShot(...)` again.
  A title screen stays on the framed shot; no orbit is needed in a game.
- **When the game leaves the scene, put the renderer back:** the game's
  `setupRenderer(renderer, gameSet)` (its exposure) and
  `renderer.shadowMap.autoUpdate = true`, or the game's own shadows stop
  updating. If the scene won't be shown again (an ending), dispose of its
  geometry and materials and the lens (`lens.composer.dispose()`).
- It costs a second or two to build and its models' triangles while it's
  shown: keep a scene to the moments it's for, and its cast to what's on
  screen. In a dev build, log `world.warnings().warnings` (floating models,
  models out of the shot) and fix them like any other bug.

## Play-testing

For a 3D one (a 2D one: see "2D stop-motion"). 3d.md's `step` and `quiet` work as they are, as long as the `StopClock` is
ticked in `update()`, not in `render()`. To jump straight to a moment,
`clock.set(seconds)`. Look at screenshots for clay that reads as plastic
(missing `applyClay`), scenery that pulses or crawls between frames (it
boils like a puppet: compare two frames of a still screen), clips blending smoothly (a crossfade), a puppet frozen
mid-clip or starting a loop mid-cycle (seeking with the clock's own time),
and a blur that hides the action. A scene (if the game has one): screenshot
its screen, and check `world.warnings()` is empty and nothing floats, sinks
or is cut off.
