# Game design template

Write `design/GAME_DESIGN.md` with these sections. Be concrete: a builder
should be able to make the game from this document without guessing, and a
reviewer should be able to say whether it will be fun. Short sentences and
lists beat paragraphs.

```markdown
# <Game name>

*<One-line tagline.>*

## Pitch

Two or three sentences: what you do, why it's fun, what makes it different.

## Settings

- Platform: desktop | mobile | both
- Target: web (plain HTML and JavaScript, no build step) | <engine>
- Scope: small | medium | large (and why, if judged from the request)
- Kinds: <what kinds of game this is, such as platformer, puzzle, adventure, RPG, tactics; a mix lists each>
- Budget: $<n> for generated art and audio
- Tools available: <which generators, which keys, play-test tools>
- Credit: <the name from `publish.sh credit`, or none; never a stand-in>
- Decisions made on the player's behalf: <list>

## The player's fantasy

What the player gets to be and feel. ("A tiny dragon greedily filling a cave
with gold.")

Anyone with a name gets one that belongs to this world and this person, not
the first that comes to mind: too many games have a Pip, and two separate ones
both named their hero Tamsin. Names the request gives stay as they are.

## Core loop

The 10-second loop (what your hands do), the 1-minute loop (a level or round)
and the session loop (why you come back). Name the one mechanic the game lives
or dies by.

## Controls

A table per targeted platform:

| Action | Keyboard | Touch | (Gamepad, optional) |
|---|---|---|---|

The Gamepad column is required, covering every menu too, when the game has
controller support (see gamepad.md).

A game with online play also has an **Online** section (see online.md).

For touch, say where each control sits on screen, how big it is, and that it
never hides the action. Say the phone orientation (landscape, portrait or
either) and why, and, for a web game mainly meant for phones, whether the
title screen gets an Install button (otherwise installing is in Settings).

**On other devices** (skip for `both`): one or two lines on what a player
sees on the kind of device the game isn't made for. For `desktop`: on a
phone or tablet with touch alone, what works by tapping and what can't be
played. For `mobile`: on a computer, whether it plays with a mouse, or what
it needs that a computer lacks (several fingers at once, tilting, a tall
portrait screen). The build's notice uses these words.

## Structure and difficulty

Levels, areas, rounds or waves, in order, each with what's new about it (a
mechanic, an enemy, a twist). Describe the difficulty curve: what makes the
first level easy to learn and the last one a real challenge, and how the game
avoids frustration (checkpoints, generous hitboxes, lives, retries).

## Win, lose and progress

How you win a level and the game, how you lose, what happens then, and what
is saved between sessions. If one run takes more than a few minutes: what
quitting partway does (the run is kept to go on with, or the game asks
first, saying it will be lost).

## Screens

Title, how to play, gameplay HUD, pause, level complete, game over, victory,
settings (at least mute). One line each on what's on it.

## Juice

The list of small touches that make it feel alive: screen shake, particles,
squash and stretch, hit pauses, number pop-ups, transitions, sound on every
action. Mark which are must-haves.

## Art direction

- The style in one line, and what it's like (for the image prompts).
- The style anchor: which asset is made first and sets the look.
- Palette (a few named colors), and the game's logical resolution and pixel
  scale.
- Camera: side view, top down, square tiles seen from the front, isometric
  (then follow isometric.md), ... "3/4" can mean either of the last two. A
  named game settles it: Final Fantasy Tactics, Disgaea and Diablo are
  isometric; Shining Force, Fire Emblem and Zelda are square tiles seen from
  the front. Otherwise, isometric when height or facing changes the rules.
- How characters and backgrounds stay consistent across tools.

## Audio direction

The mood of the music (per area if there are areas), and the list of sound
effects by action. Note looping music and short, punchy effects.

## Asset list

| ID | What it is | Tool | Size and format | Transparent | Animation | Priority |
|---|---|---|---|---|---|---|

Tool is one of: nanogen, imagegen2, anim8gen, audiogen, code (drawn in code).
Priority is must, should or nice. Include UI pieces, icons (for web:
favicon and app icons), the title art and the social card.

## Tech plan

For web: the file layout, the game loop, how scaling, input, audio, saving and
installing work (see web-target.md), and the debug hook the play-test uses.
For other targets: the project layout and how it will be tested.

## Cut list

What to drop first if the budget or a technical problem demands it, in order. The
core loop is never on it.

## Effort and cost estimate

A forecast, not a promise: the only spending limit is `--budget`, and later
stages may add what the game turns out to need.

- **Effort:** how big the game is (areas or levels, characters, battles or
  encounters, screens, pieces of art, animations, songs and sounds), and the
  biggest and riskiest pieces of work.
- **Cost:** roughly how much of the budget each kind of asset will use. Mock
  pictures (`--mockups`) count at their expected cost, not their cap.

## Definition of done

A checklist the play-test verifies, for example (always keep the lines about
the game always going on and every screen looking finished: they apply to
every game):

- [ ] Starts with no errors at every targeted size.
- [ ] Every level can be completed, and the game can be won.
- [ ] Losing and retrying works.
- [ ] The game can always go on, even when played wrong ("No soft-locks" in
      review-roles.md).
- [ ] Every control works on every targeted platform.
- [ ] Every screen looks finished at every targeted size, from the first load.
- [ ] Music and sound play (after the first tap or key), and mute works.
- [ ] Progress is saved and restored.
- [ ] (Web) Installs as an app and works offline.
```
