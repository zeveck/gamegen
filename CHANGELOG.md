# Changelog

gamegen uses the release date as its version: `vYYYY.M.D` (for example
`v2026.10.20`). A second release on the same day adds `.2`, a third `.3`, and
so on (`v2026.10.20.2`).

## v2027.1.2.2

- **Detailed mock pictures show the game being played.** `--mockups detailed`
  now pictures each area in play, boss fights, the special move and the cast
  side by side, so people can tell what you do in the game and what makes it
  different (#121).
- **Your plans page shows the whole plan.** gamegen treats it as your own
  page, so it no longer trims or warns about a plan because the page is on the
  web. Keys and prices still stay off, and so does anything you ask to keep
  off.
- **Design notes stay out when you didn't ask for them.** Publishing for the
  first time without `--making-of` put the plan, costs and review notes in the
  game's repo. They're now taken out, and gamegen tells you if older commits
  still have them.
- **A better search for keys before publishing.** It looks through every commit
  that would go online, not just the latest changes.
- **Offline copies finish more often.** When the host refuses a file, the game
  asks again instead of giving up, and it no longer says "You're up to date"
  when an update didn't arrive. Two games on the same `github.io` address no
  longer delete each other's copies. Published games get this the next time
  you publish them.
- **Small changes don't need every key.** `--change` and `--fix` stop for a
  missing key only if they'll make art or sound with it.
- **Clay models are kept** in `design/clay/`, so a later change can start from
  them.
- **Smaller fixes:** a game made inside another project no longer adds its
  publishing workflow to that project, a space after a value in `.env` is
  ignored, and gamegen stops less often to ask before running its own scripts.

## v2027.1.2

- **Pictures match the words about them.** Items, enemies, places, icons and
  story scenes are now checked in the game beside their names, descriptions
  and lines: the picture agrees with the words, and what they point at can be
  seen and isn't under the text (#117).
- **The same thing looks the same everywhere.** Every picture of a person,
  creature, object or place (in play, as a portrait, in a story scene) is
  compared side by side, so it only changes when the game means it to (#117).
- **Good art isn't left out by accident.** The play-test and `--bugcheck` now
  list the pictures a game never showed. gamegen looks at each one and uses
  it, or sets it aside with the reason. Art it decides against is still left
  out (#118).
- **Names on cut-up sheets.** When one picture of several people or poses is
  cut up, the check picture shows each name under its picture, so a mix-up is
  easy to see (#118).
- **Things are the right size beside people.** Props, furniture and the rest
  of the cast are now lined up next to the main character, in every kind of
  game. A marker that says "use this" points at the thing itself (#120).
- **Tactics games:** each boss fights in its own way, and hitting one from
  out of its reach always gets an answer. A battle about reaching a place
  can end once nobody is left to stop you (#119).
- **Isometric games:** rooms have walls along the back (#120).

## v2027.1.1

- **Characters fit their places.** Before a background is accepted, gamegen
  now puts the character on it at the size they have in the game, and looks at
  all the backgrounds together, so a door up to someone's chest or a tiny bed
  is caught. The polish pass and `--bugcheck` look for it too, and for any
  other art that's wrong at a glance (#115).
- **Obviously wrong art is fixed early.** It counts as a bug, not polish, and
  making a picture again counts as a small fix, with its cost given. It's no
  longer put last because it needs new art (#115).
- **The plans page links to each game's GitHub repo,** once the game has one.
  If the repo is private, the link opens only for people you've added to it.
  Cards on a page made with `--unlisted <name>` have it too (#116).
- **Search engines are asked not to list the plans page,** or the Design and
  Art pages on it. Trailers and walkthroughs can still be found. A page you
  already have gets both changes the next time one of its games is updated
  (#116).

## v2026.12.31

- **Unlisted games keep the GitHub link on their title screen.** With
  `--making-of`, a game on an unlisted page now gets the small link to its
  repo like any other game, even when the repo is private. A private repo's
  link opens only for people you've added to it, and the publish report says
  so. Games already published get theirs the next time you publish them
  (#114).

## v2026.12.30.4

- **`--unlisted` with a name** gives a few games a page of their own.
  `--publish --unlisted cousins` puts the game on `example.com/cousins`, on
  your gallery's site, with the other games you give that name: like a plans
  page for just those games. Nothing links to it, search engines are asked
  not to list it or its games, and the games' repos are private unless you
  say otherwise. You send the address to whoever it's for. It isn't private:
  anyone with the address can open it (#113).
- **`--fix all`** leaves out issues labelled `on hold`, and says which.

## v2026.12.30.3

- **`--unlisted`:** publish a game without featuring it. It gets its address
  and repo as usual, but stays out of your gallery, arcade and trailers page,
  and gamegen remembers, so updates keep it that way until `--unlisted off`.
  On a game that's already listed, it takes it out (after asking), and `off`
  puts it back where it was. Unlisted isn't private: anyone with the link can
  play (#112).
- **`--mockups` in three sizes:** `casual` (3 or 4 pictures, for the mood, as
  before), `detailed` (every area, the whole cast and the main screens) and
  `complete` (everything in the design). Add a number for the most it may
  cost, such as `--mockups detailed 20`. That's a ceiling, not a goal: gamegen
  says how many pictures it plans and what they should cost before it makes
  them. A number alone still works as it did (#105).
- **Links to a game's pages show a picture.** A design page, art sheet,
  walkthrough or trailer on your plans page now shares with a picture, its
  title and a line about it. Before a game is built, that's its title picture
  with its name on it; afterwards, its own share picture. Older pages get
  theirs the next time the game's card is updated. New games' share pictures
  also keep the name inside the middle square, the only part some apps show
  (#111).
- **Sound that fails comes back.** If the computer's sound failed for a
  moment, a game could stay silent until it was
  reloaded. New games start it again at the next press, and games you've
  published get the same the next time you update them (#101).
- **Clay games in 2D:** walks and runs use the step length claygen now works
  out, instead of one measured by hand, and ground pieces join by what they
  really show. Needs claygen v2026.12.27.2, and gamegen says so if yours is
  older (#102).

## v2026.12.30.2

- Several poses drawn in one picture are now cut into sprites by a tested
  tool, for any 2D game: it finds each pose by its shape, keeps them all at one
  scale, and marks where the feet stand so nobody slides when the pose
  changes (#110).
- Walks no longer limp: anim8gen now draws which leg goes where for each frame,
  so both steps don't lead with the same leg. Games kept inside another
  project's folder also keep their animation files to themselves. Both need
  anim8gen v2026.12.30, and gamegen says so if yours is older.
- Packing a game's art takes far less time: the file setting gamegen used was
  up to 45 times slower for files about 3% smaller.

## v2026.12.30

- **Tactics games.** gamegen now has a guide for turn-based tactics games and
  tactics RPGs, in the spirit of Final Fantasy Tactics, Shining Force, Fire
  Emblem and Disgaea. It covers battles that differ from each other, computer
  opponents that play sensibly, forecasts that are always right, turn order,
  fair losses, and no way to save yourself into a corner. It was built from
  research into the classics and from two trial games (#107).
- **Fights in close-up.** For tactics games that cut to a big picture of the
  two fighters, a guide to scenes that look great, take about two seconds, and
  can always be skipped (#108).
- **Isometric games,** of any kind: hills and cliffs at different heights, maps
  that turn, buildings, and taps that land on the tile you see. gamegen has
  tested code for the tricky geometry, and lays flat painted textures over it,
  so tiles always line up (#106).
- Play-tests now photograph banners that come and go, and a shop that redraws
  itself no longer swallows the next tap (#109).
- Characters get names that suit their world, rather than the first that comes
  to mind, and a walk is checked for both steps using the same leg.

## v2026.12.29

- "Report a bug": on a light accent color, such as yellow or gold, the form's
  buttons now have dark words instead of white, so they can be read (#20 in
  gh-feedback).
- Trailers: a long title card keeps its bold lettering when it's made smaller
  to fit (#104).

## v2026.12.27.6

- gamegen can now tell whether a game's bug reports are set up. When you
  publish, it asks your report server (nothing is filed) and says they're
  ready, or exactly what to change and where. Ask about any game with a
  report server, any time.
- Before publishing a new game, gamegen says when it will join your arcade,
  so you can say no, and its report says whether it did. `--arcade none`
  keeps a game out of it.

## v2026.12.27.5

- "Report a bug" now sends a picture of the whole screen: title screens,
  menus, scores and buttons, not just the part the game draws itself. From a
  pause menu it's the menu and the last moment of play together. Many title
  screens and menus sent no picture before.
- Nothing typed into a box on the page shows in the picture, and there's
  still no permission to give.
- If there's no picture to send, the report lists the words that were on the
  screen instead.

## v2026.12.27.4

- Online play: a match is no longer lost when both players are away at the
  same moment, such as when one takes a call and the other switches tabs to
  message them. The match waits up to two minutes for one of you to look
  again, and then 30 seconds for the other. (A page that has lost its
  connection still stops trying after about 30 seconds.) Games already online
  get this the next time they're published (#103).

## v2026.12.27.3

- "Report a bug" with a controller: pressing A (✕) on the form's close
  button no longer also presses something in the game behind it
  (gh-feedback 2026.12.27-2).

## v2026.12.27.2

- "Report a bug" with a controller: holding Create (View on Xbox, − on
  Nintendo) for a second opens it from anywhere, in every game with a
  controller and the report form, even if the game is stuck or never
  started. A game's own use of that button (often sound) now happens as
  it's let go.
- Controllers: games follow the one you're using. Some computers list one
  controller twice, and a game reading the first never saw a press.
- Reports: a title left empty is taken from what the player said or typed,
  and the form loads in older versions of Safari again (gh-feedback
  2026.12.27).
- `--feedback-server` on a game that's already online switches it over
  quickly, without a full publish; `--feedback-server all` does all your
  games.
- Setting up the reports app is simpler: GitHub shows you a code, and you
  paste it back. (It needed your browser to reach a page on your computer,
  which often didn't work.) An app made by hand works too.
- The reports app's details are kept in one place on your computer, where
  every game finds them, and your Cloudflare keys can be too. Publishing
  another game no longer needs the app's key at all.
- After an update, gamegen says how to see the new version: open the game,
  close it (every tab), and open it again, or pick "Update ready: Restart".

## v2026.12.27

- The arcade: leaving full screen during a game (F11) and choosing Keep
  playing now keeps the game in a window; F11 puts it back. And a game in
  the arcade may ask for the microphone, so Speak in "Report a bug" works
  there too (it was refused without asking). A game card's Trailer button
  sits in the middle of its name bar, and stays there on the card you're
  pointing at.

## v2026.12.26.4

- Lighter pictures: painted art goes into games as small WebP files, with the
  full-quality originals kept beside the game, and the play-test lists the
  heaviest pictures (#96).
- Smaller things (#98): a controller plugged back in never unpauses a game
  that was already paused; M and the F-keys can't be given to an action; How
  to Play shows only the controls in use; games say what quitting partway
  through a long run does; memory is checked over a long session; the art
  sheet can cut animations from a sprite strip; and `--change` looks for
  newer commits on GitHub first.
- Sound: the play-test catches a sound that stays silent the first time it's
  wanted, and loud moments no longer distort (#94).
- Testing real-time games: every one can now be stopped, moved on a little
  at a time and put straight into a moment, as 3D games could, and the text
  check says so when a game draws its words on a canvas, instead of passing
  it (#95).
- New: a guide for fighting games, from the first one made with gamegen:
  players who never stop pressing attack, a computer opponent whose
  difficulty is proven, hits that land where they look like they do, and
  more (#93).
- Helpers that work side by side no longer overwrite each other: each has
  its own folder, and its own of the game's files to change (#97).
- Online play: each player's game knows whether the other one is in the
  room, ready, or gone, before, during and after a match. Leaving on purpose
  ends the match at once, instead of keeping the other player waiting 30
  seconds, and a connection lost on the results screen comes back (#91).
- Online play: a friend who closes the tab by mistake gets their place back
  by opening the link again, a duplicated tab leaves the first one alone, a
  phone that can't play the game doesn't use up the friend's place, and
  nothing starts while a player is off sending the link (#99).
- Online play: games with more than four buttons besides the directions
  (a six-button fighter, say) can use up to 16 in all (#100).
- Online play, from its first use on a finished game (#92):
  - The last hit always shows: each player's copy catches up to the frame
    the match was decided on.
  - "Slow connection" no longer flickers, or sticks after a reconnect.
  - Any change to a game's rules is noticed, so an old copy is always told
    to update.
  - A player whose page is open but sends no presses counts as gone, instead
    of holding the match up.
  - The game still starts where the browser blocks storage, or when it was
    published with no server; leaving while connecting is quiet.
  - Announcer lines and knockouts can wait until they're certain, so a
    wrong guess never plays one.

## v2026.12.26.3

- Safety fix for games with online play: the game's server checks how much a
  message holds before unpacking it, so one tiny message can't tie the
  server up. An empty (`null`) message is refused like any other bad one
  (#90).
- **A game you've already published with `--online` keeps its old server
  until you publish it again:** run `/gamegen --publish` in its folder, and
  it gets this fix. Files you've edited yourself are never replaced: it tells
  you instead.

## v2026.12.26.2

- Reports filed by the game now go through your own **reports app**, a
  GitHub App made in one click the first time (`/gamegen
  --feedback-server`): name it, press Create on GitHub, install it. It can
  only open and label issues, works in private repos too, and nothing
  expires. There's no second GitHub account or token to make any more.
- In a private repo, the form thanks the player instead of linking an
  issue they couldn't open.
- Made a report account and token for yesterday's version? Neither is used
  any more: delete the token (or the account) on GitHub, and the
  `FEEDBACK_GITHUB_TOKEN` line from your `.env`.

## v2026.12.26

- Reports filed by the game now go through one server for all your games,
  instead of one per game: set up the first time you publish a game with
  it, and a new token reaches every game by publishing any one of them.
- Speak is only in browsers that turn speech into text themselves (Chrome,
  Edge, Safari). Recording speech and sending it to the server, for
  Firefox and the desktop apps, is gone: it was more than was asked for
  (#86).

## v2026.12.25.2

- New: `--feedback-server`. "Report a bug" can file players' reports itself,
  so they need no GitHub account and never leave the game: they press Send,
  and it's an issue in the game's repo, with a screenshot of the moment. A
  small server in your Cloudflare account (free) holds a GitHub token, from
  an account you can make just for this, so reports don't show your name.
  It's on for every game you publish once `FEEDBACK_GITHUB_TOKEN` is in your
  `.env`; the README's "Reports without a GitHub account" says how (#83,
  #84).
- Players can speak their report: a Speak button types what they say. It
  uses the browser's own speech-to-text in Chrome, Edge and Safari, and,
  with a report server, works in Firefox and the desktop apps too, through
  Cloudflare's speech model (#85, #86).
- With a controller, the whole report works without a keyboard: pick it
  from the pause menu (or hold Select for 2 seconds, in a game that doesn't
  use Select), hold Y and say what went wrong, and press Start to send it
  (#87).
- `--fix` asks before acting on any report filed from the game, whichever
  account filed it.

## v2026.12.25

- New: `/gamegen --arcade` makes one page where all your published games can
  be picked and played full screen, one after another, even with only a
  controller. Have every game in your gallery, just the ones you name, or the
  ones that work with a controller or a keyboard. It goes at `/arcade` on
  your gallery's site, and games you publish later join it by themselves.
- A Windows computer is never taken for a phone. Chrome can tell a game that
  a computer with no touchscreen has one, and no mouse, and games believed
  it: a "Made for a computer" notice on a computer, touch buttons, "Tap"
  instead of "Click", hidden keyboard help. New games start as they should,
  and the play-test checks for it (#82).
- On a touchscreen, touch buttons go away when a key, the mouse or a
  controller is used, and a touch brings them back. The notice for other
  devices stays away while a controller is connected.

## v2026.12.24.5

- A game whose code goes missing after its page has finished loading now
  stops trying after a few reloads and says so, instead of reloading again
  and again.

## v2026.12.24.4

- The protection now sits at the very top of each game's page, so a style
  sheet the host turns away is caught too, and a game that starts its own
  code in its own way hands a failure to it. Installing as an app is
  optional too: a game never reloads for it.

## v2026.12.24.3

- Code a game loads only when it needs it (a later level, the 3D models)
  now gets a second chance too, and the notice for other devices, like the
  Report a bug form, never reloads a game that plays fine without it.

## v2026.12.24.2

- Bigger games now get there too when several of their files are turned
  away: the page keeps reloading for as long as each try gets further. The
  Report a bug form no longer reloads a game that plays fine without it.

## v2026.12.24

- Games no longer get stuck on their loading screen when the host refuses a
  file. GitHub Pages now and then turns a request away, mostly just after
  an update, and one missing file could leave a game loading for ever.
  Each game now asks again for anything that doesn't arrive, and if part of
  its code still won't come, it says so in plain words instead of sitting
  there. The play-test checks it, and publishing an update adds it to games
  made before.

## v2026.12.20

- Adding `--online` to a game you've already made now starts by sizing up
  the job and saying how big it is, and keeps the game playing exactly as
  it did: the same controls, speeds, jumps and moves.

## v2026.12.19.2

- New `--online`: a live vs mode. "Play online" makes a room with a
  five-letter code and a link to send a friend, and the two of you play
  against each other, each on your own computer or phone. Made for fast
  games for two, fighting games first: your presses count at once, and the
  game quietly catches up when your friend's arrive (rollback, as online
  fighting games do). A small server on your Cloudflare account passes the
  presses along, plays the match too and decides who won, so nobody wins by
  changing their copy. A dropped connection or a reload comes back by
  itself; away for 30 seconds, and the other player wins. It's tested with
  two players at once, with lag, and with players dropping out, and it runs
  free within Cloudflare's daily limits (about 200 to 300 fights a day).
  Turn-based games aren't covered yet.

## v2026.12.19

- Trailer pages on your plans page have a Share button: copy a link straight
  to the video, copy the page's link, open the phone's own share menu, or
  download the video.

## v2026.12.18.4

- Links to a game's trailer page on your plans page now show a proper
  preview when shared: its name, a line about it and its picture, and the
  video itself in apps that play them.

## v2026.12.18.3

- The setting that makes Cloudflare the usual way to publish is now
  `GAMEGEN_PUBLISH=cloudflare` (was `GAMEGEN_HOST`, released today), to match
  the `--publish` flag it stands in for, as `GAMEGEN_REPO` does for `--repo`.
  `github` is the default; any other value stops with a message instead of
  guessing.

## v2026.12.18.2

- Cloudflare publishing points people without an account to Cloudflare's
  free sign-up (README, `.env` template, and the message when the keys are
  missing), and asks first whether they have one when no keys are set.

## v2026.12.18

- **Publish on Cloudflare Pages** (#78): `/gamegen --publish cloudflare`
  (or `GAMEGEN_HOST=cloudflare` in `.env`) serves a web game from Cloudflare
  Pages, with its code, issues and "Report a bug" still on GitHub. A GitHub
  Action uploads the game folder on each push, with the same offline
  stamp as GitHub Pages. Your own subdomain works with DNS left where it
  is (GoDaddy can add the record), or on Cloudflare DNS
  (`GAMEGEN_DNS=cloudflare`). Needs a Cloudflare API token with one
  permission (Cloudflare Pages: Edit) and your account ID; the README says
  where each comes from. Tested live on a copy of Bloom Hop at a test
  address, then removed.
- It doesn't move a game between GitHub Pages and Cloudflare, and warns
  that Safari may not play sound or video that a game streams through an
  `<audio>` or `<video>` element on Cloudflare.

## v2026.12.15

From changing and republishing a real 2D clay platformer:

- Publishing checks that every game file is committed before pushing: new
  sprites copied in but never added passed every local check and only
  broke on the live site.
- The offline and update checks run on a copy prepared exactly the way the
  live site prepares the game (`stamp-copy.sh`), so going offline works
  everywhere it will for players, not only in places already visited.
- Things that happen a moment later (a card after the last pickup) run on
  the game's own clock, so pausing or leaving cancels them, and the
  play-test tries leaving at once.
- Clay games: a sprite set loaded in two goes keeps all its clips (one
  game's bear slid around in his standing pose), and the play-test checks
  a walk is really drawn.
- Platformers: feet and trees that look like they float are checked for;
  and what a fall costs is the design's choice (back to a checkpoint, or
  only a moment), with the play-test checking the game matches.
- The "Update ready" note keeps clear of the title's corner links, and
  Settings is checked at its fullest.
- Credit links are words in their line, not buttons, and a clay game's
  credits name gamegen and claygen (claygen credits claymation itself;
  3D games still carry its licence with the kit).
- The helper watchdog no longer calls a new helper stalled because of an
  old progress file.
- Trailers: recorded in their own browser, with keys held long enough for
  the game to see them, and moments chosen past any teaching hints.
- The art sheet lists any art or sound it leaves out.

## v2026.12.14.3

From a real 2D platformer made with gamegen:

- A guide for platformers (read at design, build and play-test): a bot that
  proves every level can be finished isn't a play-test. Play each level
  with real keys too, the way players jump: as the toe reaches the edge, a
  little early, with jump held. The guide covers corners that left
  characters stuck in mid-air, gaps the widest character couldn't clear,
  falls that sent players far back, creatures with no fair gap to slip
  past, a quick "is it too easy?" check, and jumps that fly past narrow
  steps.
- The play-test replays a bot's solutions through the game itself, one
  step at a time, puts several steps in one browser call so long checks
  don't time out, and checks offline play after the last change.
- On phones: turning the phone no longer zooms the whole game out; a tap
  meant for the game can't press a button on a card that just appeared
  under it; and creatures' sounds and screen shake come only when they're
  near.

## v2026.12.14.2

- A clay clip cut to fewer frames (to keep its strip narrow) gets a lower
  frame rate too, so it keeps its length: an 8-frame idle at 12 a second
  bobbed one and a half times a second, and looked like head-banging. The
  play-test now checks that idles breathe slowly.
- Every game's Credits screen says "Made with gamegen", linked to its
  GitHub page, so players can find what made it.
- A stop-motion game calls its look claymation-style, never "made of
  clay", and its credits name claygen and claymation, where the clay look
  began, each linked.

## v2026.12.14

From making a real 2D clay platformer with gamegen:

- Clay sprites are drawn to scale: each at its own height from claygen's
  new `heightPx`, with one size for the whole cast (the frame fits every
  pose, so it isn't the model's height). gamegen now needs claygen
  2026.12.13.16, whose sprites also come out lit like their preview sheets
  and in tighter frames.
- Walks and runs step by the distance moved, so feet don't slide, and never
  faster than about 24 frames a second, so they still look stop-motion; a
  short-legged character that has to move fast gets a run clip with a
  longer stride.
- Turning left flips a sprite about its feet, not the middle of its frame,
  so it turns on the spot. Strips stay under 4096 pixels wide, which some
  phones can't draw past.
- Sprites are rendered at about the size they're drawn on screen, counting
  the screen's own pixels.
- Clay ground pieces tile by their visible width and line up by their
  visible top edge, so no gaps show; heavy clay sprites load in stages,
  the title's first.
- The play-test guide's two-finger touch example lets go of the right
  finger.

## v2026.12.13.7

Fixes from a bug check of 2D stop-motion:

- Clay sprites in a platformer are made without their own shadow, and the
  game draws one on the ground, so a jumping character no longer carries
  its shadow into the air.
- The sprites command finds the game's models, and a 2D game no longer
  ships the 3D model files it doesn't use.
- A 2D clay game keeps its stop-motion guidance when it's continued or
  changed later, and reviewers get it too.

## v2026.12.13.6

- 2D stop-motion games (#63): ask for a 2D clay game ("a 2D claymation
  platformer", "clay sprites") and gamegen makes one, with the characters
  sculpted in clay as usual and rendered as clay sprites, on twos, with soft
  shadows under their feet. Clay is 3D unless the request says 2D. Needs
  claygen 2026.12.13.12 or newer.
- 3D stop-motion games copy models in a way that keeps bending limbs working,
  and keep a scene's lens on its characters with claygen's `lens.track`.

## v2026.12.13.5

- Stop-motion games draw their clay more efficiently: at most 1.5 pixels
  per screen pixel on every device (not only phones), no edge smoothing done
  twice under the lens, still screens drawn only when something changes, and
  a step down in resolution when frames are slow (#65).

## v2026.12.13.4

Fixes from a bug check of today's releases:

- A web game's deploy fails again if its service worker wasn't stamped,
  instead of publishing one that can never offer an update.
- A first visit right after a deploy can no longer keep an old file in the
  offline copy.
- Stop-motion games: after a clay scene on the title screen, the game's own
  shadows keep updating, and showing the scene again reuses it instead of
  using more memory each time (which could crash a phone's tab).

## v2026.12.13.3

- Stop-motion games can show a little clay scene where it suits the game, as
  a title screen that's a diorama of the game's world, a story card between
  chapters, or an ending tableau, built from the game's own models. It's a
  choice made per game, never the default (#64). Needs claygen 2026.12.13.5
  or newer.

## v2026.12.13.2

- Web games download each file once. On a first visit the offline copy
  reuses what the game already loaded, instead of downloading everything
  again at the same time; an update downloads only the files that changed,
  instead of the whole game (#62).
- Updates wait for the player: "Update ready: Restart" shows on the title,
  menus and pause, never during play, and Restart saves first. Settings has
  an App section: Install app (or, on iPhone and iPad, how to add it to the
  Home Screen), Check for updates, and the version (#58).
- An existing game gets both the next time it's updated and published.
  Both come from Down With the Dead, where they were first made.

## v2026.12.13

- The credit ("A game by …") goes on the game's Credits screen only. It no
  longer turns up on the title screen, the ending screen or the preview
  pictures unless you ask for it there, and the polish review looks for one
  that slipped in (#61).
- "Report a bug" stays in games published to a private repo. Only people with
  access to the repo can file a report, so gamegen warns you about that when
  it publishes, instead of taking the button out (#60).

## v2026.12.12.6

- In stop-motion games the scenery doesn't shimmer at all now, only the
  characters do: even a little made a big tree's outline crawl against a
  dark wall. Needs claygen 2026.12.12.5 or newer.

## v2026.12.12.5

- Stop-motion games need claygen 2026.12.12.4 or newer, which keeps
  clay models right when they're set up twice, and keeps remade models in
  their own folder.

## v2026.12.12.4

- In stop-motion games the scenery stays still while the characters
  shimmer, the way a real set does, so trees and doors no longer pulse
  (with claygen 2026.12.12.3 or newer).

## v2026.12.12.3

- Trailers: a clip can have its own `game_area` (or none), so one trailer
  can crop each of a game's screens differently, and the manifest's `crf`
  makes a busy trailer a third to a half smaller when it's too big to share.
- Trailers: lessons from making 16 of them: routes timed by the wall clock,
  a dry run before a long recording, and checking what "music off" also
  silences.
- Controllers: the press that shows the browser a controller only wakes it,
  Xbox controllers are told apart from PlayStation ones (both call
  themselves "Wireless Controller"), and play-tests can push the right
  stick (`__pad.rightStick`). Lessons from adding controllers to 14 games.

## v2026.12.12.2

- Stop-motion characters hold their last pose at the end of a one-off move
  (a fall, a bow) instead of jumping back to the start, with claygen
  2026.12.12.2 or newer.

## v2026.12.12

- **Stop-motion games.** `--stop-motion` (or asking for claymation,
  stop-motion or clay figures) makes a game whose characters and props look
  sculpted from clay and move like puppets filmed a frame at a time, on a
  little tabletop set. The clay models come from claygen, the newest
  companion plugin, which installs with gamegen: it sculpts them in code, so
  they need no key and cost nothing (only the pictures they're sculpted
  from, a few cents each). Stop-motion games are 3D for now.

## v2026.12.4.8

- **Trailers of tall or busy games look better.** A phone-shaped game in a
  wide trailer fills the height, with a soft blurred copy of itself filling
  the sides; a game whose screen is mostly shop and counters can be cropped
  to where the action is.
- Trailers run as long as the game has things to show (a fast arcade game
  says it all in about 30 seconds), and their cards are checked to read
  well in the game's own font.

## v2026.12.4.7

- The trailers page re-sorts when your site's own scripts change the order
  (a star that keeps a game at the top, say).

## v2026.12.4.6

- **The trailers page fits your site.** It copies your gallery's own
  heading, button style and scripts (such as a search), lines its logo and
  first trailer up with your gallery's, and can share your gallery's
  order, such as a daily shuffle. Its buttons say "Play the game", so they
  aren't mistaken for the trailer.

## v2026.12.4.5

- **Trailers have all the game's sound now,** including sounds a game makes
  in code (like House Cricket's chirps): the recording captures everything
  the game plays, at the levels it plays them, in step with the picture.
- **Trailers that sell the game:** they open on play, not a menu; show what
  playing is like rather than explaining how it works; keep words on screen
  short, with no full stops; and lead with the character or moment that
  shows best.
- **The trailers page** carries your site's own name and logo, as your
  gallery shows them.
- Trailers never clip: the sound peaks at -1 dB, and is encoded at a higher
  quality.

## v2026.12.4.4

- **Trailers, from making the first real one:**
  - every moment stays on screen long enough to take in, and words long
    enough to read;
  - the trailer ends on the game's share picture, with no "play free" line
    (ask for words there if you want them);
  - its still, on its page, the trailers page and the README, is the
    game's share picture;
  - the trailers page's play button is centred.

## v2026.12.4.3

- **A page for each trailer, and a page of all of them.** A trailer now
  gets its own page, with the video, Play now and a link to the
  walkthrough, linked from the game's card on your plans page. It also
  joins a trailers page on the same site: a still for each game that plays
  its trailer right there, with Play now. Nothing links to the trailers
  page until you choose to. The README shows the trailer's still, linked
  to its page.
- **Play now arrives when a game is published,** on its trailer's page as
  well as its walkthrough.

## v2026.12.4.2

- **Trailers and videos of your game.** `--trailer` makes a trailer: about
  30 to 60 seconds of real play with the game's own sound and music, ending
  on its name and where to play it, without giving away its surprises.
  `--video "<description>"` makes any other short video you describe (the
  opening minute, a boss fight, an upright clip for TikTok). Both are an
  mp4 in the game's `media/` folder, in the format Steam takes for a store
  page's trailer. They need ffmpeg, a free video tool; gamegen says how to
  get it, and never stops a run over it.

## v2026.12.4

- **Better walkthroughs, from eight more real ones.** `--walkthrough` now:
  - lets the game wait while each picture is taken, so pictures never
    change the run and no moment slips by;
  - checks before a long run that the player will have what later parts
    need, and plans long runs in stages, keeping saves and the page as it
    goes, so an interruption loses nothing;
  - catches text that changes without a button press, lets fade-ins
    finish, and shows the extras and secrets a straight run would skip;
  - sizes the page to the game, so a long game gets more pictures.
- **Easier to read.** The game's own font is used for headings, the menu
  and buttons; paragraphs use the game's text font, or a plain one, since
  pixel and display fonts are hard to read at length.
- **Updating a walkthrough after a change** redoes only the chapters the
  change affects, picking the run up from its own save where it can.

## v2026.12.3

- **A Play now button on every walkthrough.** The walkthrough page now has
  a Play now button just under the title screen, where it's in view on a
  phone straight away, and another at the end. Publishing a game adds it to
  a walkthrough made before the game was online, or moves it when the
  game's address changes.
- **A clearer start to the walkthrough.** The title screen at the top is
  now a framed picture beside the intro, instead of a full-width banner
  that looked like the game itself.

## v2026.11.30

- **Better walkthroughs, from making eleven real ones.** `--walkthrough` now:
  - plays the whole game from New Game, never jumping ahead, because a
    whole run finds bugs that shortcuts hide;
  - catches every line of dialogue, choice, pop-up and ending card at the
    right moment, and waits for scores to finish counting;
  - shows one mistake on purpose, so you see how the game handles getting
    stuck, and shows ideas the run wouldn't otherwise use;
  - tells lost fights honestly and retries them as a player would;
  - keeps long runs safe: they pause and wait when stuck instead of
    ending, and get checked on;
  - checks every fact on the page against the pictures and the game;
  - files a bug that stops the run, fixes it if the fix is sure, and goes
    on.

## v2026.11.28

- **`--walkthrough`: a page that walks through your whole game.** gamegen
  plays the finished game through once more and writes it up as it goes:
  lots of screenshots, what's happening and what you do next, and the
  story, with what the characters say. Everything in it comes from really
  playing the game, never from the plan, so you can review the whole game,
  and how a full run plays out, without playing it all. It goes on your
  plans page, linked from the game's card, or on claude.ai. (#57)
- **`--report` files an issue in your game's own repo,** ready for
  `--fix`, and replaces `--report-issue`. To report a problem with gamegen
  itself, name its repo first: `--report zeveck/gamegen <what happened>`.
  It asks before filing anywhere public. (#55)
- **Publishing deploys on the first try.** The website workflow now uploads
  and deploys in two steps, as GitHub's own does, so deploys stop failing
  now and then with "No artifacts named github-pages". Updating a published
  game brings in the new workflow. (#53)
- **The art sheet fits a phone:** no sideways scrolling, and the section
  menu no longer hides the heading you jump to. (#56)
- **Fixes:**
  - An art sheet, shared design or walkthrough goes on your plans page only
    after you've said yes to it, and gamegen now says who can see each page.
  - A game put on GitHub early with `--repo` no longer gets failed-deploy
    emails before it's published.
  - In games with `--controls`, a player's changed keys and buttons are kept
    when the game uses one button for two things (such as A for Jump and
    Talk); before, they were lost on every reload.
  - `--art-sheet` or `--walkthrough` with `--change` makes the page if the
    game doesn't have one yet.

## v2026.11.23

- **Guides for some kinds of game.** A design now says what kinds of game
  it is (a platformer, a puzzle game, an adventure, an RPG, or a mix), and
  gamegen reads any guide it has for those kinds while designing, building
  and testing, and on later changes. Guides hold only lessons learned from
  real games, so there are few of them, and they grow as games teach
  something new. (#54)
- **The first one, for adventure games and RPGs:** puzzles and quests that
  a player can break by doing things in the wrong order, with no sign
  anything is wrong. Each design now says how every puzzle can be broken
  and what the player gets then (a reset they can see, an undo, or the
  game saying so), and the play-test tries those wrong orders on purpose.

## v2026.11.22

- **Changes get the checks that can catch what they'd break,** not the
  heaviest ones by default. Before checking a change, gamegen says what it
  could break and runs the checks that reach that code: adding save slots
  or a settings screen to a big game replays a few levels, not the whole
  game again. Changes that can alter how the game plays still replay every
  level. Before a check that will take a long time, gamegen says how long
  and why first. (#52)

## v2026.11.21

- **`--saves`: save slots.** Several saved games side by side, with a Load
  screen, so people sharing a computer each keep their own game, and anyone
  can start over or try another ending without losing one. Three slots by
  default, any number from 2 to 20 (`--saves 5`), or `--saves many` for as
  many as players like. On a finished game, `/gamegen --saves` adds them,
  and anyone's saved game moves into the first slot, so nobody loses their
  progress. Without it, a game keeps one save, as before.
- **`/gamegen help advanced` lists every option,** the everyday ones
  included, so one command shows them all. `/gamegen help` stays short.

## v2026.11.20.2

- **`--repo` for a game you're only planning:** `/gamegen --repo private
  <your idea> --plan-only` makes the game's repo at the end of the design,
  and `--repo you/<name>` names it (an existing repo only if it's empty).
  Repos `--publish` makes follow `GAMEGEN_REPO` too.
- **Every plan card links its plan in the game's own repo,** public or
  private (a private one opens for people with access), so planned and
  published games link the same way. Publishing keeps a `--repo` game's
  plan in its repo.
- **The art sheet shows its key art whole,** never cropped.

## v2026.11.20

- **`--repo`: put a game on GitHub before it's finished,** so its plan and
  work are safe and reachable from another computer. `public` or `private`
  (or `GAMEGEN_REPO` in your `.env`; otherwise gamegen asks). No website
  yet: `--publish` does that later, in the same repo. Running it again sends
  up later work. A game inside a bigger repo becomes its own repo first,
  never pushing the bigger one.
- **Every repo gamegen makes keeps line endings the same on every
  computer** (a `.gitattributes`), so a Windows clone doesn't break the
  game's tools. Your `.env` is never included.
- **With a plans page, the design page and art sheet live there too,**
  instead of on claude.ai, and point at the game's own pictures and sound
  rather than copying them (House Cricket's art sheet: 1 MB instead of 63).
  A private, unpublished game gets small picture copies and links to its
  sounds that open for people with access. `--share-design doc` is still a
  Claude Doc, for comments.
- Plan cards link the plan, the design page, the art sheet and the game,
  whichever it has.

## v2026.11.19.6

- **`/gamegen --plans`** puts a game you've already made (or planned) on your
  plans page, and does nothing else. Publishing it again does too. It only
  ever posts the plan the game already has; it never writes a new one.
- A game whose public repo already shows its plan (published with
  `--making-of`) gets a card that links there, with nothing copied.
- The plans page links to your gallery; the gallery still doesn't link to it.

## v2026.11.19.5

- **The plans page goes where you say,** apart from your gallery:
  `GAMEGEN_PLANS=example.com/plans` puts it at that address on your
  gallery's site, kept in the gallery repo. The gallery page stays as it
  was and doesn't link to it. (v2026.11.19.4 used `GAMEGEN_PLANS=on` and
  linked the two; set the address instead.)

## v2026.11.19.4

- **A page of all your game plans.** With `GAMEGEN_PLANS=on` in your `.env`
  (and a gallery), every game you plan gets a card on a plans page next to
  your gallery: a picture, where it stands (planned, built, published), and
  its plan to read. Prices and anything private stay out, and gamegen asks
  before putting a game's plan up. `--plans none` leaves one game off.
- **Build someone's plan:** `/gamegen --continue <a plan's address>` fetches
  it into a new folder and builds it, with your own budget and credit.

## v2026.11.19.3

- **Art that fits together:** parts of a picture are in proportion (a lid
  fits its cup), and an object that appears in several pictures, or in a
  story picture and then in play, is the same object every time.

## v2026.11.19.2

- **"Report a bug" matches your game better:** the form's title says
  "Report a bug", and every part of it, buttons included, uses the game's
  font (gh-feedback 2026.11.19).

## v2026.11.19

- **`--fix`: fix your game's GitHub issues,** such as players' reports from
  "Report a bug": `/gamegen --fix #12 #15`, or `--fix all`. gamegen sorts
  them first and shows you a short plan: a small bug gets a plain fix that a
  second helper checks, a design or art change goes the whole way. Issues
  filed by someone else still wait for your OK.
- **Changes are checked the way that fits them.** A new sound or picture no
  longer means replaying every level; a rules change still does, once, at
  the end. Saves from before a change must still load.
- **`--controls`: players can change the controls,** on a Controls screen.
  Every prompt follows their choice, and pausing and the menu keys always
  stay put. Your game's own controls don't change.
- **`--help` is shorter:** the common options first, and
  `/gamegen --help --advanced` for the rest.
- **`--report-issue`: tell gamegen's makers about a problem with gamegen
  itself.** It writes it up with the version and settings (never your keys),
  checks it isn't already reported, and shows it to you before filing.
- **No more getting stuck.** gamegen plays every game wrong on purpose where
  it matters (the first level, and anything that can't be undone) and makes
  sure the game can always go on. Reviewers look for the ways your kind of
  game gets stuck.
- **Buttons that work, art on time, steady animation.** On-screen buttons are
  clicked the way a person clicks them; each area's art loads before you get
  there; arrows and symbols show in the game's font; animation frames keep
  the same brightness, so characters don't flicker.
- **Reviews judge what matters the same way every time:** how many players
  meet a problem, how bad it is, and how big the fix is. A visual problem
  most players see counts; a slow phone on a slow connection doesn't.
  `--bugcheck` remembers what an earlier check found.
- **Publishing on your own domain:** the gallery waits until HTTPS works, so
  it never shows a broken picture or a certificate warning; the next
  `--publish` adds the game.
- **No server left running at the end.** Say "start it" for a link to play,
  or serve the game yourself with the two commands gamegen gives you.
- **Steadier long runs:** play-tests close every browser they open and only
  run as many as the machine can hold, and gamegen notices a helper that has
  gone quiet and gets it moving again.
- Under the hood, code gamegen used to retype into every game (the "Report a
  bug" plumbing, the notice for the device a game isn't made for, offline
  play, the publishing workflow) now comes from tested templates. Games
  you've already made are unchanged.

## v2026.11.14.9

- **`--art-sheet`: a page showing all your game's art.** As soon as the art
  is ready, gamegen makes a page on claude.ai with everything made for the
  game: the cast, places, animations, 3D models, colours, music and sounds,
  in the game's own style. It's private to you until you share it. Run
  `/gamegen --art-sheet` on its own for a game you've already made; later
  changes update the same page.

## v2026.11.14.8

- **`--bugcheck`: check a finished game for bugs.** Fresh reviewers play it
  and read its code, and you get a short list of what's worth fixing, most
  important first, with how often players would meet each one and how big
  the fix is. Nothing changes until you pick what to fix; for a published
  game they can become GitHub issues instead.
- Every review, in ordinary builds too, now reports what's real (problems
  players would meet, or safety ones) rather than every edge case.

## v2026.11.14.7

- A `.env` file saved on Windows now works for publishing settings and DNS.
- Packaging works when the project's folder has an apostrophe in its name
  (it used to drop the Windows icon).
- The desktop app runs one copy at a time: starting it again brings the open
  one forward, so two copies never share a save.

## v2026.11.14.6

- "Report a bug" works better with the latest gh-feedback: the game simply
  ignores its own controls while the form is open, and a controller player
  can close it with the back button (○ or B).
- The shortcut is Ctrl+Shift+F (non-Latin keyboards too), even when F is one of
  the game's keys. Only a game that already uses Ctrl and Shift together
  picks another letter.
- Screenshots of 3D games come out right, and the play-test keeps its test
  settings across reloads.
- `--feedback off` also removes the issue form, and testers of a `hidden`
  game get the `?feedback` link and the shortcut in the publish report.

## v2026.11.14.5

- Bug reports from players are treated as reports, not orders. When
  `--change #12` fixes an issue someone else filed, gamegen reads it only to
  understand what's wrong, tells you what it plans to change, and asks
  first, even with `--no-confirm`. Your own issues are your requests, as
  usual. And no issue, even yours, can make it run commands or touch your
  keys, settings, publishing or other repos.
- A game in a private repo no longer shows a "Report a bug" button players
  can't use: publishing leaves it out, and says so.
- Publishing sets up bug reports in the right order: the label and the
  issues setting are made once the repo exists, not before.
- Publishing won't replace a website you already have. If a repo has a site
  gamegen didn't set up, it says what's there and asks before putting the
  game in its place, even with `--no-confirm`.
- Fewer stalls: waiting for a new address to reach GitHub, and long
  play-test runs, no longer get cut off part way.
- 3D games get the 3D guide in their final polish check, and the pretend
  controller works in 3D play-tests.
- Small fixes to the help, the packaging test and the README (the GitHub
  preview picture is now listed in what you get).

## v2026.11.14.4

- Games are honest on the device they weren't made for. A game for computers
  opened on a phone (with touch alone) now says so kindly, says what can and
  can't be done by tapping, and offers to send you the link for later; a
  keyboard or controller makes it go away. Touchscreen laptops and the desktop
  apps never show it. The README says which devices a game is for (#25).

## v2026.11.14.3

- No more flashes between screens. When one screen closes and the next opens
  a moment later (between story pictures, or two lines of a conversation),
  the game could show what's underneath for a frame or two: too quick for a
  screenshot, but players see it, often right at the start. Games now hand
  screens over cleanly, and the play-test checks the opening and every story
  scene frame by frame (#23).

## v2026.11.14.2

- Play-tests serve the game with caching off, so a long test session never
  keeps testing old code after a fix (#15).
- Long play-test runs (replaying every level, playing the whole game) now
  report progress as they go, stop themselves when stuck, and get checked
  while they run, instead of looking healthy while looping. 3D games can skip
  drawing during those runs, which makes them many times faster (#15).

## v2026.11.14

- **A preview picture for your game's GitHub repo.** Links to the repo used
  to show GitHub's plain card of its name and description (and link previews
  kept showing old wording long after it changed). gamegen now makes a
  1280x640 picture from the game's own art, and when publishing asks you to
  upload it in the repo's settings (GitHub only lets you do that yourself),
  reminding you until it's there (#26).

## v2026.11.13.7

- Publishing a game with its making-of notes now includes the tools that
  replay its recorded level solutions, with a "Replaying the tests" section
  in its README, so the game can still be checked level by level from its
  repo (#24).

## v2026.11.13.6

- Adding "Report a bug" to a game never changes its existing controls: the
  shortcut fits around the game, never the other way round.

## v2026.11.13.5

- The "Report a bug" form fits on phones: held upright it was half off the
  screen, and held sideways it was taller than the screen (a fix in
  gh-feedback).

## v2026.11.13.4

- **Ctrl+Shift+F reports a bug from anywhere** in a game with `--feedback`,
  even when it's stuck and its menus can't be reached: on the web and in the
  desktop apps, and with `hidden` too, for testers. It never uses one of the
  game's own keys, so normal play can't open it.

## v2026.11.13.3

- The "Report a bug" form no longer jumps back to its title box when a
  player tabs or clicks to another field straight after opening it, or
  closes it at once (a fix in gh-feedback).

## v2026.11.13.2

- **`--gamepad`: play with a controller.** Plug a PS5 controller into your
  computer (USB or Bluetooth), press any button, and play the whole game
  with it, menus and all. Xbox, Switch Pro and most other controllers work
  too, and the game shows the buttons of the one you're holding (✕ ○ □ △
  for PlayStation). The play-test plays it with a pretend controller.
- **`--feedback`: a "Report a bug" button.** In the pause menu and settings,
  it lets players report a problem as a GitHub issue in the game's repo,
  filled in with where they were in the game and any errors, and with a
  screenshot of the moment ready to paste. `--feedback hidden` shows it only
  to people who open the game with `?feedback` on its address, such as
  testers. Publishing sets up the repo for it, and `--change #12` fixes what
  comes in. Players need a GitHub account.

## v2026.11.13

- Publishing to a new address on your own domain gets HTTPS on its own.
  GitHub sometimes never asks for the certificate when the address is set
  before its DNS has spread, so publishing now waits a few minutes for DNS
  first, and if no certificate has started a couple of minutes later, it
  re-saves the address to nudge GitHub (the same as saving it again in
  Settings > Pages). If it still times out, it says how to nudge it by
  hand (#22).

## v2026.11.11.2

- **Fix GitHub issues with `--change #12`** (or several, or an issue's
  address), with your own notes alongside if you like. gamegen reads each
  issue and its screenshots, checks it's really something to change, and
  fixes it; the issues close by themselves when you next publish. It never
  comments on, labels or closes issues itself.
- Behind the scenes, the skill's main file is about 15% shorter: the detail
  for continuing, changing and setup now lives in its own reference files,
  read only when needed.

## v2026.11.11

- **`--share-design [page|doc|both]`** shares the reviewed design on
  claude.ai, so others can weigh in before the real work starts: a web page
  (the default), a Claude Doc people can comment on, or both to compare.
  It shows how big the game is and what's hardest, without prices. With
  `--plan-only` it's ready as soon as the design is done. When you
  continue, gamegen reads the comments, uses what fits (and says which),
  and keeps the shared design current.
- **`--mockups <dollars>`** (default $5) makes a few mock pictures of the
  main characters and places for the shared design, so reviewers can react
  to the look too. They come out of the game's budget, and the best often
  becomes the start of its art.
- **Estimates are forecasts, not promises.** The design now has an "effort
  and cost estimate" (how big the game is and its hardest parts, and roughly
  what it'll cost), and the reviews, play-test and polish pass make new art
  or sound whenever it clearly helps, even past the estimate. Only
  `--budget` limits spending.

## v2026.11.6.3

Fixes from a bug sweep:

- Packaging works for game names with characters Windows doesn't allow in
  file names, such as "Hades Rises: Part 2" (the app is named "Hades Rises
  Part 2"), and checks for the `zip` command before building (#16).
- `--finish` copies everything that's part of the game, including work you
  never committed and ignored files such as big audio (never secrets,
  dependencies or build output), and creates nothing until you approve its
  plan (#17).
- `--no-confirm` now means "don't stop for approvals I'd give anyway": the
  publish "Go ahead?" and the plan for `--finish` and `--remake`. Unclear
  questions get the cautious choice, said in the first update, and safety
  stops still stop (#18).
- Publishing from a branch (such as after `--finish --in-place`) offers to
  move `main` up to it first, and only ever as a plain fast-forward (#19).
- A game started in its own layout is offered a move into `game/` in the
  plan; without it, publishing and packaging say what's needed and stop
  (#20).
- `--package` runs without stopping for permission to run its build, and
  the help's examples can be pasted as they are (#21).

## v2026.11.6.2

- **Finish or remake a game you started**, by hand or with other tools,
  without losing what you put in. `--finish <folder or repo>` makes it whole
  in a copy that becomes its own repo; `--finish … --in-place` works in your
  original project on a new branch; `--remake <folder or repo>` makes it
  again as a new game in a new repo, keeping your art, levels and ideas.
  Your original is never changed. `--leeway little|some|lots` says how
  freely gamegen may change it, and your own words ("keep my art exactly",
  "the frog swarm is on purpose") beat that. gamegen plays the game, looks
  through everything, and shows you its plan before it starts.

## v2026.11.6

- **`--package`** turns a finished game into apps that run without a
  browser: `--package windows` (a folder with an `.exe`, and a zip),
  `--package linux` (it runs on Steam Deck too), or `--package steam` (the
  default), which also makes the store images, the store text, the files
  for uploading builds, and a checklist of what's left to do in
  Steamworks. The game gets a Quit button, full screen and controller
  support; everything else plays as on the web.
- **A guide to putting your game on Steam**, at
  https://gamegen.synapticnoise.com/steam-guide/ (and in `docs/` here):
  Steamworks, the store page, uploading, Valve's reviews and releasing.

## v2026.11.5.2

- **`--no-confirm`**: with `--publish`, publish without stopping to ask "Go
  ahead?" first, such as `/gamegen --change … --publish --no-confirm`.
  gamegen still says what it's doing and reports what it did, and still
  stops if anything looks wrong (something like a key about to go online, a
  private repo that would need to be made public, a repo that isn't this
  game's).
- The hint shown after typing `/gamegen` is short enough to read: your game
  idea, the common options, and `help` for the rest.

## v2026.11.5

- Adding DNS records at GoDaddy uses a **personal access token**
  (`GODADDY_API_TOKEN`), the kind GoDaddy now issues, with just two
  permissions: `domains.domain:read` and `domains.dns:update`. GoDaddy's
  older key and secret still work.

## v2026.11.4.3

- **Publishing can add each game's DNS record for you** on your own domain,
  so a new game goes live at its address in one go. Turn it on with
  `GAMEGEN_DNS=godaddy` and a GoDaddy API key and secret in `.env`
  (`GODADDY_API_KEY`, `GODADDY_API_SECRET`). It only ever adds the one
  record a game needs (never changing or removing another), and says so
  before publishing. GoDaddy is the first supported; others can follow.
- `publish.sh dns-provider` checks your key and account without changing
  anything.

## v2026.11.4.2

- Published games link back from their title screen: a small link to your
  gallery in the lower-left corner (such as `synapticnoise.com`), and with
  `--making-of`, a small GitHub link in the lower-right to the game's repo.
  They stay out of the way on desktop and phones, show only on the title
  screen, and tapping one never starts the game.

## v2026.11.4

- Publishing from a private repo you already have keeps it private. gamegen
  no longer claims GitHub Pages needs a public repo (paid GitHub plans
  publish from private ones). If GitHub does refuse, it tells you GitHub's
  reason and asks what you'd like, instead of deciding for you.

## v2026.11.3.4

- The depth questions are asked neutrally ("does it feel thin anywhere?"
  rather than "where does it feel thin?"), so reviewers don't go looking for
  thinness that isn't there, and small games don't get padded (#14).

## v2026.11.3.3

- The depth question is asked at design time too: the player reviewer checks
  whether the game is planned with as much to see, do and read as your
  request calls for, while a thin plan is still cheap to change (#13).

## v2026.11.3.2

- 3D games with animals or monsters that need to really move (swimming,
  flying, hopping, walking) follow meshgen's new guide to animating them,
  instead of simple bobbing and swaying (#11). This needs meshgen 2026.11.2
  or newer; gamegen tells you if yours is older.

## v2026.11.3

- **The whole game gets played in one go.** Besides proving each level can be
  finished, the play-test plays from New Game to the win screen in one run,
  where problems that carry over between parts show up (#12).
- **The final playtester checks depth:** is there as much to see, do and read
  as this kind of game and your request call for, and where does it feel
  thin?
- **Big games are written by a team.** A game with a lot of content
  (chapters, worlds, level sets) gets a shared bible first, then each part
  goes to its own helper, who builds it and plays it through.

## v2026.11.2.2

- gamegen's plugin is now called **gamegen** instead of `gg`, so it reads the
  same everywhere: `/gamegen` (or `/gamegen:gamegen`), `/plugin`, and the
  install command, `/plugin install gamegen --marketplace zeveck/gamegen`.
- **Had it installed as `gg`?** After updating the gamegen marketplace, run
  that install command once to switch over. Your settings and the art, sound
  and 3D plugins carry across. (Until you do, gamegen won't load.)

## v2026.11.2

Art that makes the game feel finished (#10):

- gamegen makes every piece of art that clearly improves the game, and treats
  the budget as a limit to stay within, not a target to stay well under.
- Once the first art shows what things really cost, it looks at the art plan
  again and adds what would make the game look more finished.
- The design review asks whether the game looks as finished as the request
  deserves: are the big moments shown, do the characters who speak have
  faces, and do the characters who move have animations?

## v2026.11.1.6

A leaner skill, aimed squarely at a fun, finished game (#9):

- Game sizes are described by what they're like to play (a few minutes, half
  an hour, an hour or more), not by counts of art and songs.
- The polish checklist is written once, for the polish reviewer. The final
  playtester sticks to what only a player can judge: fun, clarity, difficulty
  and sound.
- Art or sound that won't come out right gets a different approach (simpler,
  another tool, or drawn in code) before it's ever dropped.
- The rule about crediting you moved from the top of the skill to where
  credits are written; it works the same.

## v2026.11.1.5

- The playtester and polish reviewer now know where gamegen's folder is, so
  they can run the text scanner and the first-load filmstrip instead of
  getting "No such file" (#8).

## v2026.11.1.4

Games come out the size you described, and nothing gets cut to finish
sooner (#7):

- gamegen's top rule is now: "Racing to say 'done' but producing slop is a
  fail. It's fine to take longer to get it right. Be careful."
- Without `--scope`, the size comes from your request instead of always
  medium, and the first update says which size and why, so you can change it.
- Lines that let a run cut corners are gone: no dropping a feature after a
  few failed fixes, no cutting to save time, and a second final review
  whenever the first finds something that must be fixed.
- The "looking finished" guidance is down to a few lines of principle, so it
  fits every game; the polish pass, text scanner and first-load filmstrip
  still check for those problems.

## v2026.11.1.3

Fixes from a bug review (#6):

- On a Mac, publishing no longer reports a taken repository name as free (the
  check used bash 4 syntax that macOS's bash 3.2 can't run).
- The text scanner no longer crashes on text inside an SVG.
- 3D play-tests really control time: the `step` hook now pauses the game's own
  loop, so recorded solutions replay the same way every time.
- Publishing uses one remote name (`github`) throughout, so a game whose
  `origin` points elsewhere isn't published twice.
- A 3D game's README credits meshgen in "How it was made".

## v2026.11.1.2

- gamegen shows as **gamegen** in `/plugin` (it still installs as `gg`, and
  `/gamegen` works as before) (#4).
- **Staying up to date** (#5): each run checks whether gamegen or any plugin
  it uses is out of date, and says which command updates it. It never stops
  a run for it, and stays quiet when offline. The README says how to turn on
  auto-update, and how to uninstall everything in one go.
- Behind the scenes, a daily check makes sure the latest versions of the art,
  sound and 3D plugins still do everything gamegen relies on.

## v2026.11.1

- **3D games, when you ask for one** (#3): `--3d`, or "3D" in your idea.
  Characters start as a picture, then meshgen (a new companion plugin, using
  Meshy) turns them into animated 3D models; props and weapons too. Web games
  are built with three.js, bundled with the game; Godot games get the models
  ready to use. Every other game stays 2D, and 2D games work exactly as
  before.
- If your idea sounds like 3D but doesn't say so (first-person, Unreal,
  low-poly), gamegen asks you straight away, before starting, rather than
  building the wrong kind of game.
- 3D games need a Meshy key (`MESHY_API_KEY`); the setup check tests it for
  free, only for 3D games.

## v2026.10.31.7

Games look finished, not just working (#1):

- **A polish pass** before wrap-up: a fresh reviewer who didn't build the
  game goes over every screen at every size with a checklist of what players
  notice first: code showing as text, lone last words, cut-off text, pop-ups
  covering the action, names written differently, icons, the first load.
- **The play-test reads the words on screen**, at every screenshot, with a
  new text scanner, and opens everything every button opens (credits,
  settings, help), not just the main screens.
- **It films the first load** on a slow connection, so a title that
  flickers, changes font or jumps as it loads gets caught.
- **Publishing looks at the live game**: screenshots at a desktop and a phone
  size, the console, and a popup or two, not just the address answering.
- Web games build in balanced line breaks, a title that waits for its fonts
  and art and then fades in once, one set of matching SVG icons, a single
  queue for pop-up messages, and names that shrink to fit before they're
  cut off.
- A check is never told to skip something: fix the cause instead.
- Every game's definition of done now says every screen looks finished at
  every size.

## v2026.10.31.6

- Games credit the right person. The name comes from `GAMEGEN_CREDIT` in
  your `.env`, or else your GitHub or git name, and with no name at all the
  credit is left out. gamegen never fills in a made-up one like "the player"
  (#2).
- Publishing tells you whose name the game credits before it goes online,
  so you can change it. The wrap-up report says which name was used.

## v2026.10.31.5

- When the repo name only redirects to one you renamed, publishing says
  that using it ends the redirect, so old links reach the new game.

## v2026.10.31.4

- Publishing sees a repo name you've renamed away from as free (GitHub only
  redirects it), instead of as taken by the renamed repo.

## v2026.10.31.3

- Publishing tells you what it's about to do in a few plain sentences before
  asking: the address, the repo and what goes in it, the gallery spot, and
  anything that comes later (DNS, HTTPS). An update says what's changed since
  the game was last published.
- A blank line above the game's name, so it stands apart from the chat.

## v2026.10.31.2

Versions are now the release date, with `.2`, `.3` for later releases the
same day. v2026.11.1 to v2026.11.6 were all released on October 31, under an
older rule that used the next day's date for each same-day release.

- Publishing's question is one short sentence: where the game goes, with a
  few words in brackets only when something's unusual (a taken repo name,
  DNS not ready yet).

## v2026.11.6

- The game's name above the prompt leaves out the "status" label older games
  have in their `design/STATUS.md` heading (`# BarbarAIn — status` shows as
  BarbarAIn).

## v2026.11.5

- While you work on a game, its name shows above the prompt, so you always
  know which game you're on. It's the game in the folder you're in, or the
  one you changed most recently in the folders below it. Click `[-]` beside
  it to fold it away.
- `design/STATUS.md` starts with the game's name as a heading.

## v2026.11.4

- Whenever gamegen needs to ask you something, not just when publishing, it
  asks in plain words and waits for your reply, never with a multiple-choice
  prompt.

## v2026.11.3

- Publishing asks its questions in plain words and waits for your reply,
  instead of with a multiple-choice prompt, so you can answer with a
  correction in your own words.

## v2026.11.2

- A new game goes at the top of your gallery, newest first, or just before
  the game it's a sequel to (Pomegranate Panic 3 before Pomegranate Panic 2).
  Publishing says where when it asks, and you can name another place. It no
  longer works out an order from the page, and never moves the games already
  there.

## v2026.11.1

- `--site` is now `--gallery` (and `GAMEGEN_SITE` is `GAMEGEN_GALLERY`): a
  GitHub repository showing all your games together. If it doesn't exist
  yet, publishing offers to start it; each game is added the way the gallery
  already shows the others. It's only used when you set it: publishing no
  longer searches your repositories for a site.
- Every publish ends with the game's link, title, description and picture,
  for adding it to any other site by hand.

## v2026.10.31

- **Publish a game:** `/gamegen --publish` puts a finished web game online with
  GitHub Pages, free. It makes a public repository and publishes at
  `<you>.github.io/<game>`, or at your own domain (`--publish example.com`
  gives `<game>.example.com`, with a check of the DNS record and HTTPS
  switched on). If the site at that domain is yours on GitHub Pages, the game
  is added to its list of games (`--site` picks another site, `--site none`
  skips it). It shows where everything will go and asks first; "no" changes
  nothing. It never reuses an existing repository without asking. Publishing
  again updates the live game.
- **`--making-of`:** the README shows how the game was made: every request,
  exactly as typed (changes and notes included now, not just the first), and
  what gamegen and each plugin did. Publishing then includes the design notes.
  Without it, the README is all about the game.
- `GAMEGEN_DOMAIN`, `GAMEGEN_SITE` and `GAMEGEN_MAKING_OF` in your `.env` set
  your defaults; the `.env` gamegen makes lists them.
- A `.env` is made for any missing keys, and kept out of git.
- ElevenLabs is credited only when your plan is the free one, going by the
  setup check, or by the first sound when the key can't read the plan.
- The dev container comes from
  [devcontainer-plus](https://github.com/zeveck/devcontainer-plus).

## v2026.10.21

- First version. `/gamegen <your game idea>` checks your API keys work, designs
  a game, reviews the design with player, builder and art-and-sound-director
  agents, makes the art, animation, music and sound with imagegen2, nanogen,
  anim8gen and audiogen, builds it (a web game for desktop and phones by
  default), play-tests it, makes a link-preview image, and finishes with a link
  to play it.
- Options: `--platform`, `--style`, `--target`, `--scope`, `--budget`,
  `--rounds`, `--plan-only`, `--continue`, `--change` and `--out`.
  `/gamegen help` lists them and `/gamegen help <option>` explains one.
- One-line install: `/plugin install gg --marketplace zeveck/gamegen` installs
  gamegen with imagegen2, anim8gen, audiogen and nanogen, all listed in the
  gamegen marketplace. The skill shows as `/gg:gamegen`, or just `/gamegen`.
- Dev container from github.com/zeveck/devcontainer-plus.
