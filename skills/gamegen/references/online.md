# Online play (`--online`)

Read this when the game has online play: with `--online`, or when the
request asks for it in words ("play against a friend online", "a vs mode
over the internet"). Write `Online: yes` in the settings in
`design/STATUS.md`, so `--change` and `--continue` keep it. On a finished
game, `--online` alone is a change (change.md): add it.

The aim: one player presses "Play online", gets a five-letter room code and
a link, and sends it to a friend; the friend opens the link (or types the
code), and they play a live match against each other, each on their own
computer or phone, anywhere. The game still works alone: online is one more
way to play, never the only one.

## What it covers, for now

- **Two players**, a match at a time, by room code or link. No queue for
  strangers, no more than two players, no chat, no names typed in (nothing
  to moderate): the players are "You" and the other one's side ("Red",
  "Player 2", or the fighter they picked).
- **Fast games**, played in real time: fighting games first, and others that
  play the same way (a duel, a race, a sports game for two). They use
  rollback: read `references/online-rollback.md` too, before the design.
- **Turn-based games aren't covered yet** (chess, cards, a puzzle duel):
  say so plainly ("online play for turn-based games isn't something gamegen
  can do yet"), and offer to make the game without it, or with two players
  on one device.
- **Web games** (and only once published, for anyone but you: see
  "Publishing it"). Not engine targets, and not yet the desktop apps
  `--package` makes.

## How it works

- **The rules are one file, `game/rules.js`,** used by the game and by the
  server alike: the match itself, with no drawing, no sound and no browser
  (online-rollback.md says what it holds). The game draws what it says.
- **Players send only their presses.** Each player's game plays the match
  itself, at once; the server passes each one's presses to the other, plays
  the match too from the presses it has, and decides who won. It compares
  the three copies every second: a copy that's been changed (or a bug that
  makes two copies differ) ends the match, so editing a copy can't win one.
- **The server is a Cloudflare Worker,** with one small room object (a
  Durable Object) per room code, at its free `workers.dev` address
  (`https://<game>.<their subdomain>.workers.dev`), whatever hosts the game:
  GitHub Pages or Cloudflare Pages, and the DNS stays where it is. While the
  game is being made, the same server runs on this machine: no account, no
  keys, no cost until it's published.
- **gamegen's own files, copied unchanged:** from
  `${CLAUDE_SKILL_DIR}/templates/online/`, `netplay.js` goes in `game/` (the
  game's side: the room, the presses, rollback, rejoining); `worker.js` and
  `wrangler.jsonc` go in `server/` (beside `game/`, at the project's root).
  Never edit them for one game: a problem in one is a gamegen bug. The game
  supplies only `game/rules.js` (and anything it imports, kept in
  `game/rules/`), and its own screens.

## The design

An **Online** section in the design:

- How the online match goes: the same match as the local one (rounds, the
  timer, picking a fighter), and anything left out online (no pausing:
  Esc or the pause button opens "Leave the match?" over the fight, which
  carries on behind it).
- What each player picks before it starts (a fighter, a color), sent to the
  server and checked there (`checkPick` in the rules).
- The online screens (below), in the game's own style, with where each
  sits at every targeted size.
- That the rules can be shared: online-rollback.md's checklist, which the
  design review checks (a design that can't meet it is a plan that can't be
  built).

## The online screens

From the title screen, "Play online" opens:

- **Make a room:** connects (a short "Connecting…"), then shows the code
  large (five letters, no vowels, no look-alikes: `BCDFGHJKLMNPQRSTVWXZ`),
  a "Copy link" button (and "Share" on phones, the share sheet, when
  `navigator.share` exists), and "Waiting for your friend…". The link is
  the game's address with `?room=<code>`.
- **Join a room:** a box for the code that takes lower case, spaces and
  pasted links, with an on-screen letter pad on touch screens. Opening a
  link with `?room=` goes straight to joining that room (after the first
  tap, for sound), and removes `?room=` from the address bar
  (`history.replaceState`). On a device the game can't be played on
  (`otherDevices.wrong(kind)`, web-target.md), it doesn't join, which would
  use up the friend's place: show the notice, with `invite: true`, before
  changing the address.
- **Picking** (a fighter, if the game has picks): each player picks while
  waiting or once the other joins, and sees "<them> is picking…"
  (`np.peer.here`, and not yet `ready`) until they have; `np.ready(pick)`
  when this player has picked (`np.ready()` in a game with no picks). The
  match starts when both are ready.
- **During the match:** a small connection meter in a corner, green when
  `np.quality` is `good`, amber with "Slow connection" when `slow`. When the
  other player drops: the match pauses for both, with "Waiting for <them>
  to come back… 30", counting down. When it's this player whose connection
  dropped: "Reconnecting…" (netplay.js tries by itself, for about 30
  seconds; if it gives up, `error` with `lost`: "Lost the
  connection", and back to the title).
- **The result,** with why: won, or "<them> left" (a forfeit: the one who
  stayed wins), "The match ran too long" (timeout), "Your games stopped
  matching, so the match was ended" (desync), "The match was interrupted"
  (the server restarted, or a forfeit with no winner: neither came back). Then "Rematch" (both must press it; show "<them>
  wants a rematch" when they do; a game with picks lets each pick again
  first) and "Leave". Once `np.peer.left`, say "<them> left" and take
  Rematch away. A player who comes back after the match ended
  without them (a phone left in another app) is shown this result too.
- **When it can't connect,** say why, in words, and offer a way back to the
  title: the server can't be reached ("Online play isn't available right
  now; try again later. You can still play on your own."), the room is
  full, the code isn't a room (or has closed: "Check the code, or make a
  new room"), the match is over, too many new rooms at once ("busy": "Try
  again in a minute"), or the game is out of date ("update": "A new version
  of the game is out: reload to play online", with a Reload button. With
  gamegen's `pwa.js` a plain reload serves the old copy again: the button
  calls `await gamePwa.check()`, then `gamePwa.restart()`, and reloads only
  if that returns false).
- **Back after a reload:** if the page loads during a match (netplay.js
  keeps the room in `sessionStorage`), `np.rejoin()` goes straight back in.
- **A tab closed by mistake:** the same browser opening the link again gets
  its place back (`np.join()` sees to it), and the match may resume: `start`
  comes with `resumed: true`. A place belongs to one tab: another one that
  tries it gets `error` with `elsewhere` ("You're already playing in another
  tab").
- **Off sending the link:** nothing starts while either page is hidden
  (`np.peer.here` is false then). When the friend arrives, change the
  hidden page's title and play a sound, so its player comes back.

**Leaving takes a deliberate press** (holding something other than attack,
or a question attack can't answer) on every online screen, the results and "Waiting for…" too:
players mash, and the attack buttons are often Confirm and Back.

Every online screen works with the game's keys, touch, and a controller if
it has one, and has a way back. The tab hidden or the phone switched to
another app for more than 3 seconds counts as gone: the 30 seconds start
(say so in the README). With both gone, the server keeps the match for two
minutes (an open page that lost its connection still gives up after about
30 seconds); when one comes back, the other gets 30 seconds from then (once:
after that, what was left). A new `gone` says how many `seconds`: count from
the latest one.

## Building it

1. Copy the templates (above). In `server/wrangler.jsonc`, `WORKER_NAME`
   becomes the game's slug (the repo's name, step 1.5 of publish.md) and
   `GAME_ORIGINS` stays as it is until publishing.
2. Write `game/rules.js` (online-rollback.md), and make the local game use
   it too, so there's one copy of the rules.
3. The game's side:

   ```js
   import { Netplay, serverAddress } from './netplay.js';
   import rules from './rules.js';
   const SERVER = 'ONLINE_SERVER'; // filled in when published (online.md)
   const np = new Netplay({ server: serverAddress(SERVER), rules });
   np.on('room', ({ code }) => …).on('start', …).on('gone', ({ seconds }) => …)
     .on('back', …).on('end', ({ winner, why, you, repeat }) => …).on('again', …)
     .on('peer', ({ here, ready, left }) => …) // the other player (also np.peer)
     .on('lost', …).on('error', ({ why }) => …).on('quality', ({ quality }) => …);
   await np.create();            // or np.join(code), or np.rejoin()
   np.ready(pick);               // once picked; np.rematch(pick) after a match
   // In the fixed 60-a-second update, while np.status is 'playing' or 'paused':
   np.tick(myButtons());         // returns false when it held this frame
   // np.takeConfirmed(): for what mustn't be taken back (online-rollback.md)
   draw(np.state); for (const e of np.takeEvents()) playSound(e);
   ```

   `serverAddress` uses `?server=` when given, then the local server
   (`http://127.0.0.1:8787`) when the game is served from this machine, then
   the published one; with none filled in, online play answers
   `unreachable` and the rest of the game runs. `np.you` is 0 or 1; `winner` is 0, 1, `'draw'` or
   `null` (no result: a desync, a timeout, an interruption, or both gone);
   for a win, `frame` is the frame it was decided on. Show the result on
   `end`, not from the game's own copy (it may run a few frames past).
   After a match the room stays saved, so a reload can still rematch: it
   gets `end` again, with `repeat: true` (don't count the win twice). A
   connection lost on the results comes back quietly by itself.
   `np.peer` is the other player, in every state: `here`, `ready` (wanting
   a rematch, after a match) and `left` for good, each `null` when an older
   server hasn't said.
   `np.leave()` on "Leave", and when the player goes back to the title: a
   match ends at once and the other player wins; before one, the place is
   free for whoever opens the link.
4. **The debug hook** adds `online: () => ({ status: np.status, code:
   np.code, you: np.you, frame: np.frame, ping: np.ping, quality:
   np.quality })` to `window.__game`.

## Adding it to a finished game

`--online` on a finished game is a change (change.md), with a design review
round on its Online section. The new part is moving the match into
`rules.js`, and how big that is depends on the game, so look first:

1. **Measure the job,** against online-rollback.md's checklist: where the
   match's logic lives, whether it steps at a fixed rate or by elapsed
   time, whether it uses fractions, `Math.random()` or clocks, and what it
   keeps outside a plain state (objects with methods, timers, the drawing
   code's own positions). A match that's already one plain state stepped
   60 times a second is a small job; one spread through drawing code with
   time-based movement is a rewrite of the match. Say which in an update,
   with the reason, before starting.
2. **Keep the game playing as it does.** The controls stay as they are.
   Speeds, jumps, reach and hitboxes keep their values, in whole units at
   a scale that holds them exactly (1/16 pixel, say); time-based movement
   becomes its per-frame amount at 60 a second. For a fighting game, write
   down each move's frames before (startup, active, recovery, hit stun)
   and check they're the same after. The local modes then use `rules.js`
   too, and the game's recorded solutions or replays must still pass
   (change.md's last row: it can alter how the whole game plays).
3. **Then add the online screens and the server,** as above.

A published game gets its server the next time it's published: the report
ends with "Run `/gamegen --publish` to put this version online", and
"Publishing it" below adds the server then.

## The server's limits

In `worker.js`, so a popular game stays within Cloudflare's free plan and
nobody can run up its use:

- Two players a room; a third is told it's full. A room nobody's playing in
  closes after 10 minutes; a match ends after 30 minutes at most.
- Messages are small and few: at most 4,096 characters, holding at most 6
  seconds of presses, and 200 in two seconds, per player (more closes that
  player's connection). Presses are
  sent a few frames at a time, only with changes.
- A player's presses can't run more than 3 seconds ahead of the match's
  clock, and only whole numbers in the rules' range (0 to 255, or more with
  `inputBits`).
- Ten new rooms a minute from one address (Cloudflare's rate-limit
  binding). It's loose (counted per Cloudflare location, and it catches up
  after a burst: in the live test, 40 rooms in a few seconds saw 1
  refused), so it slows a flood rather than stopping it: an unused room
  costs almost nothing and closes itself, and on a paid plan the spending
  limit is the real cap.
- Only the game's own pages (its addresses, set when publishing, and any
  page on `localhost` or `127.0.0.1`, for testing) may connect from a
  browser. A program can pretend otherwise: this only stops other websites
  using the server.

**What the free plan allows** (Cloudflare's docs, December 2026): each day,
100,000 requests to the Worker, and for the room objects 100,000 requests
and 13,000 GB-s of running time; incoming messages count 20 to one. A
live match keeps its room running, and its two players send 15 to 25
messages a second each (the bots print it), so the requests run out first:
roughly 10 to 15 hours of matches a day, 200 to 300 three-minute fights.
Past a limit the server refuses (the game says online play isn't available
right now) until it resets at midnight UTC; the free plan never charges.
Their paid plan ($5 a month) includes about 120 match-hours a month, then
under a cent an hour, and has a spending limit that stops it at an amount
they choose: the README says so, for a game that gets popular.

## Play-testing it

As well as the usual play-test (playtest-guide.md):

1. **The server, on this machine,** in the background for the whole
   play-test, from `server/`:

   ```bash
   npx --yes wrangler@4.176.0 dev --port 8787 --ip 127.0.0.1
   ```

   Stop it with the background task controls when done. It reloads by
   itself when `worker.js` or the rules change.
2. **The bots, headless:** `node ${CLAUDE_SKILL_DIR}/scripts/online-bots.mjs
   game` plays whole matches through the real server with random presses,
   and checks a rematch, a dropped connection that comes back, a reload
   mid-match, a hidden tab, both players away at once, one whose presses stop, one who leaves (the other wins at once),
   who's in the room and ready, a tab closed and opened again, a duplicated
   one, a changed copy (caught), a full room, a wrong code, an old version
   and bad presses. Every check must pass; a desync names
   whose copy disagreed, and is a bug in the rules (online-rollback.md,
   "When copies disagree"). `--test play --matches 8 --parallel 4` for more
   matches.
3. **With lag:** `node ${CLAUDE_SKILL_DIR}/scripts/lag-proxy.mjs --delay 60
   --jitter 30` (in the background) passes everything to the server late,
   each way; point the bots at it (`--server ws://127.0.0.1:8788`). The
   bots print each player's replays (how many, and the deepest) and frames
   held: at 60 ms each way, held frames stay under 2% of the match. Try
   `--spike 300` too (a phone on a busy network): the match carries on.
4. **Two players in the browser:** one `playwright-cli` session (one
   browser, for the machine's memory), two tabs: make a room in the first
   tab, `tab-new` with the link, join, and play a whole match with real key
   presses in both (`tab-select` between them; each tab's sessionStorage is
   its own). Playwright keeps both tabs visible, so this never tests a
   hidden one: the bots' `hide` does. Then through the lag proxy (`?server=http://127.0.0.1:8788`):
   play it, and look at screenshots of a replay as it happens (the other
   fighter snaps to where they really are; never the whole screen jumping).
   Open every online screen above at each targeted size, including every
   reason it can't connect (stop the server for "not available").
5. **Phones:** the online screens at phone sizes, the letter pad, and Share.

## Publishing it

The server goes online with the game, as part of `--publish` (publish.md),
after its step 1 checks and before the push. In order:

1. **The key.** `publish.sh online-check <worker>`, where `<worker>` is the
   repo's name. The server needs its own Cloudflare key,
   `CLOUDFLARE_WORKERS_TOKEN` in `.env` (with `CLOUDFLARE_ACCOUNT_ID`, the
   same one as for Cloudflare Pages), only for games that run a server. If it's
   missing or refused, say so and where it comes from (README.md, "Online
   play"; no Cloudflare account yet? it's free:
   https://dash.cloudflare.com/sign-up), and stop: a game whose online play
   can't work isn't published until they have it, or say to publish
   without it (then "Play online" says it isn't available, and the report
   says so).
   This is the one key for everything a game runs on a server: anything
   later (chat, shared scores, saves across devices) adds a permission to
   it, never a key of its own.
2. **The account's workers.dev name.** `online-check` prints
   `subdomain: none` when the account hasn't chosen one. It's theirs to
   choose, once: it's public, in the server address of every online game
   they publish, and changing it later (in the Cloudflare dashboard) breaks
   those games' online play until they're published again. Ask, with
   `--no-confirm` too, suggesting their GitHub name, then `publish.sh
   online-subdomain <name>` (it never changes one that's set). The address
   is `https://<worker>.<subdomain>.workers.dev`.
3. **The Worker's name.** `publish.sh online-worker <name>`: a name that's
   taken is someone else's Worker in their account (never reuse it: use the
   free one it suggests, and say so), unless the repo already has gamegen's
   `.github/workflows/online.yml`: then it's this game's, being updated.
4. **Confirm** with the rest of the publish (publish.md step 2, or
   "Confirm" for Cloudflare), adding a sentence: "Online play runs on a
   small server in your Cloudflare account, at https://…workers.dev, free
   within Cloudflare's daily limits (a couple of hundred fights a day), and I'll
   store its key as a secret in the repo so GitHub can update it."
5. **Fill in the addresses,** and name the rules (`node
   ${CLAUDE_SKILL_DIR}/scripts/rules-version.mjs game`; a game without a
   `version` in its rules gets one now, online-rollback.md). In `server/wrangler.jsonc`, `name` is the
   Worker's name and `ALLOWED_ORIGINS` the game's addresses, comma-separated
   origins with no path (`https://pp3.synapticnoise.com,https://zeveck.github.io`,
   or the `pages.dev` one). In the game, `ONLINE_SERVER` becomes the
   workers.dev address. Copy
   `${CLAUDE_SKILL_DIR}/templates/online/online.yml` to
   `.github/workflows/online.yml`, with `SERVER_DIR` set to `server` and
   `GAME_DIR` to `game`. `server/` goes in the repo (publish.md step 3.1).
6. **Its secrets,** before the push: `publish.sh online-repo
   <owner>/<repo>`.
7. **Push and watch** both workflows (`--workflow online.yml` as well). The
   first deploy can take a minute to answer. Then `curl -s
   https://<worker>.<subdomain>.workers.dev/` says `ok`, and `online-bots.mjs
   game --server wss://… --test limits` passes against it.
8. **Play it live,** in the browser, at the game's real address: make a room
   in one tab and join it from another, and play a round.

**An update** starts with `publish.sh online-files game server`, which
brings in gamegen's current `netplay.js` and `worker.js` when the game's
are older unedited ones, and `rules-version.mjs` again (step 5). If either
changed something, run the bots (above) before going on. If they were left alone, say so in the report, with why.
The server is deployed again only when `server/`, `game/rules.js`,
`game/rules/` or `game/netplay.js` changed. A deploy ends any match being
played ("The match was interrupted"), and a copy of the game with other
rules is told to reload.

## In the report and README

The README's "Online play" section says how to play with a friend (Play
online, Make a room, send the link), that both need the current version
(the game says when to reload), that a player away for 30 seconds loses
the match, and, for whoever publishes it, the free plan's limits and how to
go paid with a spending limit. The report says it plainly: "Press Play
online, make a room, and send your friend the link."
