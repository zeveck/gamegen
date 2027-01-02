# gamegen

*Describe your game. Play it.*

You have a game in mind. [gamegen](https://github.com/zeveck/gamegen) is a [Claude Code](https://claude.com/claude-code) plugin that makes it: describe what you play, how it works, and how it should look and feel, and gamegen works out what you're after, plans the game, has a team of review agents poke holes in the design and polish it, makes all the art, animation, music and sound effects, builds it, and plays every level to make sure it works.

```
/gamegen <describe your game>
```

For example, this is the whole request that [Bloom Hop](#bloom-hop) was made from:

> /gamegen Make an overhead puzzle game in which you're a frog hopping from lilipad to lilipad and each one can only handle so many hops before it sinks and the goal is to hop on every lilipad, perhaps each one has a fly on it or something, and there's music and maybe a dozen level that get harder as you go. They can be generated, but, should always be possible to beat. You could also use your tongue to nudge enemies or something. There could also be turtle pads that surface and sink or fish that come up and give you power ups. When you hop to every lilipad flowers around the level all bloom and you celebrate before moving on.

The more of your idea you describe, the more of it ends up in the game: every mechanic, creature and moment above is in Bloom Hop. A short idea works too; gamegen fills in the rest in the same spirit. Have a platform, a look or an engine in mind? There are [options](#options) for that, or just say so in your description.

## Contents

- [Make a game](#make-a-game)
  - [Options](#options)
  - [Change your game](#change-your-game)
  - [Share your game](#share-your-game)
  - [Online play](#online-play)
  - [Reports without a GitHub account](#reports-without-a-github-account)
- [What you get](#what-you-get)
  - [Playing it](#playing-it)
- [Install](#install)
  - [Your API keys](#your-api-keys)
- [What it uses](#what-it-uses)
- [How it works](#how-it-works)
- [Costs](#costs)
- [Tips](#tips)
- [Examples](#examples)
  - [Bloom Hop](#bloom-hop)
  - [Porchlight](#porchlight)
  - [Sim Shire](#sim-shire)
  - [Pomegranate Panic 2](#pomegranate-panic-2)
  - [Hoard Hopper](#hoard-hopper)
- [Development](#development)
- [License](#license)

## Make a game

Once it's [installed](#install), describe your game:

```
/gamegen <describe your game>
```

Then walk away. A game takes a good while to make: planning and review, art and sound, building, and play-testing every level. gamegen first checks that your [API keys](#your-api-keys) work, posts a short update after each step, and tells you the estimated cost before it spends anything. Press Esc to stop it at any time.

When it's done, it tells you how to play your game, plus what's in it and what it cost.

Think of it as a great first version. gamegen tells you plainly about anything that didn't work out, and you can [change anything you like](#change-your-game) afterwards.

The [examples](#examples) below show full requests and the games they became. You can add options too:

```
/gamegen <describe your game> --platform mobile
/gamegen <describe your game> --style "like an old Game Boy game"
/gamegen <describe your game> --scope small --budget 5
```

### Options

All optional. Unless you say otherwise, gamegen makes a web game that plays in any browser on desktop and phones, with nothing to install. You can also just say these things in your description ("for phones", "keep it tiny", "in Godot"). `/gamegen help` lists the common ones, `/gamegen help advanced` all of them, and `/gamegen help <option>` explains one, such as `/gamegen help style`.

| Option | What it does | Default |
|---|---|---|
| `--platform desktop`, `mobile` or `both` | Where it'll be played. Phones get touch controls. | `both` |
| `--style <description or link>` | The look and feel to aim for: a description, a game's name, or a link to a game, store page or screenshot. Use it more than once to mix influences. | gamegen picks a look that suits your idea |
| `--scope small`, `medium` or `large` | How big a game: one strong idea in a few minutes of play, several levels in twenty to thirty minutes, or a full game with a world or story to work through. | sized from your idea |
| `--3d` | Make a 3D game, with 3D characters and models from meshgen. Saying "3D" in your idea works too; otherwise every game is 2D, and if your idea sounds like 3D without saying so, gamegen asks first. Needs a Meshy key. | off |
| `--stop-motion` | Make a stop-motion game: characters and props that look sculpted from clay, moving like puppets filmed a frame at a time, from claygen. Saying "claymation", "stop-motion" or "clay figures" works too. Needs no extra key; the clay models cost nothing (only the pictures they're sculpted from, a few cents each). 3D, or 2D with clay sprites when you ask for 2D. | off |
| `--budget <dollars>` | The most to spend on generated art and audio. `0` makes a free game with everything drawn in code. | `20` |
| `--plan-only` | Stop after the design, before spending anything (apart from `--share-design`'s mock pictures), so you can read it and suggest changes. | off |
| `--continue` | Build a `--plan-only` design, or finish a game that was interrupted. | off |
| `--change <what to change>` | Change something in a finished game, keeping everything else. Or name GitHub issues to fix along with it, such as `--change #12`; they close when you next publish. | off |
| `--fix #12 #15` or `all` | Fix a finished game's GitHub issues, such as players' reports from "Report a bug". gamegen sorts them first: a small bug gets a plain fix that a second helper checks, a design or art change goes the whole way. Issues filed by someone else wait for your OK, and they close when you next publish. | off |
| `--publish [address]` | Put a finished game online with GitHub Pages, free: at `<you>.github.io/<game>`, or at your own domain (`--publish example.com` gives `<game>.example.com`). `--publish cloudflare [address]` puts it on Cloudflare Pages instead, with its code still on GitHub. See [Share your game](#share-your-game). | off |
| `--bugcheck` | Check a finished game for bugs worth fixing: fresh reviewers play it and read its code, and you get a short list, most important first. Nothing changes until you pick what to fix; for a published game they can become GitHub issues instead. | off |
| `--advanced` | With `--help`: lists every option, these and the more options below. | off |

#### More options

| Option | What it does | Default |
|---|---|---|
| `--target <web or an engine>` | What to build it in: `web`, or an engine such as `godot` or `pygame`. Engines are experimental: gamegen makes the project and all its art and sound, but it can only play-test what it can run, and editors like Unity and Unreal usually can't run here. | `web` |
| `--gamepad` | Play the whole game with a controller, such as a PS5 controller plugged into your computer (USB or Bluetooth). Xbox and other controllers work too, and the game shows the right buttons for each. Works best in Chrome or Edge. | off |
| `--controls` | A Controls screen where players change which keys (and controller buttons) do what. Every prompt in the game follows their choice, and it's remembered. Pausing and the menu keys always stay put, so nobody gets locked out. | off |
| `--saves [number or many]` | Save slots: several saved games side by side, with a Load screen, so people sharing a computer each keep their own, and anyone can start over or try another ending without losing a game. Give a number (2 to 20), or `many` (or `infinite`) for no limit. On a finished game it adds them, and anyone's saved game moves into the first slot. Without it, a game keeps one save. | off (`3` if given alone) |
| `--feedback [on, hidden or off]` | A "Report a bug" button in the game's pause menu and settings, plus Ctrl+Shift+F to report from anywhere, even when the game is stuck (if the game already uses Ctrl and Shift together, it picks another letter and tells you). Players can type what went wrong or, in Chrome, Edge and Safari, press Speak and say it. With a controller (`--gamepad`), the whole report works without a keyboard: pick it from the pause menu (or hold Create, View on an Xbox controller, for a second, from anywhere), hold Y and say what went wrong, and press Start to send. Their reports open as GitHub issues in the game's repo, with the game's details and a screenshot to paste, ready for `--fix #12`. `hidden` shows the button only to people who open the game with `?feedback` on its address (the shortcut works for testers either way). Players need a GitHub account, unless you set up `--feedback-server` (below). In a private repo the button stays, but only people with access to the repo can file a report, and gamegen warns you about that (with `--feedback-server`, anyone can). | off (`on` if given alone) |
| `--feedback-server [all or off]` | With `--feedback`: the game files players' reports itself, screenshot included, in public or private repos, through one small server in your Cloudflare account that all your games share, so players need no GitHub account and never leave the game. The first time, it makes your reports app with you (see [Reports without a GitHub account](#reports-without-a-github-account)). On a game that's already online it's a quick switch, and `all` does all your games; `off` keeps a game on GitHub links. | on once your reports app is made |
| `--online` | A live vs mode: one player makes a room and sends a friend the link or its five-letter code, and they play against each other, each on their own computer or phone. Made for fast games for two, fighting games first (turn-based games aren't covered yet). The game still plays on its own. Online play runs on a small server in your Cloudflare account, free within its daily limits; see [Online play](#online-play). | off |
| `--rounds <1 to 4>` | How many rounds of design review. More rounds, more polish, a bit more time. | `2` |
| `--no-confirm` | Don't stop to ask for approvals you'd give anyway: publishing's "Go ahead?", and the plan before finishing or remaking a game you started. gamegen still says what it's doing, and still stops if anything looks wrong. | off |
| `--out <folder>` | Where to put the game. | here, or a new folder if this one isn't empty |
| `--report [<repo>] <what's wrong>` | File a GitHub issue about a problem you've spotted, in your game's own repo, ready for `--fix`. It writes it up with how to see the problem (never your keys), checks it isn't already reported, and shows it to you first if the repo is public. Name a repo to file it there instead: `--report zeveck/gamegen <what happened>` tells gamegen's makers about a problem with gamegen itself. | off |
| `--share-design [page, doc or both]` | Share the reviewed design on claude.ai, with a few mock pictures of the main characters and places, so others can weigh in before the real work starts: a web page (the default; it goes on your plans page instead, if you have one), a Claude Doc people can comment on, or both to compare. Later runs read the comments and keep it up to date. | off |
| `--mockups [casual, detailed or complete] [dollars]` | With `--share-design`: how much of the game to show in mock pictures. `casual` is 3 or 4, for the mood; `detailed` shows the game being played: each area, boss fights, the whole cast and the main screens; `complete` pictures everything in the design. Add a number for the most it may cost, out of your budget (a ceiling, not a goal); without one it's $5, $10 or $30. `0` for none. | `casual` |
| `--art-sheet` | A page (on your plans page if you have one, otherwise on claude.ai) showing everything made for the game, once the art is ready: the cast, places, animations, models, colours, music and sounds. Run it on its own for a game you've already made; later changes update the same page. | off |
| `--walkthrough` | A page that walks through one full run of the finished game, start to finish, with lots of screenshots and plain explanations, and the story if it has one, so you can review the whole game without playing it all. Everything in it comes from really playing the game, never from the plan. It goes on your plans page (`GAMEGEN_PLANS`), linked from the game's card, or on claude.ai. Run it on its own for a game you've already made. | off |
| `--trailer` | A trailer for your game: about 30 to 60 seconds of real play with its own sound and music, ending on its name and where to play it, without giving away its surprises. An mp4 in the game's `media/` folder, ready for the README, a post or a Steam store page. Short notes after it steer it (`--trailer "more of the boss fights"`). Needs ffmpeg, a free video tool. | off |
| `--video <description>` | Any other short video of real play, as you describe it: the opening minute, uncut; one boss fight; 15 seconds, upright, for TikTok. Needs ffmpeg. | off |
| `--gallery <repo>` or `none` | With `--publish`: add the game to a gallery of your games, a page in a GitHub repository of yours. gamegen offers to start it the first time. | none |
| `--unlisted [name or off]` | With `--publish`: put the game online, but keep it out of your gallery, arcade and trailers page. It's remembered, so updates keep it unlisted until you say `off`. On a game that's already there, it takes it out, and `off` puts it back where it was. Give a name (`--unlisted cousins`) and it also gets a page of its own, such as `example.com/cousins`, shared with the other games you give that name: nothing links to it, and search engines are asked to leave it alone. Not the same as private: anyone with the link can play. | off |
| `--arcade [names, controller, keyboard or none]` | A page on your gallery's site where all your published games can be picked and played full screen, one after another, even with only a controller. On its own it has every game in the gallery; name some (`--arcade "Bloom Hop, Snake Style"`) for just those, or say `controller` or `keyboard` for the ones that can be played that way. New games join it when you publish them; `--arcade none` with a game keeps that one out. | off |
| `--making-of` | The README also shows how the game was made: every request you typed, and what gamegen and each plugin did. | off |
| `--plans` or `--plans none` | With `GAMEGEN_PLANS=example.com/plans` in your `.env` (on your gallery's site; the gallery itself doesn't link to it), every game you plan gets a card on that page: a picture, where it stands, a link to its GitHub repo once it has one, and its plan to read, or to build with `/gamegen --continue <the plan's address>`. Search engines are asked not to list the page. gamegen asks before putting a plan up. For a game made before you set it, publish it again or run `/gamegen --plans` in its folder (it puts up the plan the game already has). `none` leaves one game off. | on with `GAMEGEN_PLANS` |
| `--repo public`, `private` or a name | Put a game on GitHub now, before it's finished (with a game idea, at the end of the design), so its plan and work are safe and reachable from another computer. No website yet: `--publish` does that later, in the same repo. Your `.env` is never included. `GAMEGEN_REPO=public` in your `.env` saves choosing each time. | off |
| `--package [steam, windows or linux]` | Turn a finished game into apps for Windows and Linux that run without a browser, such as a Windows `.exe`. `steam` (the default) also makes the store images and upload files for Steam, plus a checklist of what's left to do in Steamworks; see the [Steam guide](https://gamegen.synapticnoise.com/steam-guide/). | off |
| `--finish <folder or repo>` | Finish a game you started some other way that stalled: in a copy that becomes its own repo, so your original stays as it is. gamegen shows its plan and asks first. | off |
| `--remake <folder or repo>` | Make a game you started again, as a new game in a new repo, keeping your art, levels and ideas. | off |
| `--in-place` | With `--finish`: work in your original project, on a new branch, instead of a copy. | off |
| `--leeway little`, `some` or `lots` | With `--finish` or `--remake`: how freely gamegen may change your game. | picked from your game |

### Change your game

Like your game but want something different? Say what to change, and gamegen keeps everything else:

```
/gamegen --change a bolder font for the title
/gamegen --change a new logo, and call it Lily Leap
/gamegen --change make the frog green instead of blue
/gamegen --change add a double jump
/gamegen --change make the first level easier
```

It follows each change through (a new name also updates the logo, the link preview and the README), makes any new art in the game's existing style, and plays the game again to make sure nothing broke.

Players reported bugs as GitHub issues? `/gamegen --fix all` fixes them, each as big a job as it needs. Label an issue `on hold` on GitHub to have it left out.

Want a say before anything's made? Run with `--plan-only`, read `design/GAME_DESIGN.md`, then build it with any changes:

```
/gamegen --continue make the levels shorter and add a double jump
```

### Share your game

When you like it, put it online:

```
/gamegen --publish
```

gamegen makes a GitHub repository for it and publishes it at `https://<you>.github.io/<game>/`, free. You need a GitHub account, signed in here (`gh auth login`, or `auth` in the dev container). Before it changes anything, it shows you where the game will go and asks.

Have your own domain? `/gamegen --publish example.com` puts it at `<game>.example.com`, and gamegen tells you the one DNS record to add. When it's done, you get the game's link, title, description and picture, ready to add to your own site. Want all your games on one page? `--gallery you/my-games` adds each one to a gallery, and starts it for you the first time. Then `/gamegen --arcade` makes an arcade of them: pick a game, play it full screen, hold Options and pick another, without putting the controller down ([like this one](https://synapticnoise.com/arcade/)).

Made a change? `/gamegen --publish` again updates the live game.

Rather have Cloudflare serve it? `/gamegen --publish cloudflare` (or `--publish cloudflare pp3.example.com`) puts the game on Cloudflare Pages, free, at `<game>.pages.dev` or your own address. Its code, README and bug reports stay on GitHub, and each time you publish, GitHub uploads the new version to Cloudflare. You need a Cloudflare account (free: sign up at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)) and two things from it in your `.env`: an API token and your account ID. For the token, in the Cloudflare dashboard go to My Profile, then API Tokens, Create Token, and Start from scratch; choose Start with an Account policy, include your account, and give it one permission, Cloudflare Pages: Edit (Edit includes reading). For the account ID, press Ctrl+K (Cmd+K on a Mac) in the dashboard and choose "Copy account ID", or find it under Workers & Pages, Account Details. gamegen keeps them as secrets in the game's GitHub repo, so GitHub can do the upload. `GAMEGEN_PUBLISH=cloudflare` makes Cloudflare the usual choice (`github` is the default) (`--publish github` still picks GitHub). A game already on GitHub Pages stays there: gamegen can't move one across yet.

To use the same settings every time, put them in your `.env`:

```
GAMEGEN_DOMAIN=example.com
GAMEGEN_PUBLISH=cloudflare
GAMEGEN_GALLERY=you/my-games
GAMEGEN_PLANS=example.com/plans
GAMEGEN_REPO=public
GAMEGEN_MAKING_OF=on
GAMEGEN_CREDIT=Your Name
GAMEGEN_DNS=godaddy
GODADDY_API_TOKEN=...
CLOUDFLARE_API_TOKEN=...
CLOUDFLARE_ACCOUNT_ID=...
```

`GAMEGEN_DNS` lets publishing add each game's DNS record on your own domain for you, so a new game goes live at its address in one go. It's off unless you set it, and works with GoDaddy and Cloudflare. For GoDaddy, make a personal access token at [developer.godaddy.com](https://developer.godaddy.com) with just two permissions, `domains.domain:read` and `domains.dns:update`, and add it as above. For a domain whose DNS is on Cloudflare, use `GAMEGEN_DNS=cloudflare` and add a Zone policy to your `CLOUDFLARE_API_TOKEN` for that domain, with two permissions: Zone: Read and DNS: Edit. gamegen only ever adds the one record a game needs, never changes or removes another, and says so before publishing.

`GAMEGEN_CREDIT` is the name your games' credits give for the idea. Without it, gamegen uses your GitHub name, or your git name, and if it can't find one it leaves the credit out rather than guess. Either way, it checks the name with you before the game goes online.

### Online play

`--online` adds a vs mode played over the internet: "Play online" makes a room, with a five-letter code and a link to send a friend, and the two of you play live, each on your own device. Fast games feel instant because each player's game plays the match itself and quietly corrects when the other player's presses arrive (rollback, as online fighting games do); a small server passes the presses between you, plays the match too, and decides who won, so nobody wins by changing their copy. If someone's connection drops, the match pauses while they come back; away for 30 seconds, and the other player wins. While gamegen makes and tests the game, the server runs on your computer; it goes online when you publish.

The server runs on Cloudflare, whether the game is on GitHub Pages or Cloudflare Pages, at a free `workers.dev` address. You need a Cloudflare account (free: sign up at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up)) and, in your `.env`, your account ID (as above) and its own API token, for anything your games run on a server (online play now; chat or shared scores later would add a permission to this same token, never a new one):

```
CLOUDFLARE_WORKERS_TOKEN=...
CLOUDFLARE_ACCOUNT_ID=...
```

For the token, in the Cloudflare dashboard go to My Profile, then API Tokens, Create Token, and Start from scratch; choose Start with an Account policy, include your account, and give it one permission, Workers Scripts: Edit. The first time, gamegen asks you to pick your account's `workers.dev` name (your online games' servers are at `<game>.<that name>.workers.dev`).

Cloudflare's free plan covers about 200 to 300 three-minute fights a day; past that, online play says it isn't available until the next day, and it never charges you. If a game gets popular, Cloudflare's paid plan ($5 a month) covers about 120 hours of matches a month and then costs under a cent an hour; set a spending limit so it never goes past what you choose (open [your Billing page](https://dash.cloudflare.com/?to=/:account/billing), then Spend Management, and in the Durable Objects row choose Edit the spending limit).

### Reports without a GitHub account

With `--feedback`, players normally finish their report on GitHub, from their own account. Set this up once, and every game you publish files reports itself instead: the player presses Send, and it's an issue in the game's repo, public or private, with a screenshot of the moment. Nobody needs a GitHub account, and nobody leaves the game.

Run `/gamegen --feedback-server` (or publish a game with "Report a bug" and ask for it). The first time, gamegen makes your **reports app** with you:

1. It asks what to call it (it's on every report: "Synaptic Noise Bug Reports", say) and gives you a link.
2. The link opens GitHub with the app already filled in: press **Create GitHub App**.
3. You're shown a code: copy it, and paste it back to gamegen.
4. gamegen gives you a link to install it: choose **All repositories** (or just your games) and **Install**.

That's all. gamegen keeps the app's details on your computer (in `~/.config/gamegen`), where all your games find them. Already have games online? `/gamegen --feedback-server all` switches them over. Whenever you publish, gamegen checks that reports can be filed in that game's repo (without filing one), and tells you what to change if they can't. The app is a GitHub App on your own account with one permission, issues: it can open and label issues in the repos you installed it on, and can't touch code or settings. Reports show as filed by the app, under its short name ("synaptic-noise-bug-reports [bot]"). There's no extra account to make and nothing that expires.

The reports go through one small server in your Cloudflare account (free), shared by all your games, which holds the app's key, so it's never in a game. It needs the Cloudflare key from [Online play](#online-play) (`CLOUDFLARE_WORKERS_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`). It files only in your games' own repos (each game you publish with it is added), at most 5 reports a minute from one place, and adds the `bug` and `player-report` labels. Anyone can still send one (that's the point): if spam ever comes, suspend the app in your GitHub settings (Settings, Applications, your app, Suspend), and every game's reports stop at once.

Reports are anonymous, so there's no one to reply to, and `--fix` asks before fixing one, as for any issue someone else filed. In a private repo, the player can't open the issue, so the form just thanks them.

## What you get

```
your-game/
  game/                    the game itself
  design/                  the design, review notes, asset list with costs, and every play-test screenshot
  media/screenshots/       the best screenshots, for the README
  media/github-social.png  the picture shown when someone shares the game's GitHub page
  README.md                a README for your game, with screenshots and how to play (and how it was made, with --making-of)
```

gamegen makes the game right where you run it if the folder is empty, or in a new folder named after the game if it isn't. It never overwrites your files.

While you work on a game, its name shows above the prompt (🎮 Hoard Hopper), so you always know which one you're on. Click `[-]` beside it to fold it away.

Web games save your progress, come with link-preview images for sharing (for the game and for its GitHub repo), and are ready to put online with `/gamegen --publish`. Once published, players can install your game as an app on their phone and play it offline.

### Playing it

When gamegen finishes a web game, say "start it" and it gives you a link like `http://localhost:8000` to click. (For a game made in an engine, it tells you how to open it there instead.)

Or start it yourself, any time. Browsers won't run a game you open by double-clicking the file, so it needs a tiny local web server:

```
cd your-game/game
python3 -m http.server 8000
```

then open http://localhost:8000.

Working in a [dev container](https://github.com/zeveck/devcontainer-plus)? VS Code forwards the link to your computer (if it doesn't open, the Ports tab shows where it went). With `dc`, first run `dc forward 8000` in the project folder on your computer (add `--network` to try it on your phone over Wi-Fi).

## Install

In Claude Code:

```
/plugin install gamegen --marketplace zeveck/gamegen
```

That installs gamegen and the six plugins it uses for art, sound, 3D and clay models. Run `/reload-plugins` (or restart Claude Code), and `/gamegen` is ready.

**Had it installed as `gg`?** gamegen's plugin used to be called `gg`. After updating the gamegen marketplace, run the install command above once to switch over; your settings and its plugins carry across.

**Keep it up to date.** Turn on auto-update for the gamegen marketplace, so gamegen and its plugins stay current: `/plugin` → Marketplaces → gamegen → Enable auto-update. Updating gamegen by itself (`claude plugin update gamegen@gamegen`) doesn't update the plugins it uses. Each time you make or change a game, gamegen checks, and if any of them is behind, it tells you the command that updates it.

**To remove it,** with the plugins it brought along:

```
claude plugin uninstall gamegen@gamegen --prune
```

Already installed imagegen2, anim8gen, audiogen, nanogen, meshgen or claygen on their own? Remove those first, so you don't end up with two copies of each:

```
/plugin uninstall imagegen2@imagegen2
```

(and the same for any of the others you have).

You'll also need [Node.js](https://nodejs.org/) and Python 3, which the art and sound plugins use. gamegen tests your game in a real browser with `playwright-cli`, which comes with the [devcontainer-plus](https://github.com/zeveck/devcontainer-plus) dev container; without it, gamegen tries Playwright, and if that's not possible either, it tells you the game wasn't play-tested in a browser.

### Your API keys

The plugins make art and sound with online services, so they need your keys. You get them from each service's website: [OpenAI](https://platform.openai.com/), [Google AI Studio](https://aistudio.google.com/) and [ElevenLabs](https://elevenlabs.io/). Put them in a `.env` file in the folder where you'll make your games (and keep that file out of git):

```
OPENAI_API_KEY=...       # imagegen2 and anim8gen
GEMINI_API_KEY=...       # nanogen
ELEVENLABS_API_KEY=...   # audiogen
MESHY_API_KEY=...        # meshgen, only for 3D games
```

The Meshy key is only needed for 3D games (`--3d`); stop-motion games (`--stop-motion`) don't need it, since claygen sculpts its clay models without any service. Get it at [meshy.ai](https://www.meshy.ai) under Settings > API; Meshy's API needs a paid plan.

Before it starts, gamegen tries each key with a free request. If one is missing or doesn't work, it stops right away, before spending anything, and tells you how to fix it. No `.env` yet? gamegen makes one for you, with links to where you get each key, and keeps it out of git: just paste your keys in and run your command again.

Don't have all three? Say what to do without one in your description: "no music" or "no sound" skips ElevenLabs, "only use OpenAI for the art" skips Gemini, and `--budget 0` needs no keys at all (everything is drawn and made in code).

## What it uses

gamegen does the planning, building and testing itself, and uses companion plugins for the art, sound, 3D and clay models:

| Plugin | What it makes |
|---|---|
| [nanogen](https://github.com/zeveck/nanogen) | Backgrounds, scenery, tiles, items (Google Gemini) |
| [imagegen2](https://github.com/zeveck/imagegen2) | Characters and sprites with clean transparent edges, icons (OpenAI GPT Image) |
| [anim8gen](https://github.com/zeveck/anim8gen) | Character animations: running, jumping, idling, attacking |
| [audiogen](https://github.com/zeveck/audiogen) | Music and sound effects (ElevenLabs) |
| [meshgen](https://github.com/zeveck/meshgen) | 3D models and animated 3D characters, for 3D games (Meshy) |
| [claygen](https://github.com/zeveck/claygen) | Clay models and characters, sculpted in code and animated like stop-motion puppets, for stop-motion games (no key needed) |

## How it works

1. **Check.** gamegen makes sure your keys and tools work.
2. **Brief.** It reads your description, looks up any style references, and writes a one-page creative brief.
3. **Design.** It writes a full game design: the core idea, controls for every platform, levels and difficulty, art and audio direction, every asset it'll need, and what to cut if things get tight.
4. **Review.** Three review agents read the design independently: a **player** who wants it to be fun, a **builder** who looks for everything that could go wrong, and an **art and sound director** who makes sure it'll look and sound like one game. A fourth agent fixes the design based on what they found. This repeats for a couple of rounds.
5. **Art, animation and sound.** It makes the main character first, so everything else can match it, then the rest: backgrounds, items, animations, music and sound effects. It looks at every image and redoes the ones that aren't right, and keeps track of the cost.
6. **Build.** It builds the game in stages, playing each one: first the core idea with simple shapes (to make sure it's fun), then the art and sound, the levels, the menus and phone controls, and finally the polish.
7. **Play-test.** It plays the game in a real browser at desktop and phone sizes: every screen and every level, start to finish, checking for errors, sound, saving and offline play. It opens everything every button opens, reads the words on every screen, and films the game loading to catch anything that flickers.
8. **Final review.** A **playtester** and a **bug hunter** go over the finished game, and gamegen fixes what they find.
9. **Polish pass.** A fresh reviewer who didn't build the game goes over every screen at every size with a checklist of what players notice first: stray code showing as text, a word left alone on a line, text that's cut off, messages covering the action, a title that flickers as it loads. gamegen fixes all of it.
10. **Wrap up.** It makes the link-preview images (one for the game, one for its GitHub page), writes your game's README, and tells you how to play it.

## Costs

You set the limit with `--budget` (default $20), and gamegen keeps a running total in `design/ASSETS.md`. Most of the money goes to images and music, so a bigger game with more art costs more. gamegen tells you its estimate before it makes anything; run with `--plan-only` to see it before deciding. The services' own prices apply, so check your accounts with each one.

gamegen also uses your Claude Code usage while it works, which for a whole game is a fair amount.

## Tips

- **Describe as much as you like.** A sentence works; a paragraph about the look, the mechanics and the feel works better. Bloom Hop's request below was a paragraph, and the game has every idea in it.
- **Say what makes it fun.** "A platformer" is fine; "a platformer where you can only jump while the music is playing" is better.
- **Name the feel you want.** A game, a film, an era ("like an old Game Boy game"), a mood ("cozy", "frantic").
- **Say how big, if you like.** gamegen sizes the game from your description and tells you what it picked; `--scope small` or `large` sets it. You can always add more with `--change`.
- **Look at the design first** with `--plan-only` when you have strong opinions.
- **Keep your keys in `.env`** and that file out of git.
- **Style references inspire, they don't copy.** A link or a game's name sets the mood, look and feel; gamegen always makes original characters, art, music and names.

## Examples

Every game below was made by gamegen from the request shown with it, then play-tested. Click a picture to play.

### Bloom Hop

[![A cleared pond in full bloom](https://raw.githubusercontent.com/zeveck/bloom-hop/main/media/screenshots/bloom.png)](https://bloomhop.synapticnoise.com)

A cozy frog puzzle on a lily pond: hop every pad before it sinks, eat every fly, flick beetles away with your tongue, ride turtles before they dive, and catch gifts from friendly koi. Twelve ponds that are always beatable (each one is built by walking a frog through it, then checked again by a solver), 150 more in Wild Pond, a song for each time of day, and a pond that bursts into bloom every time you clear it.

**[▶ Play Bloom Hop](https://bloomhop.synapticnoise.com)** · [How it was made](https://github.com/zeveck/bloom-hop#how-it-was-made)

<details>
<summary>The request</summary>

> /gg:gamegen Make an overhead puzzle game in which you're a frog hopping from lilipad to lilipad and each one can only handle so many hops before it sinks and the goal is to hop on every lilipad, perhaps each one has a fly on it or something, and there's music and maybe a dozen level that get harder as you go. They can be generated, but, should always be possible to beat. You could also use your tongue to nudge enemies or something. There could also be turtle pads that surface and sink or fish that come up and give you power ups. When you hop to every lilipad flowers around the level all bloom and you celebrate before moving on.

</details>

### Porchlight

[![Trick-or-treating on a moonlit street of houses with glowing jack-o'-lanterns](https://raw.githubusercontent.com/zeveck/porchlight/main/media/screenshots/night.png)](https://porchlight.synapticnoise.com)

A cozy pixel-art Halloween puzzle: every house with a pumpkin loves one costume, so read the clues, bribe other kids with candy to swap outfits, and light every jack-o'-lantern. A brand new town every night, fifty costumes that each have a power, and when the last jack is lit, the whole town comes out to dance with you.

**[▶ Play Porchlight](https://porchlight.synapticnoise.com)** · [How it was made](https://github.com/zeveck/porchlight#how-it-was-made)

<details>
<summary>The request</summary>

> /gg:gamegen I want a game about Halloween in which you select from a small collection of costumes and go trick or treating around a large down, probably pixely, maybe 3/4 overhead view. The town should have dozens of houses. Each house likes a given costume more/less and you get more/better candy the more they like your costume. A bunch of other kids are also trick-or-treating. You can bribe other kids to swap costumes if you have enough candy, and once you gain a costume its in your initial set next time you play. Costumes have powers and some costumes cost more than othes. There should probably be like 50 total costumes, though maybe any given run of the game only includes 20-50 with more as levels get harder. Costumes can repeat a bit, maybe with color swaps in a given run. Not every house has candy every game. The streets should probably layout differently each game. Any house with candy has a pumpkin in the yard, and once you trick-or-treat there with the costume that house likes best, it becomes a jack-o-lantern so you know, and you get that jack-o-lantern in your jack collection. For a given run you can solve it by properly matching up enough houses. In early runs you may only need 10, but as you do better there are more. More houses offer candy on future runs, but you need more jack-o-lanterns to solve that board. it's fundamentally a puzzle game in which you're trying to match the costume to the house while keeping the most candy and there should always be the right costumes on the board to fulfill enough houses and you can always get more candy by re-trick-or-treating a house after a while, so you can always solve a board, but it gets harder as there are more kids and you need more houses. There should be music and effects and some costumes should have fun powers. Once you've gotten a house's jack-o-lantern instead of having a pumpkin it starts with that jack, just not lit yet, and if you go near it it'll let you just switch to the right costume, so you don't have to resolve every house every time if you don't want. In the final run you use every costume and match it to the right house and all the kids dance with you Thriller style and you all share the massive candy haul or something.

</details>

### Sim Shire

[![A busy shire village of burrows, farms and a river, with a dragon among the folk](https://raw.githubusercontent.com/zeveck/simshire/main/media/screenshots/village.png)](https://simshire.synapticnoise.com)

A cozy village builder in the spirit of SimCity, set in a Hobbit-like shire: arrange burrows, halls, farms, orchards and bridges so halflings, dwarves, elves, trolls, goblins and finally a dragon all live happily side by side, then gather for a lantern-lit festival with fireworks.

**[▶ Play Sim Shire](https://simshire.synapticnoise.com)** · [How it was made](https://github.com/zeveck/simshire#how-it-was-made)

<details>
<summary>The request</summary>

> /gg:gamegen I want a game called Sim Shire that harkens to games like SimCity or Civ but in which you're building a shire evocing The Hobbit and such. Your goal is to build a large, peaceful settlement in which lots of different fantasy races live together. there are elements of balancing different desires and tensions to avoid conflict and maximize communal happiness and chill. Levels get harder by having you try to have a wider range of fantasy creates/races live together. even monsters/dragons should be able to live peacfull if it's all well arranged. You get food, build houses, commmunity structures, bridges, orchads, whatever, and in the final level you win by including every face/creature in one large happy community and they come together for a party with fireworks and such. it's friendly fun.

</details>

### Pomegranate Panic 2

<a href="https://pomegranatepanic2.synapticnoise.com"><img src="https://raw.githubusercontent.com/zeveck/pomegranatepanic2/main/media/screenshots/hades-rises.png" alt="Hades rising from the flames beneath a tumbling pomegranate" width="300"></a>

A sequel, made by pointing gamegen at the original game and its code: slap marble ramps into thin air to keep a pomegranate bouncing down through the underworld, grab Persephone's six stolen seeds, then bounce off Hades' face, again and again as he gets angrier, until he lets her go. With music that speeds up as you go, boss music, and a Hall of Heroes high-score table.

**[▶ Play Pomegranate Panic 2](https://pomegranatepanic2.synapticnoise.com)** · [How it was made](https://github.com/zeveck/pomegranatepanic2#how-it-was-made)

<details>
<summary>The request</summary>

> /gg:gamegen We want to make Pomegranate Panic 2. It's based on https://pomegranatepanic.synapticnoise.com/. https://github.com/zeveck/pomegranatepanic. We want the same basic game idea, but with better graphics and sound fx and there should maybe be a tiny cooldown if you spam placement too fast. Also, if you get all 6 pomegranite seeds you should get to "fight" Hades. My idea there is that a Hades face will come up and fill the bottom of the screen and you just let yourself bounce off him, which throws you back up, and Hades vanishes for a bit then comes back, and gets angrier each time, and you do that enough times to defeat him and free Persephone or something. The music should probably get faster as the game does and there should be boss music. There should probably be the ability to capture your high score locally if you want and you're above a certain reasonably high threshold. Maybe it keeps top 5 with initials after you clear 10000 points or something. High score would probably care how many seeds you had and whether you beat hades.

</details>

### Hoard Hopper

[![Hoard Hopper's title screen](https://raw.githubusercontent.com/zeveck/hoardhopper/main/media/screenshots/title.png)](https://hoardhopper.synapticnoise.com)

Hoard Hopper came just before gamegen: a dragon platformer made from a single request with the same four plugins, with four scrolling caves, animated characters, a theme for each cave, and a pile of treasure that grows every time you play. gamegen packages up how it was made, so every game gets the same care: a reviewed design, consistent art, real music, and a full play-test before it's called done.

**[▶ Play Hoard Hopper](https://hoardhopper.synapticnoise.com)** · [How it was made](https://github.com/zeveck/hoardhopper#how-it-was-made)

## Development

Run the tests with `node --test`. The plugin lives in `skills/`: the skill itself is `skills/gamegen/SKILL.md`, with the detail for each step in `skills/gamegen/references/`. See [CLAUDE.md](CLAUDE.md) for working on gamegen itself.

## License

MIT. See [LICENSE](LICENSE).
