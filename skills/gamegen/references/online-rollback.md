# Rollback (fast online games)

Read this with online.md, for an online game played in real time: a
fighting game, or another fast game for two (a duel, a race).

Fighting games online play by **rollback**, as the big ones do. Each
player's game runs the match itself, 60 steps a second. Its own player's
presses count at once (after a fixed 2 frames, the same on both sides, so
it's fair); the other player's presses take a moment to arrive, so it
guesses they're still holding what they last held, and plays on. When their
real presses arrive and the guess was wrong, it goes back to that frame and
plays it again, all within one frame: the other fighter snaps to where
they really are. Most guesses are right, and at ordinary distances (a round
trip up to about 150 ms) it feels like playing side by side. Further apart,
the game holds a frame now and then rather than replay too far (at most 12
frames).

`netplay.js` does all of that. What the game must do is keep the match in
rules that can be replayed exactly.

## The rules, `game/rules.js`

```js
import version from './rules/version.js'; // written by rules-version.mjs
export default {
  version,
  init(seed, picks) { return { /* the whole match */ }; },
  step(state, inputs, frame) { /* one 60th of a second; may return events */ },
  winner(state) { return null; /* or 0, 1, 'draw' */ },
  checkPick(pick) { return FIGHTERS.includes(pick); }, // optional: gets null for no pick
  testPicks: ['ember', 'frost'],                       // if init needs real picks
};
```

- **The state is the whole match, and only data:** both fighters
  (position, speed, health, which move and which frame of it, hit stun,
  facing), the round, the timer, projectiles, the random seed. Plain objects
  and arrays of whole numbers, strings and true/false: no classes, no
  functions, no `Map` or `Set`, nothing from the browser, and **no
  fractions** (keep positions in small units, such as 1/16 of a pixel, so
  they stay whole: `x += vx` with `vx` in those units). It's copied every
  frame (`structuredClone`) and summed as text, so keep it small: a few
  hundred numbers, not thousands.
- **Same presses, same result, on every computer:** no `Math.random()`
  (draw from a generator kept in the state, seeded by `init`'s seed), no
  `Date.now()` or `performance.now()` (count frames), no `Math.sin`, `cos`,
  `atan2`, `exp`, `pow` or `sqrt` of fractions (they can differ between
  browsers: use tables of whole numbers made once, or whole-number math),
  and no reading anything outside the state (settings, the screen size,
  the frame rate). Division rounds explicitly (`Math.trunc(a / b)`).
- **Inputs** are a number 0 to 255 for each player each frame: one bit per
  button (left, right, up, down, and up to four more). A game with more
  buttons sets `inputBits` in its rules (up to 16, so `inputBits: 10` for
  four directions and six buttons), rather than packing them. The rules
  turn "left/right" into "forward/back" by facing, so both players' inputs
  mean the same thing. Specials (a quarter circle and punch) are read in
  the rules from the inputs of recent frames, kept in the state.
- **`step` changes the state and nothing else.** No drawing, no sound, no
  screen shake: it returns events for those (`[{ sound: 'hit-heavy' },
  { shake: 6 }]`), and the game plays each new one once (`takeEvents()`:
  a replayed frame's events don't repeat). Hit-stop (the pause on a big
  hit) is part of the state: frames where the fighters don't move.
- **`winner`** reads the state: a knockout, or the timer running out (then
  more health wins, or a draw). For a best of three, the rounds are in the
  state too, and `winner` answers only once the match is decided. Once
  it has answered, it keeps that answer: `step` stops changing health and
  the clock (the knockout pose and slow-down still play), since the server
  ends the match on the first frame `winner` answers and each player's copy
  may run a few frames past it.
- **`version`** names the rules, so the server tells a copy with any others
  to update. `node ${CLAUDE_SKILL_DIR}/scripts/rules-version.mjs game` writes
  it: once before the first run, and again after every change to the rules
  (the bots fail if it's out of date).
- **The same rules play offline.** The local game (against the computer, or
  two players on one device) runs the same `init` and `step`, so there's
  one copy to tune and test. A computer opponent's memory (what it saw, what
  it plans) stays out of the online state, which is copied every frame: in
  one game it was three quarters of it, and made rejoining five times
  slower.

## Drawing it

- **Draw from `np.state` every frame,** and only from it: the game keeps no
  copy of the fighters' positions of its own. Animation frames come from
  the state (the move and its frame), so a replay picks the right pose.
- **The fixed step.** The game's update runs exactly 60 times a second of
  real time (an accumulator, as web-target.md's game loop), calling
  `np.tick()` once each; drawing runs at whatever rate the screen does. A
  held frame (`tick` returns false) just draws the same state again.
- **Effects that aren't the match** (sparks, dust, the camera easing) live
  in the game, started from events, and never feed back into the rules.
- **What can't be taken back waits.** A wrong guess can show a hit that
  never happened. Hits and dust play at once (`np.takeEvents()`); announcer
  lines, knockouts and finishers wait for `np.takeConfirmed()`, which gives
  each event once both players' presses have settled it, a moment later.
  Each list has every event: play each kind from one of them.

## Checklist for the design review

1. Everything that decides the match is in `rules.js`, and nothing else is.
2. The state is whole numbers, strings and true/false, in plain objects
   and arrays.
3. No randomness, clocks or fractions' maths outside the rules' own.
4. Sounds and shakes are events; hit-stop is state.
5. The local modes use the same rules.
6. Nothing in the online state is there only for a computer opponent.

## Testing the rules

Before the browser, from Node:

- **Same twice:** play 10 minutes of random inputs from a seed twice, and
  compare the states' checksums every second (`checksum` from netplay.js):
  identical.
- **Whole numbers:** the bots (online.md) check every second's state has
  no fractions; any error names the field.
- **Replays match:** the bots play through the lag proxy, so replays happen
  constantly; the server compares every second, so any difference ends the
  match with `desync`.

## When copies disagree

A `desync` names whose copy disagreed with the server's. It's a bug in the
rules, never a reason to switch the check off. Usually: a fraction (a
speed of 2.5), `Math.random()` or a clock in the rules; something read
from outside the state (a setting, the screen size); an object kept between
frames outside the state (a cached "current move" object that a replay
doesn't rewind); or an iteration order that depends on something outside
(a `Set` or `Map`). Compare two runs' states frame by frame from the same
inputs to find the first frame where they differ, then the field.
