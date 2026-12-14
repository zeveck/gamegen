# Platformers

For: platformers (side-scrolling or single-screen), and games that mix one
in (a platformer with puzzles, a metroidvania). Give it to the design
reviewers, the builder, the play-test and the polish reviewer along with
their roles, and read it again when a change adds or changes a level,
the jumping or a character's movement.

These are lessons from real games gamegen has made. Everything in SKILL.md
and the other references still applies.

## A bot's proof isn't a play-test

A search bot that runs the game's own update loop is a good way to prove
every level can be finished, by every character, with every pickup. Keep
it. But it plays the way it was written to, and real players don't: in one
game a bot proved every level with all pickups and no bumps, and three
rounds of real-input play-testing still found every problem below. So prove
completion with the bot, then play every level with real input
(playtest-guide.md, "Play it with real input") the ways a player does:
jumping as the toe reaches the edge, a little early, with jump held all
the way, and holding Right and hopping. With several characters that move
differently, do it with each, and always with the widest and the slowest.

## Edges and corners

**Corner perches.** Landing with the middle of the feet just short of a
ledge's corner can leave a character stuck in mid-air, standing on
nothing the game counts, with jump ignored. A character is either standing
(and can jump) or falling; never neither. Land on every ledge corner from
both sides, short by a few pixels, and check the character drops or stands
and can jump either way.

**Toe-at-the-edge take-offs.** Players jump as the front of the feet
reaches the edge, not the middle. If support is measured at the middle of
a wide hitbox, a wide character leaves the ground far behind where the
player thinks, and gaps it "can" clear fail. Measure gap limits from a
toe-at-the-edge take-off (the hitbox's front edge at the ledge's end), and
try every gap with the widest character.

**Overshoots.** A full held jump from the fastest or highest jumper can
fly past narrow stepping stones and stairs of branches. Try each narrow
landing with a full held jump from the character with the most reach;
widen it or make a short hop enough to make it.

## Falling short

**Respawn behind the fall, not far back.** A jump a little early that
falls short should cost a moment, not half a level. Put the player back
at the nearest safe ground behind where the fall began (the last place
they stood), not at a checkpoint placed before the gap that only counts
once they're beyond it. Test "jump a little early" at every gap and see
where it puts them.

## Creatures in the way

**A fair window, measured.** "The bot passed with no bumps" isn't a fair
window: one bot passed a bee only by a corner slip no player would find.
For each hazard, measure the clear window for the slowest and widest
character's real crossing (from where they can see it to safely past),
and make sure there is one a player can read and time.

**A cheap difficulty check.** Play each level holding Right and hopping,
never dodging. If that gets nearly every pickup with no bumps, the
creatures aren't in the way and the meter or score means nothing; move
them onto the path the pickups lead along. The design's difficulty can
still be gentle; this is about the creatures mattering at all.

## Replaying solutions in the browser

A bot's solution, made one fixed step at a time, drifts off when replayed
with real key presses. Replay it through the debug hook's
`replay(solution)` instead (playtest-guide.md, "Prove every level can be
finished"), and still play each level with real keys.
