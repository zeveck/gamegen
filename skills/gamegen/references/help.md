# gamegen help

Show the overview for `/gamegen help`. For `/gamegen help <option>`, show just
that option's section below. Show it as written; don't add commentary.

## Overview

**/gamegen** makes a whole game from your idea: it plans it, has it reviewed,
makes the art, animation, music and sound, builds it, plays every level, and
tells you how to play it.

```
/gamegen <your game idea>
```

For example:

```
/gamegen a frog who hops between lily pads before they sink
/gamegen a cozy farming game under the sea --platform mobile
/gamegen a space shooter where your ship grows with every enemy you eat --scope small
```

You get a web game for desktop and phones unless you ask for something else.
All options are optional, and you can also just say what you want in your
idea ("for phones", "keep it tiny", "in Godot").

| Option | What it does |
|---|---|
| `--platform desktop`, `mobile` or `both` | Where it'll be played (default: both) |
| `--style <description or link>` | The look and feel to aim for |
| `--scope small`, `medium` or `large` | How big a game (default: sized from your idea) |
| `--3d` | Make a 3D game |
| `--budget <dollars>` | The most to spend on art and sound (default: 20) |
| `--plan-only` | Stop after the design, before spending anything |
| `--continue` | Build a saved design, or finish an interrupted game |
| `--change <what>` | Change something in a finished game, keeping the rest |
| `--fix #12` or `all` | Fix a finished game's GitHub issues, each as big a job as it needs |
| `--publish [address]` | Put a finished game online, free, with GitHub Pages (or `cloudflare`) |
| `--bugcheck` | Check a finished game for bugs worth fixing, and report them first |
| `--advanced` | With `--help`: show every option |

`/gamegen help <option>` explains one, for example `/gamegen help style`.

## --advanced

**Every option,** for `/gamegen --help --advanced` (or `/gamegen help advanced`).

**Everyday**

| Option | What it does |
|---|---|
| `--platform desktop`, `mobile` or `both` | Where it'll be played (default: both) |
| `--style <description or link>` | The look and feel to aim for |
| `--scope small`, `medium` or `large` | How big a game (default: sized from your idea) |
| `--3d` | Make a 3D game |
| `--stop-motion` | Make a stop-motion game with clay characters |
| `--budget <dollars>` | The most to spend on art and sound (default: 20) |
| `--plan-only` | Stop after the design, before spending anything |
| `--continue` | Build a saved design, or finish an interrupted game |
| `--change <what>` | Change something in a finished game, keeping the rest |
| `--fix #12` or `all` | Fix a finished game's GitHub issues, each as big a job as it needs |
| `--publish [address]` | Put a finished game online, free, with GitHub Pages (or `cloudflare`) |
| `--bugcheck` | Check a finished game for bugs worth fixing, and report them first |

**Building**

| Option | What it does |
|---|---|
| `--target <web or an engine>` | What to build it in (default: web) |
| `--gamepad` | Play with a controller, such as a PS5 controller plugged into your computer |
| `--controls` | Let players change which keys and buttons do what |
| `--saves [number\|many]` | Several saved games side by side, with a Load screen (default: 3) |
| `--feedback [on\|hidden\|off]` | A "Report a bug" button that turns players' reports into GitHub issues |
| `--feedback-server [all or off]` | Players' reports filed by the game itself, with no GitHub account needed (on once your reports app is made) |
| `--online` | A live vs mode: play against a friend over the internet, by room code or link |
| `--rounds <1 to 4>` | Rounds of design review (default: 2) |
| `--no-confirm` | Don't stop to ask for approvals (publishing, a finish or remake plan) |
| `--out <folder>` | Where to put the game |
| `--report [<repo>] <what's wrong>` | File a GitHub issue about a problem, in your game's repo or one you name |

**Sharing and showing**

| Option | What it does |
|---|---|
| `--share-design [page\|doc\|both]` | Share the design, with mock pictures, so others can weigh in |
| `--mockups [casual\|detailed\|complete] [dollars]` | With `--share-design`: how much of the game to picture, and the most it may cost (default: casual, up to $5) |
| `--art-sheet` | A page showing all the game's art, animation and music, to see and share |
| `--walkthrough` | A page that walks through a full run of the game, with screenshots and its story |
| `--trailer` | A trailer for your game: a short video of real play, with its sound and music |
| `--video <description>` | A short video of real play, as you describe it |
| `--gallery <repo>` or `none` | With `--publish`: add the game to a gallery of your games |
| `--unlisted [name or off]` | With `--publish`: put the game online but keep it out of your gallery, arcade and trailers page; a name also gives it a page of its own, shared with the games you give the same name |
| `--arcade [names, controller, keyboard or none]` | A page where all your published games can be picked and played full screen, even with only a controller; `none` keeps a game you're making out of it |
| `--making-of` | Show in the README how the game was made |
| `--plans` or `--plans none` | Put this game's plan on your plans page (`GAMEGEN_PLANS`), or leave it off |
| `--repo public`, `private` or a name | Put a game on GitHub now, before it's finished (no website yet) |
| `--package [steam\|windows\|linux]` | Make Windows and Linux apps of a game, ready for Steam |

**A game you already started**

| Option | What it does |
|---|---|
| `--finish <folder or repo>` | Finish a game you started (in a copy; your original stays as it is) |
| `--remake <folder or repo>` | Make a game you started again, keeping your art and ideas |
| `--in-place` | With `--finish`: work in your original project, on a new branch |
| `--leeway little\|some\|lots` | With `--finish` or `--remake`: how freely to change it |

`/gamegen help <option>` explains one, for example `/gamegen help gamepad`.

## --report

**File a GitHub issue about a problem you've spotted,** in your game's own
repo, ready for `/gamegen --fix #12`. gamegen writes it up with what
happens, how to see it and what you expected (never your keys), checks it
hasn't been reported already, and, if the repo is public, shows it to you
before filing it.

```
/gamegen --report the jump button does nothing on the last level
```

**To tell gamegen's makers about a problem with gamegen itself,** name its
repo first; it adds gamegen's version and settings:

```
/gamegen --report zeveck/gamegen the play-test said every level passed, but level 3 can't be finished
```

A game needs a repo on GitHub before issues can be filed there:
`/gamegen --repo` makes one.

## --platform

**Where the game will be played:** `desktop`, `mobile` or `both` (the default).

- `desktop`: keyboard controls, sized for a computer screen.
- `mobile`: on-screen touch controls, laid out for thumbs, and a phone-friendly
  orientation.
- `both`: works either way, and shows the touch controls only on touch
  screens.

```
/gamegen a rhythm game where you tap falling stars --platform mobile
```

## --gamepad

**Play it with a controller.** Plug a PS5 controller into your computer (by
USB or Bluetooth), press any button, and play the whole game with it: moving,
every menu, pausing. Xbox, Switch Pro and most other controllers work too,
and the game shows the buttons of whichever one you're holding (✕ ○ □ △ for
PlayStation). It works best in Chrome or Edge, and in the desktop apps
`--package` makes (Steam builds always get it).

```
/gamegen a couch racing game with drifting hover-cars --gamepad
```

On a game you've already made, `/gamegen --gamepad` adds it.

## --online

**Play against a friend over the internet.** "Play online" makes a room with
a five-letter code and a link to send; your friend opens it, and you play
live, each on your own computer or phone. It's made for fast games for two,
fighting games first: each player's moves count at once, and the game
quietly catches up when the other player's arrive. If someone drops out,
the match waits 30 seconds for them. Turn-based games aren't covered yet.

```
/gamegen a two-player sword-fighting game with paper-cut-out samurai --online
```

It runs on a small server in your Cloudflare account, free within
Cloudflare's daily limits, and goes online when you publish (README,
"Online play", says what to put in your `.env`). On a game you've already
made, `/gamegen --online` adds it.

## --controls

**Let players change the controls.** The game gets a Controls screen, from
its settings, where players pick which keys do what (and which controller
buttons, with `--gamepad`). Every prompt and hint in the game shows their
choice, it's remembered, and "Reset to defaults" puts it back. Pausing and
the menu keys always stay the same, so nobody gets locked out. Your game's
own controls don't change unless a player changes them.

```
/gamegen --controls
```

## --saves

**Save slots:** several saved games side by side, with a Load screen, so
people sharing a computer each keep their own game, and anyone can start
over without losing one. Without it, a game keeps one save.

- `--saves`: three slots.
- `--saves 5`: five (any number from 2 to 20).
- `--saves many` (or `infinite`): as many as players like; they make a new
  one for each new game, and delete the ones they're done with.

```
/gamegen a branching fairy-tale adventure with three endings --saves
```

On a game you've already made, `/gamegen --saves` adds them, and anyone's
saved game moves into the first slot, so nobody loses their progress. How
and when the game saves stays the same.

## --feedback

**A "Report a bug" button in the game**, in its pause menu and settings.
Players say what went wrong (typed, or spoken: in Chrome, Edge and Safari
there's a Speak button), and GitHub opens with an issue already filled
in: what they wrote, plus where they were in the game, their browser and
any errors. A screenshot of the moment is copied, ready to paste. Then
`/gamegen --fix #12` fixes it.

- `--feedback` or `--feedback on`: everyone sees the button.
- `--feedback hidden`: only people you give a special link to see it: the
  game's address with `?feedback` on the end. Handy for testers. The game
  remembers it for them; `?feedback=off` hides it again.
- `--feedback off`: takes it out.

```
/gamegen --feedback hidden
```

**With a controller** (`--gamepad`), the whole report works without a
keyboard: pick it from the pause menu (or hold Create, View on Xbox, for
a second, from anywhere), hold Y (△) and say what went wrong, then press
Start to send it.

**Ctrl+Shift+F** (Ctrl on a Mac too) opens the report from anywhere, even
when the game is stuck and you can't reach its menus. (If the game already
uses Ctrl and Shift together, it picks another letter and says which.) It works with `hidden`
too, and in the desktop apps, so testers can use it.

Run it on its own to add the button to a game, or to switch between `on` and
`hidden` later. Players need a GitHub account to report (unless `--feedback-server`
is set up), and the button appears once the game is published.

## --feedback-server

**Reports without a GitHub account.** With `--feedback`, the game can file
players' reports itself: they press Send, and it's an issue in the game's
repo, public or private, with a screenshot, with no GitHub account and no
new tab.

```
/gamegen --feedback-server
```

The first time, gamegen makes your **reports app** with you: you name it, open
the link it gives you, press **Create GitHub App** on GitHub, paste back the
code you're shown, then **Install** it on all your repositories (or just your
games).
It can only open and label issues. Reports show as filed by
the app (under its short name, like "synaptic-noise-bug-reports [bot]"). After that it's on for every game with "Report a bug"
you publish, through one small server in your Cloudflare account (free)
that all your games share, using the Cloudflare key online play uses.

On a game that's already online, `/gamegen --feedback-server` switches it over
quickly, without a full publish, and `--feedback-server all` does all your
games beside it. `--feedback-server off` keeps a game on GitHub links.

Each time you publish, gamegen asks the server whether it can file reports in
that game's repo (it sends nothing), and tells you it's ready or exactly what
to change. Not sure about a game? Ask: "is the bug report set up for this
game?"

## --style

**The look and feel to aim for.** A few words, a game's name, an era, or a link
to a game, a store page or a screenshot. Use it more than once to mix
influences.

```
/gamegen a puzzle about guiding light with mirrors --style "calm, clean, pastel"
/gamegen a dungeon crawler --style "like an old Game Boy game" --style https://example.com/mood.png
```

gamegen takes the mood, colors, camera and feel from your references, and
makes everything else original: its own characters, art, music and names.

Without `--style`, gamegen picks a look that suits your idea.

## --target

**What to build the game in.** The default, `web`, makes a game that runs in
any browser on desktop and phones, with nothing to install, and is ready to
publish free on GitHub Pages.

You can name an engine or language instead, such as `godot` or `pygame`.
gamegen makes the project and all its art and sound, and play-tests it if the
engine can run here. Engines like Unity and Unreal usually can't, so those
games come with instructions for opening them on your own computer, and
gamegen tells you what it couldn't test.

```
/gamegen a tiny racing game --target godot
```

## --scope

**How big a game:** `small`, `medium` or `large`. Without it, gamegen sizes
the game from your idea, and says which size it picked and why, so you can
change it.

- `small`: one strong idea, done really well; a few minutes of play.
  Quickest and cheapest.
- `medium`: several levels or areas, each with something new; about twenty
  to thirty minutes.
- `large`: a full game with a world or story to work through; an hour or
  more. Takes longer and costs more.

You can always grow a game later with `--change`.

## --budget

**The most to spend on generated art, animation, music and sound**, in
dollars. The default is 20.

gamegen estimates the cost before it starts making anything and keeps a
running total in `design/ASSETS.md`. If it's about to run out, it makes the
most important things first and leaves out nice-to-haves.

`--budget 0` makes a free game: no generated art or sound, everything drawn and
synthesized in code.

## --rounds

**How many rounds of design review**, from 1 to 4. The default is 2.

In each round, a player, a builder and an art-and-sound director each read the
design and point out problems, and the design gets fixed. More rounds mean
more polish before anything gets made, and take a bit longer.

## --walkthrough

**A page that walks through your whole game,** start to finish, so you can
review it, and see how a full run plays out, without playing it all.
gamegen plays the finished game through once and writes it up as it goes:
lots of screenshots, what's happening and what you do next, and the story,
if it has one, with what the characters say. Everything in it comes from
really playing the game, never from the plan, and it gives the whole story
away.

```
/gamegen a detective story on a night train --walkthrough
/gamegen --walkthrough
```

Run it on its own to make one for a game you've already made. It goes on
your plans page (`GAMEGEN_PLANS`), linked from the game's card, or otherwise
on claude.ai, private to you until you share it.

## --trailer

**A trailer for your game,** made from real play with its own sound and
music: about 30 to 60 seconds of the game at its best, ending on its name
and where to play it, without giving away its surprises. It's an mp4 in the
game's `media/` folder, ready for your README, a post, or the trailer on a
Steam store page. A few words after it steer it.

```
/gamegen --trailer
/gamegen --trailer "more of the boss fights"
```

It needs ffmpeg, a free video tool; if you don't have it, gamegen tells you
how to get it.

## --video

**Any other short video of real play,** as you describe it: the opening
minute, uncut; one boss fight; 15 seconds, upright, for TikTok. Like the
trailer, it has the game's own sound and music, goes in `media/`, and needs
ffmpeg.

```
/gamegen --video "the opening minute, uncut"
/gamegen --video "15 seconds, upright, for TikTok"
```

## --art-sheet

**A page showing everything made for your game:** the characters, places,
animations, models, colours, music and sounds, all in one place, as soon as
the art is ready, so it's easy to show the look to others. It goes on your
plans page (`GAMEGEN_PLANS`), linked from the game's card, or otherwise on
claude.ai, private to you until you share it.

```
/gamegen a cozy farming game under the sea --art-sheet
/gamegen --art-sheet
```

Run it on its own to make one for a game you've already made. After a change
that adds art, it updates the same page, so the link stays the same.

## --plan-only

**Stop after the design, before spending anything.** You get the reviewed
design in `design/GAME_DESIGN.md`, including what it'll cost to make. Read it,
then build it with `--continue`, adding any changes you want:

```
/gamegen a haunted lighthouse puzzle game --plan-only
/gamegen --continue make it spookier and add a ghost who helps you
```

## --share-design

**Share the design so other people can see it and weigh in**, before the
real work starts. Once the design has been reviewed, gamegen makes a few
mock pictures of the main characters and places, puts the design and the
pictures on claude.ai, and gives you the link:

- `--share-design page`: a web page, laid out to read (the default).
- `--share-design doc`: a Claude Doc, a document people can comment on
  part by part.
- `--share-design both`: one of each, so you can see which you prefer.

The shared design shows how big the game is and what's hardest, but leaves
out prices.

```
/gamegen a rabbit adventure across storybook worlds --plan-only --share-design both
```

A page goes on your plans page (`GAMEGEN_PLANS`), if you have one, for
anyone to see; on claude.ai, the link is private to you until you share
it there. When you
continue (`/gamegen --continue`), gamegen reads the comments first, uses
what fits (it tells you which it took and which it didn't), and keeps the
shared design up to date. Your own words always win over a reviewer's.

## --mockups

**How much of the game to show in mock pictures** for `--share-design`, so
reviewers can react to the look:

- `casual` (the default): 3 or 4 pictures, the main character and a place or
  two. Is this the right mood? Up to $5.
- `detailed`: the game being played: each area, boss fights, the special
  move, a stretch of level, the whole cast side by side and the main screens.
  Is this the right game? Up to $10.
- `complete`: everything in the design, down to each item. Is everything
  right? Up to $30.

Add a number to change the most it may cost: `--mockups detailed 20`. That's
a ceiling, not a goal: gamegen tells you how many pictures it plans and what
they should cost, and spends no more than they need. A number alone means
`casual` with that ceiling, and `0` shares the design without pictures. It
all comes out of your `--budget`, so for `complete` you may want a bigger one.
The best pictures often become the start of the game's art.

```
/gamegen a rabbit adventure across storybook worlds --plan-only --share-design --mockups detailed
/gamegen a rabbit adventure across storybook worlds --plan-only --share-design --mockups complete 25 --budget 60
```

## --continue

**Pick up a game where it left off,** in this folder (or `--out`):

- After `--plan-only`: builds the design. Add any changes you'd like.
- After an interruption: finishes the game.

```
/gamegen --continue
/gamegen --continue make it spookier and add a ghost who helps you
```

## --change

**Change a finished game, keeping everything you like.** Describe the change,
big or small:

```
/gamegen --change a bolder font for the title
/gamegen --change a new logo, and call it Lily Leap
/gamegen --change make the frog green instead of blue
/gamegen --change add a double jump
/gamegen --change make the first level easier
```

gamegen changes what you asked for and follows it through (a new name also
updates the logo, the link preview and the README), makes any new art in the
game's existing style, and plays the game again to make sure nothing broke.

To fix GitHub issues, use `--fix` (below); `--change #12` still works, with
your own notes after it.

## --fix

**Fix a finished game's GitHub issues,** such as the ones players send with
"Report a bug": `/gamegen --fix #12 #15`, or `/gamegen --fix all` for every
open one except any you've labelled `on hold`. gamegen reads each issue (and looks at its screenshots), checks
it's really something to change (it asks about a question, a duplicate, or
something that works as intended), and shows you a short plan: a small bug
gets a plain fix that a second helper checks, while a new look or a design
change goes the whole way, with a review and matching art. For an issue
someone else filed, it tells you what it plans to change and asks first. Each fix is checked in the way that suits it,
and every level is replayed once at the end if anything needs it. The
issues close when you next publish.

```
/gamegen --fix all
```

## --publish

**Put a finished game online**, free, with GitHub Pages. You need a GitHub
account, signed in here (`gh auth login`, or `auth` in the dev container).

```
/gamegen --publish
```

That makes a public repository for the game and publishes it at
`https://<you>.github.io/<game>/`. To use a web address of your own, give
the domain (the game gets `<game>.example.com`) or the full address:

```
/gamegen --publish example.com
/gamegen --publish frog.example.com
```

For your own address, add a DNS record pointing it at `<you>.github.io`
(gamegen checks, and tells you exactly what to add if it's missing). Or let
gamegen add it: with `GAMEGEN_DNS=godaddy` and a GoDaddy personal access
token in `.env` (`GODADDY_API_TOKEN`, from developer.godaddy.com, with the
`domains.domain:read` and `domains.dns:update` permissions), it adds the one
record each game needs and never touches any other. Before
changing anything, gamegen shows you where it'll go and asks; "no" changes
nothing.

Publishing again after a `--change` updates the live game. To use the same
domain every time, put `GAMEGEN_DOMAIN=example.com` in your `.env`.

To have Cloudflare serve the game instead, with its code and bug reports
still on GitHub:

```
/gamegen --publish cloudflare
/gamegen --publish cloudflare frog.example.com
```

It goes to `<game>.pages.dev`, or your own address. You need two things from
your Cloudflare account in `.env`: `CLOUDFLARE_API_TOKEN` (in the
dashboard: My Profile, API Tokens, Create Token, Start from scratch, then
Start with an Account policy, include your account, and give it Cloudflare
Pages: Edit, which includes reading) and `CLOUDFLARE_ACCOUNT_ID` (press
Ctrl+K, or Cmd+K on a Mac, in the dashboard and choose "Copy account ID", or
see Workers & Pages, Account Details). gamegen stores them as secrets in the game's repo, so GitHub can
upload each new version. `GAMEGEN_PUBLISH=cloudflare` in `.env` makes it the
usual choice (`github`, the default, is the other); `--publish github` still uses GitHub Pages. A game already on
GitHub Pages stays there for now: gamegen can't move one across yet.
`GAMEGEN_DNS=cloudflare` adds the DNS record for a domain on Cloudflare (add a Zone
policy to the same token for that domain, with Zone: Read and DNS: Edit).

Before it goes online, gamegen also tells you whose name the game credits
for the idea: `GAMEGEN_CREDIT` from your `.env` if you've set one, otherwise
your GitHub or git name. If it can't find a name, it leaves the credit out
rather than guess. Give it another name when it asks, if you like.

## --gallery

**Show your published games together** on one page, a gallery kept in a
GitHub repository of yours:

```
/gamegen --publish --gallery you/my-games
```

The first time, if `you/my-games` doesn't exist yet, gamegen offers to start
it: a page with each game's picture, name, a line about it and a Play
button, at `https://<you>.github.io/my-games/`. Each game you publish after
that is added at the top, or just before the game it's a sequel to, so a series reads newest first (say where instead when it asks, if you like). Change the page however you like; gamegen adds new
games the way the page already shows the others. A games page you already
have works too, if it's a GitHub repository you can push to.

To use it every time, put `GAMEGEN_GALLERY=you/my-games` in your `.env`;
`--gallery none` skips it this time (to keep a game out for good, see
`/gamegen help unlisted`). Without either, there's no gallery.
Each game's title screen also gets a small link to the gallery in its
lower-left corner. Either way, every publish ends with the game's link, title, description and
picture, for adding it to any other site yourself.

## --unlisted

**Put a game online without featuring it.** It gets its own address and
repo, "Report a bug" works, and your plans page links to it if you have one,
but it stays out of your gallery, your arcade and your trailers page.

```
/gamegen --publish --unlisted
/gamegen --publish --unlisted cousins
/gamegen --publish --unlisted off
```

gamegen remembers, so later updates keep it unlisted until you turn it off.
On a game that's already in your gallery, it takes it out (it asks first);
the game's address and players' saves don't change, and `--unlisted off` puts
it back just where it was. For a game that was never listed, `off` adds it
as new, trailer and all.

**A page of its own:** give a name, and the game goes on a page just for the
games with that name, such as `example.com/cousins`, on your gallery's site.
It's like a plans page for only those games: each has a card with its plan,
its art, its walkthrough, its trailer and Play. The first game starts the
page, and gamegen suggests a title and a line for it, which you can change in
your reply. Nothing on your site links to it, search engines are asked not to
list it or its games, and the games' repos are private unless you say
otherwise. You send the page's address to whoever it's for. Use it while
planning a game too: `/gamegen a frog game --plan-only --unlisted cousins`.

The small links on the game's title screen stay: the one to your gallery when
you have a gallery, and the one to the game's GitHub repo with `--making-of`.
If the repo is private, that one opens only for people you've added to it.

Unlisted isn't private: anyone with the link can open it, and without a page
of its own, search engines may still show the game.

## --arcade

**All your games on one page, to pick and play full screen,** without going
back to the computer between them: with only a controller, or a keyboard, a
mouse or a finger. Choose a game's card to play it, hold Options (or Start)
on the controller, or use the browser's Back, to return and pick another.
Trailers play from the cards too.

```
/gamegen --arcade
/gamegen --arcade "Bloom Hop, Snake Style"
/gamegen --arcade controller
```

The first has every game in your gallery, the second just those, and the
third only the games you can play with a controller (`keyboard` works too).
It goes at `/arcade` on your gallery's site, with a link to it from the
gallery (see `/gamegen help gallery` to start one), and gamegen asks before
it goes online. Games you publish later are added by themselves, unless you
named the ones you want; run it again to bring it up to date or change which
games it has. gamegen says so before it publishes a new game, so you can say
no; or add `--arcade none` when you make or publish it, to keep it out.

It plays your games from the web, so it needs the internet.

## --plans

**A page of all your game plans,** at an address of your choosing on your
gallery's site, kept apart from the gallery itself. Put
`GAMEGEN_PLANS=example.com/plans` in your `.env` (with `GAMEGEN_GALLERY`
set), and each game you plan gets a card there: its name, a picture, where it stands
(planned, built, published) and its plan as files anyone can read or
download. Once the game has its own GitHub repo, the card links to that too;
if the repo is private, the link opens only for people you've added to it.
Anyone with the page's address can open it, but search engines are asked not
to list it. Someone else (or you, on another computer) can build one with
`/gamegen --continue <the plan's address>`. gamegen asks before putting a
game's plan up. `--plans none` leaves one game off. For a game you'd
already made before setting it, publish it again (`/gamegen --publish`), or
run `/gamegen --plans` in its folder: it puts up the plan the game already
has, and never writes a new one.

```
/gamegen a frog who hops between lily pads --plan-only --plans none
```

## --repo

**Put a game on GitHub before it's finished,** so its plan and work are
safe and you can pick it up on another computer. `public` or `private`
says which (or put `GAMEGEN_REPO=public` in your `.env`; otherwise gamegen
asks). It makes no website: `/gamegen --publish` does that later, in the
same repo. Your `.env` is never included.

```
/gamegen --repo private
/gamegen --repo private a frog that collects stars --plan-only
```

A name works too: `--repo you/bloom-hop` (or `--repo bloom-hop private`
on its own).

## --making-of

**Show how the game was made**, in its README: every request you typed,
exactly as you typed it, and what gamegen and each art and sound plugin did,
with pictures. Publishing then includes the design notes too.

```
/gamegen a frog who hops between lily pads --making-of
```

When the game is published, its title screen also gets a small GitHub link
in the lower-right corner, to the repo where all this is. If the repo is
private, the link opens only for people you've added to it on GitHub.

Without it, the README is all about the game. To always have it, put
`GAMEGEN_MAKING_OF=on` in your `.env`.

## --3d

**Make a 3D game**, with 3D characters and models made by meshgen (Meshy),
instead of a 2D one:

```
/gamegen a knight exploring a ruined castle --3d
```

Saying "3D" in your idea works too ("a 3D platformer about a bouncing
snail"). Without either, every game is 2D, even in Godot. If your idea
sounds like 3D without saying so (first-person, Unreal, low-poly), gamegen
asks you first, before it starts. 3D games need a
Meshy key in your `.env` (`MESHY_API_KEY`, from meshy.ai under Settings >
API, on a paid plan); gamegen checks it before starting, like the others.
Characters are made from a picture first, then turned into 3D and animated
(walking, running, jumping, attacking). 3D models cost more than pictures,
so a 3D game fits fewer of them in the same budget.

## --stop-motion

**Make a stop-motion game**, with characters and props that look sculpted
from clay and move like puppets filmed a frame at a time, on a little
tabletop set with warm studio light:

```
/gamegen a snail racing across a garden table --stop-motion
```

Asking for "claymation", "stop-motion" or "clay figures" in your idea works
too. The clay models are made by claygen, which sculpts them in code, so
they cost nothing and need no extra key; only the pictures they're sculpted
from cost a few cents each. Sculpting takes time, though (about a quarter of
an hour for each character), so a stop-motion game has a small cast.

Stop-motion games are 3D unless you ask for 2D ("a 2D claymation
platformer", "clay sprites"): then the clay characters become sprites,
rendered from the sculpted models, in a flat 2D world. Every model is clay,
unless you ask for a mix, such as "Meshy characters in a clay world": that
also uses meshgen, and needs the Meshy key that `--3d` games do.

## --no-confirm

**Don't stop to ask for approvals** you'd give anyway. Normally gamegen
asks "Go ahead?" before publishing, and shows its plan before finishing or
remaking a game you started. With `--no-confirm`, it still tells you what
it's doing, then just carries on:

```
/gamegen --change make the bettas glow at night --publish --no-confirm
/gamegen --finish ../snakez --no-confirm
```

It's for that one run. If something's unclear (say, whether you meant a 3D
game), it makes the cautious choice and tells you. It still stops if
something looks wrong: anything like a key about to be published, a private
repo that would need to be made public, a repo that isn't this game's, a
website gamegen didn't set up that publishing would replace, a merge that
isn't a plain fast-forward, a change for a bug report someone else filed,
or anything that would overwrite your files. With `--change … --publish`, the
change goes live without you trying it first, so it's best for small
changes.

## --finish

**Finish a game you started**, by hand or with other tools, that stalled
along the way. gamegen plays it, looks through its code, art and notes, and
makes it whole: the missing levels, art, sound, menus, phone controls and
polish, matching what you made.

```
/gamegen --finish ../snakez
/gamegen --finish github.com/you/old-game --leeway little
```

It works on **a copy**: a new folder next to yours, with all its history,
that becomes its own repo. Your original stays exactly as it is. Before it
changes or makes anything, gamegen shows you its plan (what it'll keep,
change and add) and asks. Say what matters in your own words too: "keep my
art exactly", "the giant frog swarm is on purpose".

## --remake

**Make a game you started again**, as a new game, keeping your art, levels
and ideas, when the old version is easier to rebuild than to finish:

```
/gamegen --remake ../bettarpg --leeway lots it should be an RPG with a town you swim around, not a text adventure
```

It goes in a new folder and a new repo; your original stays exactly as it
is. As with `--finish`, gamegen shows its plan and asks before starting.

## --in-place

**With `--finish`: work in your original project** instead of a copy, on a
new branch called `gamegen-finish`, so your main version is untouched until
you merge it. It needs the project to be in git, with nothing unsaved.

```
/gamegen --finish ../snakez --in-place
```

## --leeway

**With `--finish` or `--remake`: how freely gamegen may change your game.**

- `little`: keep what's there and make it whole (the same mechanics, art and
  feel), and match your style for anything new.
- `some`: keep the core idea and the best parts, and rework the rest.
- `lots`: treat it as a sketch, and build what it was reaching for.

Without it, gamegen picks one from what it finds and tells you which.

## --bugcheck

**Check a finished game for bugs.** Fresh reviewers who didn't build it play
it at every size and read its code, and you get a short list of what's
worth fixing, most important first: what goes wrong, where, how often a
player would meet it, and how big the fix is. Small things that don't matter
get one line, not a page.

```
/gamegen --bugcheck
```

Nothing changes until you say which to fix. Then gamegen fixes them as a
change, or, for a published game, can file them as GitHub issues for later
(`/gamegen --fix #12` fixes one). It costs nothing: nothing is generated.

## --package

**Make desktop apps of a finished game**, that run without a browser:

- `--package windows`: a Windows app (a folder with an .exe, and a zip).
- `--package linux`: a Linux app (it runs on Steam Deck too).
- `--package steam`: both, plus what Steam needs (the default).

```
/gamegen --package windows
```

The game is the same as on the web, with a Quit button and full screen
added, and controller support for Steam. For Steam, gamegen also makes the
store images (capsules, library art, screenshots), the store text, and the
files for uploading builds, and lists what's left for you in Steamworks: the
account and its $100 fee per game, the store page, and Valve's review. The
Steam guide at https://gamegen.synapticnoise.com/steam-guide/ walks through
it. Mac apps aren't made yet: they need a Mac and a paid Apple account to
sign them.

After a change, run it again for a new build: `/gamegen --change … --package`.

## --out

**Where to put the game**, as a folder name or path.

Without it, gamegen makes the game right here if this folder is empty, or in
a new folder named after the game if it isn't. It never overwrites your
files.

```
/gamegen a snowball fight game --out snowball
```
