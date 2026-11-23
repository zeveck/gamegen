# Adventure games and RPGs

For: adventure games and RPGs, and games that mix one in (an
action-adventure, a puzzle game set in a world you explore). Give it to the
design reviewers, the builder, the play-test and the polish reviewer along
with their roles, and read it again when a change adds or changes a puzzle
or quest.

These are lessons from real games gamegen has made. Everything in SKILL.md
and the other references still applies.

## Puzzles that break without saying so

Puzzles and quests spread through a world carry what the player has done
(switches flipped, items used or given away, steps done in order). A player
who veers off partway through can leave one impossible to finish while
play carries on, the world still open, and nothing says so. The player
walks around for an hour before giving up. It's a soft-lock ("No
soft-locks" in review-roles.md), and must-fix, but checking that every
place can still be reached doesn't find it: every place can be. What's
broken is what they did, not where they are.

**In the design,** for each puzzle or chain of steps, say:

- what can't be undone (an item used up, a door that locks, a character who
  leaves), and what can be done out of order;
- what the player gets when it can no longer be solved: a reset they can
  see where the puzzle is, an undo, a way to get the item again, or the
  game noticing and saying so ("The bridge is gone. Reset the lock
  room?"). Never a silent dead end, and not just a menu option they'd have
  to know to look for.

The design reviewers check this list against the puzzles: a puzzle with no
entry, or with a way to break it the list misses, is a finding.

**In the play-test,** prove it:

- If a puzzle's state is small enough to search (a few switches, a handful
  of items and the order they're used in), the game's `tools/` has a
  solver that tries every state the player can get into and checks each
  can still be solved, or is one the game reports. It runs with the other
  tools, and again after any change to that puzzle.
- Otherwise, play the ways the design says it can break, in sequences, not
  single moves: half-solve it, wander off and come back; do the steps out
  of order; use the item somewhere else first; save, quit and continue in
  the middle. After each, the puzzle can still be finished, or the game
  says it can't and offers the way back. Do this for every puzzle the
  design lists as breakable.
