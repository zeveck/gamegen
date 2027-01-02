# Isometric games

Read this for any game with an isometric view, of any kind: tactics, action
RPG, city builder, puzzle. The design says so on its Camera line. Give it to
the design reviewers, the builder, the play-test and the polish reviewer along
with their roles. Everything in SKILL.md still applies; these games are 2D (a
3D one follows 3d.md instead).

The ground is seen corner-on, as diamonds twice as wide as they're tall. A map
of square tiles seen from the front (Shining Force, Zelda, most "JRPG town"
requests) is an ordinary square grid: skip this file, and correct the design's
Camera line.

## In the design

- **Tile size and height step:** 64x32 with 12 a level (doubled for painted
  art). At half the tile's height, 16, one level up in front already covers
  the middle of the tile behind: in one game that hid the middles of a fifth
  of all tiles, and going down to 12 left 3%. Cliffs look a little lower for
  it. Four to six levels are plenty.
- **One height per tile, solid to the ground.** No bridges to walk under, no
  overhangs, no upstairs. Each needs two places to stand on one tile, in
  movement, picking, drawing and the cursor. Have one only when the game is
  about it, and then count it as a feature of its own.
- **Does the map turn?** By default yes, in quarter turns, with two buttons
  and two keys, if where things stand matters (tactics, building): the first
  person to play our fixed one asked for it. One drawing of a building can
  serve all four sides if none of them has to be told apart; otherwise draw
  each side. Characters, code-drawn ground and anything round (a boulder, a
  tree, a round hut) turn free. A fixed view needs maps built for it (high
  ground at the back, low in front, nothing tall along the two front edges).
  Turning alone doesn't cure hiding, so either way plan the outlines below.
- **Which way is up?** Arrow keys and D-pads don't match diagonals, and
  players disagree. Up means up-right, right means down-right, and so on
  round; show small arrows with their keys at the cursor until the player has
  moved a few times, and offer the other way round in Settings. They never
  cover a person, or show beside other arrows. Draw them flat on the ground,
  long and thin: short fat ones seem to point nowhere. It stays tied to the
  screen when the map turns. After a turn, whoever is chosen is still in view
  and clear of the panels.

## The geometry: iso.js

Copy `${CLAUDE_SKILL_DIR}/templates/web/iso.js` into the game unchanged. It
has the parts that are easy to get nearly right, tested: where a tile is at
its height, which tile is under a finger, the drawing order while people walk,
which way a character looks, and who is hidden. Its comments say how to use
each. What they don't:

- **Picking.** The usual formula ignores height, and on hilly ground it picks
  the wrong tile most of the time. `pick` gives the tile the eye sees, and
  `face` says when that's a cliff's side: treat it as the tile it belongs to.
- **Order.** Draw what `order()` lists, in turn. Don't cache the whole ground
  as one picture: a hill in front must be drawn after the person behind it.
  Cache one picture per tile, and make them again when the map turns or the
  zoom changes. Move highlights and the cursor are drawn with their tile, so
  nearer hills cover them.
- **Water that rises:** a see-through sheet per tile, drawn after whoever
  stands there. Taps go by the surface seen, so give `pick` the water's
  height.
- **Big things** (a house, a wall, a large monster) go wrong when sorted as
  one tile. Give them to `order()` as its second list, and draw them in the
  strips it returns.
- **Bodies.** `pick` knows only tiles. The frontmost body under the finger
  wins, unless the ground behind it is what can be chosen now. The debug hook
  gets a "where would a press really pick this?" for the play-test: most of
  one tester's failures were taps on someone standing in front.
- **Moving freely** (not tile to tile): move in map units and then convert, or
  going up the screen is twice as fast. `order()` takes whole tiles only: give
  it the nearest one, or the two being crossed as `from` and `to`, and place
  the picture where they really are. A big monster goes tile to tile the same
  way.
- **If the map is big, or the player builds it** (a city builder): draw only
  what's on screen, with extra room at the bottom for tall things, and call
  `order()` again only when something moves. A switch hides buildings, and a
  new one's footprint shows before it's placed.

## Ground and cliffs: flat pictures, laid by code

Tiles drawn as blocks by an image tool look worse even when the angle is
right: in one game, dotted seams between them all and the same highlight on
every one. Ask for flat, square, seamless textures seen from straight above
(and cliff walls seen straight on: "flat even light, no shadows, no
perspective, no border"), and lay them on each face with `iso.face()`. In our
trials with nanogen every edge met, at every height, from all four sides,
nearly always from one try at each texture.

- **Fixed light:** the top brightest, the left side darker, the right side
  darkest, always by screen side.
- **No gaps.** The slanted edges of tiles are softened, and the background
  shows through as hairlines. Draw each face a pixel and a half past its
  outline, bake columns at the screen's real resolution, and place them on
  whole pixels. Check with bright magenta behind the map, at pixel ratios 1,
  1.25, 1.5 and 2.625, with the props off: none may show inside it.
- **Cliffs aren't squashed:** a side takes a piece only `iso.sideTall()` tall,
  and the rows go down the picture as they go down the cliff. Look at a wall
  three levels tall.
- **Made floors** (metal, paving): ask for "a regular grid of 4 by 4 plates"
  and give each tile one plate. The seams are then the grid.
- **No wallpaper look** outdoors. Take each tile's piece of the texture from
  where it is on the map, so the pattern runs on across tiles.
- **Patterns turn with the tile:** a cross becomes a plus, and slanted stripes
  go level. Look before a help screen names one.

## Making height readable

Players lose fights to hills they didn't see. Two levels up looks much like
one tile further back, so the drawing has to break the tie:

- tops a little lighter with each level, and lightness meaning nothing else:
  bring every ground texture to the same lightness in code first;
- a line across cliff sides at every level, so they can be counted;
- **a clear line along edges where the ground drops away behind.** Those
  cliffs face away and show no side at all: in our trial a staircase going
  down away from the viewer looked completely flat, and in the game that
  followed this line did more than everything else here;
- water and grass never close in colour, and floor patterns faint: a strong
  grid or checker hides the steps (run the grey test below on every floor);
- the height number of the tile under the cursor, when height is part of the
  rules;
- a soft shadow on the tile under everyone, which stays on the ground in a
  jump.

Test it: in a grey screenshot, someone can say which of two marked tiles is
higher, from every side the map turns to.

## Nobody hidden

- If the maps are made by hand, a script in `tools/` runs `iso.covered()` over
  every tile that can be stood on, from each side, and lists the ones that
  hide half a person or more. Fix the map: a fixed view has none, a turning
  one has none hidden from all four. Give it the height of trees and buildings
  too. The easy way to pass: the ground falls toward the viewer, and buildings
  stand at the back.
- **People hide people.** Someone straight in front covers half of whoever is
  behind. In a battle, start each side in a row across the screen, and draw
  health bars over everyone.
- Anyone still partly hidden gets a faint outline drawn over everything, for
  friends **and enemies** (players could see themselves but not what was
  hitting them in one game).
- **If two sides fight, everyone has a faint rim in their side's colour,**
  always. Without it, brown creatures vanished on brown ground in one game.
- An overhead view, if there is one, takes commands, and stays on.

## Characters

- **Two drawings make four.** Draw a front view looking down-right and a back
  view looking up-right, and flip them; `iso.facing()` picks. Flipping swaps
  the sword hand (fine) and any one-sided detail (not fine: no eye patch,
  lettering or single shoulder plate). Eight ways only for free movement.
- **Front first, then the back as an edit of it** ("the same character seen
  from behind, walking away toward the upper-right corner, face not visible"),
  or both side by side in one picture, which costs half. Say directions by the
  picture's corners, never "her left". If one faces the wrong way, flip it in
  code.
- **The feet** are one fixed point per picture, measured from the standing
  one, placed on the tile's middle. Never measure per frame, or people bob.
- **Stepping up or down:** `iso.step()` climbs first and then crosses, or
  crosses and then drops. Add a small hop to it.
- Bodies at most half a tile wide and one and a half times its height; weapons
  can stick out. Taller, and people standing in a line toward the viewer
  become one column, with health bars over the faces behind.
- **Moving:** a hop made in code will do. In one game a drawn walk looked
  better but cost $0.44 a character, and both its steps had the same leg
  forward. Save drawn walks for the lead, or for games where people walk about
  a lot.
- **If facing changes the rules,** show it on the tile too, with a small wedge
  at its edge: two flipped pictures aren't enough at that size.

## Buildings and props

**Indoors, walls stand along the two back edges,** whichever those are when
the map turns, and doorways sit in them. Without walls, a room looks like a
floor floating in space.

Draw a plain grey block of the exact footprint and height, in the game's own
angle, and give it to imagegen2 as the first image: "Image 1 is a geometry
guide. Replace the block with a cottage whose outline and walls follow its
exact edges." The angles hold, but it comes back 3% to 20% too big: fit it in
code by its widest part and its bottom corner, and check it with the tiles'
outline drawn over it.

## Play-testing

- Every tile's top, clicked in the middle of the part that shows, picks that
  tile, at every zoom and turn.
- Someone walks in all four directions beside higher and lower tiles, slowed
  down: their feet never vanish or show through a cliff.
- The edges, gaps and hidden-tile checks above.
- On a phone, a diamond is half as tall as it's wide, so a finger often picks
  the wrong one. The first tap shows, the second does. Choosing someone moves
  the map until they and their reach are clear of every panel, even at the
  map's edge: in both our games, panels over the action were a bigger problem
  than wrong taps.
