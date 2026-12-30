# Trailers and videos (`--trailer`, `--video`)

`--trailer` makes the game's trailer; `--video "<description>"` makes any
other short video the person describes ("the opening minute, uncut", "the
Ember boss fight", "15 seconds, vertical, for TikTok"). Both are an mp4 of
real play with the game's own sound and music, saved in the game's `media/`.
`--video` with no description asks what it should show (in plain text) and
waits.

Make it once the game is finished: at the end of Phase 8, after the polish
pass and any walkthrough. Given on its own on a finished game, make it now
and do nothing else. A later `--change` doesn't remake it: if the change
alters what it shows, the report says so, and that `/gamegen --trailer`
makes a new one.

## First, ffmpeg

`python3 "${CLAUDE_SKILL_DIR}/scripts/video.py" check`, before anything
else. If ffmpeg is missing, it prints how to install it: pass that on in
plain words, skip the video, and carry on with everything else. It never
stops a run.

## Real play only

Every moment in it is real play of the built game, recorded as it happened:
never staged, mocked up, or played with cheats, god mode or debug views on
screen. Editing is only cutting between real moments and adding title
cards. Get to each moment by playing, as walkthrough.md does: the recorded
solutions and routes, from New Game, or from the walkthrough run's own
saves (`.gamegen/walkthrough/saves/`) when there are some; its log and
pictures show where the good moments are. Play only as far
as the latest moment it uses.

## What a trailer shows

About 30 to 60 seconds, wide (1920 x 1080), meant to make someone want to
play, without spoiling it:

- **Sell the feeling, not the system:** what playing it is like (its
  heroes, its world, its best moments), never an explanation of how a
  mechanic works: a trailer can't teach one, and the page and the
  description have room for that. The game's own teaching hints on screen
  explain too: pick moments past them. When one idea makes the game special,
  show it happening on screen, cause and then effect.
- **Open on motion,** real play within the first two or three seconds (not
  a still card or menu), then the main idea, the look and feel, and a few
  different moments for variety. Lead with the hero or start that shows
  best in a few seconds: the biggest personality, the clearest moves, the
  best lines. One moment of tension that cuts away before it resolves. It ends
  on the game's share picture (`game/social-card.jpg`) with nothing added:
  no "play free", no address (the trailer's page has Play now), unless
  the notes after `--trailer` ask for words there.
- **Cards are short and few,** for someone who's never seen the game: a
  hook or a feeling, never the game's own name for a mechanic. No full
  stops, and commas only where the sense needs them ("The only way out is
  down").
- **As long as it has things to show:** a fast arcade game says it all in
  about 30 s; a slower game with more to see can take 60.
- **Words that read well in the card's font:** a decorative font can draw
  some words oddly (a ligature): look at each card, and reword if so.
- **Long enough to take in:** every moment stays on screen at least about
  2.5 s, and story panels, cards and other words long enough to read
  (about a second for every three words, at least 2 s). Where the route
  rushes past something good (a panel, an escape, a death), linger there
  with real idle frames, no input, rather than cutting away.
- **Mostly the first third of the game,** plus at most a few seconds of
  something later, with no context.
- **Never:** the ending or the last area or level, story twists (or a line
  that gives one away), secret characters or places, or how a boss is
  beaten (an entrance is a good tease; cut away before the fight is
  decided). The design notes (`design/GAME_DESIGN.md`, `design/STATUS.md`)
  say what's a surprise: mark those off-limits before recording.
- **Music:** the game's main theme under the whole trailer (`music` in the
  manifest), so cuts don't chop it; the game's sounds from each moment on
  top.
- Short notes after `--trailer` steer it ("more of the boss fights",
  "vertical"); it's still a trailer.

## What a described video shows

Whatever the description asks: its moments, length (about three minutes at
most), shape (wide, vertical or square), cut or uncut, with or without
music under it. When it isn't clear, pick the reading that best fits and
say which in the report. If it asks for something that gives the game away
(the ending, a twist), make it, and say so in the report.

## Recording

`scripts/video-capture.cjs` records clips (its opening comment shows how):
it holds the game's clock and moves it on exactly 1/30 s at a time with a
picture each step, so the video is smooth however slow the machine and
recording never changes the run, and it logs every sound the game starts
(which file, when, how loud, looping), for video.py to mix.

- **Write the plan first:** the moments, in order, each with why it's
  there and about how long. Then record one clip per moment, each a second
  or two longer than needed (the manifest trims them).
- **A game played by step count** (a recorded route or bot that counts the
  game's own fixed steps): freeze it and step it inside `clip.run`, so many
  steps a frame, rather than leaving it on the clock alone, or the route
  drifts.
- **A route that times itself by the wall clock** (sleeps, stuck checks on
  `Date.now()`): turn its waits into game frames (`advance`) and its clock
  into game time, and start and end clips on the game's own state (an area,
  a battle), not on times.
- **A game played by a bot that reacts to the screen** (no fixed route):
  record the whole run continuously in chunks and choose the moments
  afterwards from its log, rather than replaying to each one.
- **Before each clip,** after playing ahead to it, let about 3 s pass with
  the game frozen (`advance`): playing ahead starts many sounds at once,
  and they'd pile into the clip's start.
- **Size:** a 1280 x 720 viewport with `deviceScaleFactor: 1.5` gives
  1920 x 1080 pictures of the layout the game was tested at; vertical is
  720 x 1280, square 720 x 720, for a game that plays at that shape. A
  game narrower than the video (a portrait game in a wide trailer) leaves
  most of the frame empty: give the manifest its `game_area`, and video.py
  fills the sides with a blurred copy of the game. The same crop suits a
  game whose screen is mostly shop and counters (a clicker): crop to where
  the action is, with a higher `deviceScaleFactor` to keep it sharp. A clip
  can have its own `game_area` when the game's screens differ (`null` for
  none); check what the crop leaves out.
- **Sound on:** sound needs a first press or click on the title screen;
  make it before recording. The recorder hands the game an offline audio
  engine, so everything its Web Audio makes is recorded with each clip
  (`audio.wav`), sounds made in code included. With a music track under
  the whole trailer, turn the game's own music setting off before
  recording (its sound effects on), so the two don't clash; a game with no
  separate music setting gets no music track, and keeps its own music.
  Many games tie their ambience or win fanfares to the music setting too:
  check what "music off" silences, and if it's a big part of the feel
  (a storm, a crowd), keep the game's own music instead of a track.
  `prepare(page, { audioMinutes })` sets how much play the engine holds,
  from the first sound to the last clip (15 minutes unless told; about 12
  MB a minute): more for a long play to the first moment.
- **Play with real input**, pressed between frames (the `run` callback),
  paced as a person would play: not so fast it's a blur.
- **Look at each clip:** a contact sheet of every 15th frame, and check
  each clip has its `audio.wav` (or, for a game the offline engine can't
  run, sounds in clip.json; sounds it makes in code then can't be mixed:
  video.py counts them, and the report says so).
- **A dry run first** for a slow game: play every step with `advance` alone
  (no pictures), to catch route problems before the long recording. On the
  held clock, Playwright's own waits (`waitForFunction`, `waitForTimeout`)
  hang or let nothing happen: poll with `evaluate` between `advance` calls.
- In a 3D game each frame can take a few seconds without a graphics card
  (playing to a moment too, not just recording): a minute of video can take
  an hour or two. Say so when it starts, keep 3D clips short, and run a long
  recording as its own background process (walkthrough.md, "A long run").

## Building it

Write `.gamegen/video/<name>.json` (video.py's opening comment shows the
format): the parts in order (clips with their `from` and `to`, cards, the
closing `{"image": "game/social-card.jpg"}` with no words), the game's font and colours, the
music, and `out`: `media/trailer.mp4` for the trailer, or
`media/video-<short-name>.mp4`. Then:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/video.py" .gamegen/video/<name>.json
```

from the project folder. It lists any missing file, says how many sounds
went in and anything left out, and warns past 50 MB (GitHub refuses files
over 100 MB: make it shorter rather than leave it out of the repo). A
trailer of busy, detailed art (3D or pixel) can pass 32 MB, too big to
publish to claude.ai: set the manifest's `crf` to 23 (a third to a half
smaller, a little softer) before cutting moments.

**Watch it before calling it done:** pull out a frame every few seconds
(`ffmpeg -ss <t> -i <video> -frames:v 1 <picture>`) and look at them, and
check the sound's level along it (`ffmpeg -ss <t> -t 2 -i <video> -af
volumedetect -vn -f null -`: a stretch of play near -91 dB is silent). Fix
and rebuild until it's right.

## The trailer's page

A trailer gets a page of its own, to watch it on and to link to: the video,
large, with the game's name, a line about it, the Play now button (once the
game is published) and a link to the walkthrough if there is one. Its still
is the game's share picture (`game/social-card.jpg`), the picture made to
stand for the game: copy it to `media/trailer.jpg` for the README. Write
`.gamegen/trailer/page.json` (video.py's `page()` shows the format: the
game's font and colours, as on the walkthrough; with the plans page on for
the game, or an unlisted page of its own (unlisted.md: then `unlisted` too),
`url`, the address the page will have there, so a shared link shows
its picture and, in apps that play them, the video, and the page gets a
Share button: the video's own link, the page's, and a download) and build it:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/video.py" page .gamegen/trailer/page.json
```

Look at it at desktop and phone sizes. With the plans page on for the game,
it goes there, in `<plans folder>/<game-slug>/trailer/` (its `index.html`,
the mp4, `poster.jpg` and `fonts/`), and the game's card links it
(plans.md). Otherwise, on claude.ai, as the walkthrough is published
(walkthrough.md, "Publishing it"), titled "<Game>: Trailer". A `--video`
gets no page: it's a file to use.

**The trailers page.** When the trailer's page goes on the plans page (and
the game isn't unlisted: unlisted.md), the
game is also added to (or updated on) `trailers/` at the root of the same
site's repo: a page of every trailer, each a still that plays it in place,
with Play now. `trailers/trailers.json` lists them, newest first (video.py's
`trailers()` shows the format; its links point at each game's trailer page
on the plans page, so nothing is copied); rebuild it with
`python3 "${CLAUDE_SKILL_DIR}/scripts/video.py" trailers trailers/trailers.json`,
and commit it with the trailer's page. Head it as the site heads its own
gallery page: copy that page's heading (its name and logo), the fonts it
loads and the heading's style into `brand`, with no line of words under it,
and check the logo, and the first trailer below it, sit where that page's
logo and first game do (measure both pages).
A gallery gamegen made has a plain title: use that. If the gallery
orders its games by a script of its own (a daily shuffle, say), give the
trailers page the same order: `"order": {"script": ..., "from": ...}`
(video.py's `trailers()` shows the format); `"order": "daily"` is a plain
daily shuffle. Nothing links to it unless the person asks (the
gallery's own page is theirs to change): give its address in the report.

**The arcade.** If the gallery has an `arcade/games.json` with this game in
it (arcade.md), put the mp4's address there as its `trailer`, in the same
commit, so it can be watched from the game's card.

## Afterwards

Put it in `design/STATUS.md` ("Trailer: media/trailer.mp4, page: <link>",
or "Video: …"). When its page is on the plans page (public), the README
shows it at the top: `[![Watch the trailer](media/trailer.jpg)](<page>)`,
just under the first screenshot. With `--package steam` (or a Steam build already made), say it's
ready to upload as the store page's trailer: Steam takes this format as it
is (1920 x 1080, 30 fps, H.264 and AAC at 48 kHz).

The report: where the file is, how long it is, what it shows, anything it
gives away, any sounds left out, and for a published game, that the next
`/gamegen --publish` puts it online with the repo.
