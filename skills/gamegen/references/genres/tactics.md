# Tactics games

For: turn-based tactics games and tactics RPGs, where units move and fight on
a grid (like Final Fantasy Tactics, Shining Force, Fire Emblem, Disgaea or
Into the Breach), and games that mix one in. Give it to the design reviewers,
the builder, the play-test and the polish reviewer along with their roles, and
read it again when a change adds or changes a battle, a unit, a rule or the
computer's play.

These are lessons from published games (what their makers changed, and what
players complained about for years) and from our own. They say what goes
wrong, not what the game must be: a part that starts with "if" is only for
games that have the thing. Numbers are starting points.

**The request wins.** If it asks for huge numbers, endless grinding, misses,
big armies or losing people for good, build that, and build it well: the
lesson then says what to watch, never a reason to refuse.

- **The map is seen corner-on** (diamond tiles), in 2D: read isometric.md too.
  In 3D, don't, but the same things go wrong: mark drops that face away, show
  the height under the cursor, outline anyone hidden, and let the camera turn.
- **Fights cut to a separate picture of the two sides:** read
  tactics-scenes.md too.
- **It has levels, towns or quests:** adventure.md's lesson on puzzles and
  quests applies.

## Decide first, in the design

- **Whose turn it is.** Whole sides in turn: easy to follow, good on phones,
  but a side can gang up on one unit before it answers. Or everyone in order
  of speed: spreads the action, but needs the order on screen all the time.
  Design the battles for the one you pick.
- **Where the fight is shown:** on the map, or in a VS scene.
- **How many:** 4 to 6 units a side to begin with, on 8x8 to 12x12, fighting
  by the second round, over in 5 to 15 minutes. Too large and long is the more
  common mistake: one well-known game was criticised for losses that cost 45
  minutes. One extra enemy is a big step in difficulty; err on the easy side.
- **The battles, in a table,** before any is built: the goal, the map's shape,
  what's new, a second thing to care about, and what hurries the player. No
  two neighbours share a goal and a shape; at most a third are "defeat
  everyone". A battle to reach or hold something becomes that too if killing
  everyone also wins: in one game it was over before its flood mattered, until
  that win went and enemies came from behind.
- **What happens to the fallen.** By default they're out for this battle and
  back for the next. Lost for good only if the request asks: most players
  reload rather than accept it.

## Build the rules without the drawing

One module holds the battle as plain data, with no drawing, sound or clocks,
and its random numbers seeded and part of that data. Everything below leans on
it: the forecast, the computer's play, undo, saving and thousands of test
battles.

**One function works out an attack.** The forecast, the computer's choice, the
attack itself and any scene all use its answer. Published games have shown
wrong forecasts, most likely from doing the sums twice. It's told where the
attacker would stand, and then their old tile counts as empty (in one game a
healer mended someone who had already left).

## A player always knows

- **Before confirming:** damage, chance, what comes back, health left, who
  else is hit, and a clear mark if someone would fall. For a delayed spell,
  also who acts before it lands.
- **Who can reach me:** a tap or hover shows one enemy's reach. That comes
  first: a switch that shades every tile any enemy could hit is worth having,
  but colours most of a small map at once.
- **If units act one by one:** the next eight or so turns, always on screen,
  with delayed spells in the same row, and always this unit's own next turn,
  even past the end of the row. A hidden order is a common complaint about
  Shining Force. When a turn comes round, show whose it is, and open their
  moves only once the player chooses them (a press on them, or one key or
  button): opening them unasked, straight after End turn, felt wrong. If whole
  sides move, the player picks anyone, and a key jumps to the next who can
  still act.
- **Colour isn't the only sign.** Move, attack and danger tiles each have a
  pattern too.
- **What wins and what loses,** on screen in every battle. If one person's
  fall loses it, the goal says so, and the losing screen names the cause. A
  battle opens by showing the goal's place on the map if it's off screen, and
  reaching it wins at once, with nothing more to choose.

## Undo

A move can be taken back until something has come of it: an attack, a trap, a
pickup, something revealed, or another unit using where they stood (in one
series players got free team attacks by moving, being counted and undoing).
Undo restores the random numbers too.

## Chance

People read 85% as "can't miss". By default attacks don't miss. If they can:
few and high chances, the shown number is the true one (or the error only
favours the player), and never on what the player did perfectly: an attack
from behind, or reviving a friend.

## Numbers

- Small, with damage a player can work out, unless huge numbers are the fun
  (then shorten them, 1.2M, and keep the forecast exact).
- Attack minus defence is easy to plan with and breaks as levels grow: if
  attack starts 4 above defence and both gain one a level, a unit four levels
  up can't be hurt. At least 1 damage always, and check the strongest and
  weakest squads the game allows against every enemy: each side needs 1 to 8
  hits.
- One bonus for high ground, not three. Bows that gained range, aim and damage
  from height took over one game.
- **If the ground has heights,** settle how many levels each unit can step up
  and drop, and how far up or down a blow reaches. Show it in the reach, and
  when a tile is refused, say why over it ("too high", "too far", "taken") and
  keep what was chosen.

## The computer's turn

- **Try every tile it can reach with every action, score each, take the
  best.** Five things to score are enough: damage, a kill, getting closer, not
  hurting its own side, not wasting the action. Add one only after watching it
  do something stupid. Too clever looks random: players must see why.
- **Behaviours make battles differ, not cleverness.** Some charge; some wake
  when someone is within two turns' reach; some wake together. Lone guards who
  wait get lured out one by one.
- **Each boss fights its own way,** picked for who they are and what the
  battle is about: one hunts you down, one guards a place, one keeps its
  distance, one can't move at all (it *is* the reactor). Whichever it is,
  hitting it from out of its reach is never free and easy: something answers.
  It comes after you, takes cover or wakes its guards; one fixed in place
  might have a long shot, a shield to bring down first, or help that keeps
  arriving. In one game a boss who never left her spot was shot for five
  rounds, with two guards asleep beside her. Ordinary enemies who are shot
  wake, and react if they can.
- **Its whole turn takes 15 seconds at most,** about one per unit that acts,
  with no camera trip for those who don't. Holding a button speeds it up, and
  a setting keeps it fast. With VS scenes it takes longer, about two seconds a
  scene: one press skips the rest.

## If enemies show their next attack

As in Into the Breach: draw every target tile and the order they strike in,
and redraw both when anything is pushed. Give them something to hit besides
the squad: with only units as targets, walking away wins. The *sensible* test
player below protects first.

## Keep it moving

Without pressure, the best play is to creep forward and let them come.

- Something the player can see hurries most battles: a thief heading for a
  chest, a village under attack, a rising alarm.
- Reinforcements are announced a turn ahead, with the place marked, and never
  act on the turn they arrive.
- **Decided battles end.** With two enemies left, or when nobody has fallen
  for a long time, the rest charge, flee or give up. If the goal is to get
  somewhere, and nobody is left or still coming to stop you, offer to finish
  there and then: no walking across an empty map. (Not "no damage": in one
  test every wound was healed, and a battle ran 286 turns.)
- End Turn asks only when someone can still act, and says who.

## Touch, keys and controller

- **The first tap shows, the second does.** Tap a unit: its reach. Tap a tile:
  a faint copy stands there, with what it could attack. Tap it again, or a
  button at the edge: it goes. Tapping an enemy in reach offers the move and
  the attack together. Phone versions of the classics are remembered for wrong
  taps.
- A drag moves the map and never chooses, and the camera stops the moment a
  finger lands. Two things under one finger: the one that can be chosen now
  wins.
- With keys: a tile cursor, the next unit that hasn't acted, jumping between
  targets, and a Back that undoes one step.

## Getting stuck

The genre's own ways ("No soft-locks" in review-roles.md):

- **Saved between linked battles you can't win.** Final Fantasy Tactics' most
  famous fault, for 28 years. Every loss offers another try, with a changed
  squad, and a way back to where you can train; there is always a save from
  before the chain.
- **A squad too small or weak to go on.** Every battle can be won by the
  weakest squad the rules allow: keep a recorded win as proof.
- **Nobody can hurt or reach anybody.** Check that each kind of movement can
  get where it must, with doors shut and bridges out.
- **Lost before the first turn.** In 200 openings, nobody the player must
  keep, at full health, falls before the player first acts.

A battle saves after every action, and Restart and Leave are always in pause.

## If units grow

- Pay most of it for winning, the same to everyone: in one game three battles
  left one at level 6 and another at 3, a smaller bonus for kills didn't cure
  it, and this did. After the last battle nobody, healers and bench included,
  is more than a level or two behind.
- Nothing worth farming, unless grinding is the game: hitting your own side or
  leaving one enemy alive earns almost nothing. Extra battles are a choice,
  never forced.
- A new recruit joins at the squad's level. One who beats everything alone, or
  arrives too weak to use, is wasted story.
- A loss keeps what was learned, and says so.
- Growth can decide a battle alone (in one game, two unspent lessons each were
  2% or 79% won), so before a battle, say if someone still has something to
  learn.

## If there's a story

- Scenes have six places to go: before the battle, at its start, on reaching
  somewhere, at someone's fall, at the leader's fall, and after. All
  skippable.
- Only people who can't be missing carry the plot. Everyone else's lines check
  they're there. Play the story once with the smallest squad possible.
- If someone can be won over in battle, somebody hints who should talk to
  them.
- **Between battles,** one place to walk round that changes with the story (a
  camp: a few people with new lines, a shop, something to find, a possible
  recruit, the way out) gives most of what players love about Shining Force's
  towns. A menu gives little, and a whole world costs a lot. Draw it with the
  battle's own tiles and characters.

## Play-testing it

With the rules alone, in the game's `tools/`:

1. **Random legal play,** hundreds of battles a map: one unit to a tile
   (unless they can be carried), nobody dead acts, saving and loading changes
   nothing, undo gives back exactly what was there, and every result is what
   the forecast said. Nobody stops on a tile where anyone is drawn, bystanders
   included.
2. **Three scripted players** in every battle, 200 times or more (still about
   7 points out either way): *careless* walks up and hits, *sensible* uses the
   computer's own scoring, *patient* holds a narrow place and waits. If
   nothing is left to chance, vary the starting order and a little of their
   judgement, or it's one battle 200 times. The first battle: careless wins 8
   in 10. The last: sensible wins 6 to 8 in 10, and careless still 1 in 10.
   (Guesses to adjust.) They're three questions, not a ladder: if patient does
   far better than sensible, the battle rewards waiting. One enemy more took a
   last battle from 98% won to 51%, and a boss's health hardly moved it.
3. **The computer's play:** no attack that does nothing, nobody awake standing
   idle with somewhere to go, no pacing back and forth, and no safe spot from
   which a boss can be hit turn after turn with nothing in return.
4. **Length:** nothing over twice the usual number of turns, and none that
   never ends.

A script winning doesn't mean it's fun. Then play every battle by hand, with
real input, once doing exactly what the opening advice says: it must not be
what loses (in one game "find high ground" was).
