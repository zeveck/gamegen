# Battle scenes in tactics games

For: tactics games that cut from the map to a separate picture of the two
sides for each fight, as Shining Force, Fire Emblem and Advance Wars do, and
other games with such a VS scene. Give it to the design reviewers, the
builder, the play-test and the polish reviewer along with their roles, with
tactics.md.

Lessons from published games and from our own. The scene is the reward: large,
well-drawn figures that a map can't show. It's also seen a hundred times, so
it must be short, and easy to skip.

## Work it out, then show it

The rules decide the whole exchange first and return a list: each strike,
damage, counter, second strike, health after it, who falls, what was learned.
The forecast reads that list, and the scene only plays it back, as do the
quick version on the map and the skip. Test it: hundreds of fights watched,
skipped and with scenes off end the same.

## Short, and never in the way

- **About 2 seconds from map to map,** 3 to 4 with a counter or a level-up.
  Longer only for a boss or the first use of something. A 12-against-12 battle
  has over a hundred scenes; a small game of three battles had 55.
- **One button does both:** pressing speeds the scene up, and letting go
  within a fifth of a second skips it, from its first frame, special moves and
  level-ups included. That press does nothing on the map, even when the scene
  ends before the finger lifts.
- **Settings:** every fight, my turn only, or off (the hit plays on the map,
  in under a second). On by default: that's what most players want.
- The enemy's whole turn can be skipped with one press, and then the map shows
  who was hurt.
- The map's music plays on through. Cutting it for each fight grates.

## Few drawings, moved a lot

Shining Force II's fighters have five or six pictures each. What sells the
blow is the timing: hold the wind-up, hurry the swing, hold the hit.

- **One viewpoint:** both from the side, turned a little toward the viewer.
  (Shining Force looks over your own side's shoulder: lovely, but everyone who
  can be on either side needs drawing twice.) Draw everyone facing right and
  flip the other side, so an enemy who joins needs nothing new.
- **Four poses, in one picture:** ready, wind-up, strike and hurt, 2 by 2,
  "all exactly the same size and scale, all facing the right edge". With
  imagegen2 it cost $0.045, the same as one pose alone, and in one game the
  face, clothes and size held in all nine, first try. A pose made separately
  didn't match. Weapons are drawn in. No sets for each weapon, no separate
  critical.
- **Cut the sheet by its shapes,** not into quarters: poses nearly touch. Find
  the shapes on a small copy, or it takes minutes. Feet go on one line.
- **For a machine, count its parts** in the prompt ("one gun, two legs"): one
  grew a second barrel between poses.
- **One drawing leads to the others:** this figure first, the map figure from
  it (squatter, about four heads tall), and the portrait cropped from its
  head.
- **A background for each kind of ground** (4 or 5, not one per battle), with
  a plain floor where the feet go.
- **Slash, spark, arrow, fire, heal:** a few effects over the top, several in
  code.
- **By code:** breathing, the step in and back, knock-back, a white flash, a
  freeze of about 5 frames on the hit, shake, the dodge, the fall.

Finish one fighter against one enemy, moving, before drawing the rest.

**Timing to start from,** in frames at 60 a second: a beat on the map 15, open
24, ready 15, wind-up 14, lunge 4, hit held until the health bar stops,
recover 15, a beat on the result 10, close 24. Open and close evenly, slow at
both ends: at 15 and 13, with a fast start, it felt too quick. The skip still
works from the first frame.

## What it shows

Names, health that drains as the blow lands, the damage, and a short line for
what matters ("Counter!"). Each side stays on its own side all through. The
ground matches the tile. Archers and mages stand further apart. Healing plays
on the map unless the request wants it here (both would be on one side: show
the healer, then who is healed). Pop-up messages wait until the scene is over.

## Play-testing it

Film one of each kind (hit, kill, counter, miss, level-up, and heal if it has
a scene) and look at the frames. Time ten. Skip each at its first frame, in
the middle and at the end. Compare each result with the forecast.
