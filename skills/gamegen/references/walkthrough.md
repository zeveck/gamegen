# The walkthrough (`--walkthrough`)

`--walkthrough` makes a page that follows one full run of the game, start to
finish, with plenty of screenshots and plain explanations, so the person can
review the whole game, and how a run of it plays out, without playing it
all. If the game has a story, the page tells it too.

Make it once the game is finished: at the end of Phase 8, after the polish
pass, so every screenshot shows the game as it ships. Given on its own on a
finished game, make it now and do nothing else (no setup check: nothing is
generated). After a `--change` or `--fix` that changes what a player sees on
the way through, update only the chapters it touches ("Updating it").

## Real play, never guesses

Everything on the page comes from actually playing the built game through
in one run, from New Game to the end: real screenshots of the real game,
describing what really happened. Never the design on paper, mock pictures,
or what the game is supposed to do. Use the level solutions recorded in the
play-test to get through, but take the pictures and notes as the run goes.
Never skip ahead (jumping to a level or a boss, giving items): a whole run
from New Game finds bugs that shortcuts hide, such as a boss that can't be
hit once the screen has scrolled. (Going on from where the run stopped,
after fixing a bug or losing a fight, or an update starting from this
run's own save ("Updating it"), isn't skipping.)

- **Serve the game** as the play-test does (playtest-guide.md) and open it
  in a fresh `playwright-cli` session at a desktop size (a phone size for a
  phones-only game), with no debug views or test hooks showing on screen.
- **Say how long it will take** before starting, as playtest-guide.md says
  for long runs.
- **Take a screenshot** (`playwright-cli screenshot`) of every screen and at
  every moment that matters: the title, how to play, each level or area as
  you arrive, each new character, item or idea, each puzzle and how it's
  solved, each boss, story scenes and choices, a loss if there is one, and
  the ending. Save them in `.gamegen/walkthrough/shots/`, numbered in order.
  Look at each one: a picture that shows nothing (a fade, a loading screen),
  or not what the text will say, is retaken.
- **Let a script play and watch:** for anything longer than a few
  screens, play it with a script that presses keys the way the recorded
  solutions do, and takes a picture whenever something changes (a new
  area, level or wave, a battle starting, a power-up, a banner) and every
  few seconds in between as a back-up, logging the game's state with each
  picture (where you are, health, level, score). The log is what the text
  is written from. In a turn-based game, not a picture per move: each
  level's start, each new idea, a tricky moment and the end card. Where the
  game's test hooks let the script move it on a frame at a time, do that,
  in short batches, and stop for a picture only when something worth
  showing happens (a new line of dialogue, a card, a room, an item, a boss's
  next phase): the game waits while the picture is taken, so pictures never
  change the run, and no moment slips by between pictures. The pictures
  are a pool to choose from; the page uses a small part of them.
- **Before the whole run,** try the script for a minute and look at its
  pictures. Check the route leaves the player with what the later parts
  need (money, keys, items): an opening that drifts can leave them short
  many parts later. To prove the script on the late parts first, a
  practice run may use the game's own test shortcuts; nothing from it goes
  on the page.
- **A long run** (more than a few minutes) follows "Long runs" in
  playtest-guide.md, and when it gets stuck it pauses (taking no pictures)
  and waits to be told what to do, rather than ending: a long run lost to
  one stuck step is hours lost. Plan it in three stages from the start:
  build and try the script; let the run play on its own; then write the
  page from its pictures and log. If the game saves, copy its save (for
  example its localStorage) into `.gamegen/walkthrough/saves/` after each
  part, named by part, so the run can carry on from it and an update can
  start from it. Write the page into `manifest.json` as you go, so an
  interruption, or a fresh agent taking over, loses nothing.
- **If the script controls the game's clock** (Playwright's `page.clock`),
  keep it paused between steps, so taking a picture doesn't use up play
  time. A paused clock also holds timed pop-ups on screen, so move it on a
  moment after one. Taking pictures can change how a game with chance in
  it plays out, so write the page from the run that took the pictures,
  never from a practice run.
- **Every line of dialogue:** catch each one just before the key press that
  dismisses it, once it has finished appearing, with a picture: the run
  moves too fast to catch them by looking every so often. A choice gets its
  own step: the press that finishes the text must never pick an answer.
- **Anything on screen briefly:** catch a pop-up right after the action
  that causes it, something that fades in once the fade ends (a script
  that steps the game faster than real time can catch a card half-faded),
  and anything the route clicks past ("Continue", the ending cards) before
  the click. Text that changes with no press (a reply, the words after a
  choice) gets its own picture too: compare each new block of text with the
  last one pictured. In a 3D game, draw a fresh frame (step one frame, or
  call the game's own draw) just before each
  picture, or it can show the scene before.
  When the run is over, check the pictures against the log for gaps before
  writing.
- **Slow down for the big moments:** a route that hurries through a boss's
  last turns, a choice, or the credits leaves no picture of them. Wait at
  those, so the page shows them rather than describing them.
- **Wait for counters to finish:** a score or tally that counts up shows
  the wrong number until it stops; take the picture after.
- **Show a mistake once:** a run on perfect solutions never shows what
  happens when you get stuck or pick wrong. Make one wrong move on purpose
  (a short extra visit is fine), and say so on the page. Likewise, if the
  route never uses some of the game's ideas, show them with a harmless real
  action and say so. A script that heads straight for the exit skips the
  best parts: give it detours to the extras it can reach (people to rescue,
  weapons, secrets). Where dying is part of the game's idea, show one
  death at a natural point, and say so. After the ending, play one round of
  any bonus or endless mode, and say on the page that it shows only that
  round.
- **A lost fight** is part of the run: retry it as a player would, and the
  page tells it. Recover between fights where the game lets you, as a
  player would.
- **Write it down as you go:** what you did, what happened, the lines
  characters say (word for word, from the screen), and anything surprising.
- **If the run can't go on** (a level can't be finished, the game freezes),
  that's a bug: confirm it in the code, file it as report.md says if the
  game has a repo, fix it if you're sure of the fix (with the checks
  change.md asks for), and go on from where the run stopped. If it can't be fixed now,
  the page says plainly where the run stopped.
- For a target that can't be run here (other-targets.md), say there can be
  no walkthrough until it can be played, and stop.

## Writing it

Write for people, not for agents: friendly, plain and non-technical, like a
good player's guide. A friend who has never seen the game should be able to
follow the whole run just by reading.

- **Chapters** follow the game: a short intro, then one chapter per level,
  area or act, in the order played, and the ending.
- **Size it to the game:** about two pictures on the page for each level
  or part (the run takes many more: pick from them), plus each new idea.
  Of a step that repeats (every piece's last stitch, every level's end
  card), show one, then only what's new. A short game takes 20 to 40
  pictures; a long one 100 or more.
- **Every chapter** says what's happening, what the player sees and does
  next and why, and how it leads to the next part. Every screenshot gets a
  caption saying what it shows, and alt text.
- **The story, when there is one:** who the characters are, what happens and
  why it matters, the key lines of dialogue (quoted as the game shows them),
  choices and what they changed, and how it ends. The page gives the whole
  story away; the intro says so.
- **Check every fact** against the screenshots and the game's own settings
  and design before it goes in (how tough a monster is, when a power is
  learned, what a menu offers): a guess that reads well is still a guess.
  Quote lines from the full log, never a shortened one, and look at a
  picture before using it for a big moment.
- **Never:** file names, code, test or build talk ("the replay", "the
  solver", "debug"), prices, tool names, or anything secret.

## Building it

`scripts/walkthrough.py` does the work: it makes web-sized copies of the
screenshots, copies the font, and writes the page in the game's colours,
with a menu of chapters. It never changes the game's own files. Its opening
comment shows the manifest's format.

1. **Write `.gamegen/walkthrough/manifest.json`:** the title ("<Game>:
   Walkthrough"), the intro, the game's address as `play` (it puts a
   **Play now** button under the title screen and at the end), the game's font
   (for headings, the menu and buttons) and, if the game has a font meant
   for reading, that one as `body_font` (otherwise paragraphs use a plain
   font, since a pixel or display font is hard to read at length), three
   colours, the title screen's screenshot (shown framed beside the
   intro), and the
   chapters, each a list of blocks
   (`text`, `shot` with `caption` and `alt`, and `say` with `who` for a
   line of dialogue).
2. **Run** `python3 "${CLAUDE_SKILL_DIR}/scripts/walkthrough.py" .gamegen/walkthrough/manifest.json`
   from the project folder. It stops and lists any file that's missing.
3. **Look at it:** serve `.gamegen/walkthrough`, screenshot it at desktop
   and phone sizes, and read it through once as the person will: does it
   follow a real run, in order, and make sense to someone who hasn't played?

Change the page only through the manifest (or, for something the script
gets wrong, the script): a rebuild writes `index.html` afresh. The shots
and the manifest stay in `.gamegen/walkthrough/`, outside the game's repo.

## Updating it

After a change, redo only what it alters, and keep the rest of the page,
pictures and words, as it is.

1. **Find what changed for a player:** which chapters show a level, screen,
   line, rule or number the change touches, and anything later it knocks
   on (a cheaper upgrade bought earlier changes the fights after it).
2. **Play to the first of them** from the run's own save just before it
   (`.gamegen/walkthrough/saves/`), if the game saves, the save still
   loads, and the change can't alter anything before that point;
   otherwise play from New Game with the script, taking no pictures until
   it gets there.
3. **Take new pictures and rewrite only those chapters,** from that run's
   pictures and log, as for the first run. A picture whose part didn't
   change stays. Check the chapter after the redone ones still follows on
   (health, money and items as it shows them).
4. **If the change reaches most of the run** (a new start, every level
   rebalanced), play the whole run again instead.
5. **Rebuild and publish it again** where it is: only the files that changed
   need sending. Say in the report which chapters were updated.

`--walkthrough` given again with no change plays the whole run again and
replaces the page.

## Publishing it

With the plans page on for the game (`GAMEGEN_PLANS`, or an
unlisted page of its own), it goes there, and
the game's card links it: "Design and art pages" in plans.md. Give the
manifest `share` first (the page's address and a line about it, giving
nothing away), so a link to it shows a picture; plans.md, "How a link to a
page looks", says how to check it once it's live. Otherwise, on
claude.ai, as the art sheet is published (art-sheet.md, "Publishing it"):
the folder's `index.html`, `img/` and `fonts/` as an artifact titled
"<Game>: Walkthrough", in the batches the script lists, republished to the
same artifact later.

Every published game's walkthrough has its Play now button: the address is
the game's canonical link in `game/index.html`. A game that isn't published
yet goes without one, and publishing adds it (publish.md, step 4).

Put the link in `design/STATUS.md` ("Walkthrough: <link>") and in the
report, and say who can see it. With neither, say how to open the page
locally instead. Never stop the run over it.
