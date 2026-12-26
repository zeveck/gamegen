# Fighting games

For: games where players fight each other or the computer, a match at a
time (one-on-one fighters, platform fighters, arena brawlers), and games
that mix one in. Give it to the design reviewers, the builder, the
play-test and the polish reviewer along with their roles, and read it
again when a change adds or changes a fighter, a move, the computer
opponent or how a match flows.

These are lessons from real games gamegen has made. Everything in SKILL.md
and the other references still applies. Fighting games differ widely, so a
part that starts with "if" is only for games that have the thing.

## Players never stop pressing attack

They press it through the knockout, the results and whatever comes next,
and the attack buttons are often Confirm and Back too. In one game mashing
skipped the ending and unlock cards, and online it left the room; two
rounds of review each found new screens where it did. Results, unlocks and
endings stay up long enough to read however fast attack is pressed.
Mashing never leaves a match: that takes holding something other than
attack, or a question that starts on "Stay" and that attack can't answer. Play-test a whole session hammering
attack, and another holding it down.

## Every start and every end

Play each way a round and a match can begin and end, and watch it through
to the results: the opening call, each kind of win, time running out, both
falling at once, a draw, the deciding round (whichever of them the game
has). In one game "Round 1" was never announced, and the loser's fall
played a second time when the match was decided, which the owner found
after release.

## The fight apart from the drawing

Keep the fight's rules away from drawing and sound, moving in fixed steps,
so the same presses always give the same fight. Checking a computer
opponent takes thousands of fights played without drawing, which depends
on it, and in one game it made adding online play later a small job. The
stricter rules in online-rollback.md matter only if online play is likely.

## If the computer plays a fighter

Not for waves of simple enemies.

**Prove its difficulty** with many matches run without drawing:

- If it has difficulty levels, each clearly beats the one below, both
  playing the same fighter, by more than luck: 200 matches still leave a
  win rate about 7 points out either way.
- Decide which levels a button-masher should beat (often only the easiest;
  none, where timing is everything), and check it does.
- The design says how skilled a player must be to beat the hardest. Test it
  with a scripted player of that skill: in one game the boss was meant to
  be beatable, and at first its test player won about 2% of matches.
- Look for one move repeated endlessly. One computer fighter used the same
  special about nine times in 15 seconds.

**The game's special idea works on it too.** If a move works by confusing
or pressuring a person, give the computer the same weakness, and measure
fights with and without it. In one game the signature move turned the
opponent's controls around, and it cost the strongest levels almost
nothing.

## If there are more than two characters to choose from

Finish two very different ones first, through to their final art, then the
rest: in one game, the first two showed what the other seven's animations
needed. Balance only with everyone in, and look into the outliers before
changing their damage. With all nine in, win rates between equal computer
players ran from 12% to 94%, partly because the computer misjudged short
reach, not because the characters were weak.

## What you see is what hits

The strike's pose shows on the first frame that can hit. Look at the hit
areas drawn over the art, for the smallest and the largest fighter, facing
both ways, and check each can reach the other. In one game the two
fighters with short reach won only 12% and 18% of their matches until
their attacks stepped forward.

## If two buttons together are a move

Nobody presses both at once, so allow a few frames between them, and count
the gap in real frames, through any freeze on a hit too. In one game the
freeze stopped the clock that measured it, so presses up to 15 frames
apart set off a costly move by accident. Test three things: a
slightly uneven press works, two presses in a row don't trigger it, and a
single press doesn't feel late.

## Telling the player

- **If fighters have more moves than one picture can show,** put a move list
  in pause, with the player's own buttons, and give them somewhere to
  practise. One game's owner had to ask for both partway through.
- **Plain words.** Explain or avoid the genre's jargon ("Fast rushdown,
  morphing mix-ups" had to be explained; "Fast and relentless: gets close,
  keeps you guessing" doesn't), and describe a strong move rather than
  quoting its damage. Numbers the player can see or spend are fine: a
  timer, a meter, a platform fighter's percent.

## Play-testing it

Test in two ways, and say in the report which was which: real presses, for
how it feels, and moments set up through the debug hook, for what rarely
happens (a finisher, a last-second draw). If the game has a computer
opponent, let it choose which real keys a scripted player presses: in one
game a simple script kept losing, and reviewers took several tries to
reach a finisher.
