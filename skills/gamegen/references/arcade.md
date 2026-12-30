# The arcade (`--arcade`)

One page where someone picks a game from its card, plays it full screen, and
comes back to pick another: with only a controller, or with a keyboard, a
mouse or a finger. It goes at `/arcade` on their gallery's site and plays
each game from its own address, so nothing is built, copied or generated: no
setup check, no keys, no cost. The games themselves are never changed.

| They type | The arcade has |
|---|---|
| `--arcade` | every game in the gallery |
| `--arcade "Bloom Hop, Snake Style"` | those games, in that order |
| `--arcade controller` | the games that can be played with a controller |
| `--arcade keyboard` | the games that can be played with a keyboard |

`--arcade none` isn't one of these: it keeps the game being made or published
out of the arcade (SKILL.md, "The arcade"). Without it, a new game joins an
arcade of every game (or of its kind) when it's published (publish.md, step
5). Making the arcade again with `--arcade`, leave out a game whose own
`design/STATUS.md` says `Arcade: no` or has an `Unlisted:` line, unless they name it,
where its files are at hand; say so. Naming an unlisted game puts it in the
arcade and nowhere else: it stays unlisted in the gallery.

One of these at a time. Names and `controller` or `keyboard` together could
mean several things: ask which.

## 1. The gallery and the games

1. **The gallery** is `--gallery`, otherwise `GAMEGEN_GALLERY`
   (`publish.sh settings`): a GitHub repo they can push to
   (`gh api repos/<repo> --jq .permissions.push`). With none, stop and say
   an arcade needs one, and how to start it: `/gamegen --publish --gallery
   you/my-games` with any finished game. Its address is its Pages address
   (`gh api repos/<repo>/pages --jq .html_url`).
2. **Get a copy** in a temporary folder, not in the current project. A
   gallery's site can hold gigabytes of videos, so fetch only its pages:

   ```bash
   git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/<repo>.git <folder>
   git -C <folder> sparse-checkout set --no-cone '/*.html' '/*.css' '/*.js' '/*.json' '/*.md' '/*.xml' '/arcade/'
   git -C <folder> checkout -q
   ```

   Its own pictures look missing in a local check: that's only the copy.
3. **Read the games** from the page however it shows them (markup, a list, a
   data file), in its order. For each: title, address, picture, its line of
   text, and, where the page has them, its trailer and release date.
4. **Named games:** match names ignoring case, spaces and punctuation. One
   that's an address needn't be in the gallery. If a name matches nothing, or two
   games, say so with the nearest names and ask; with `--no-confirm`, leave
   it out and say so.
5. **What each is played with.** Run

   ```bash
   python3 "${CLAUDE_SKILL_DIR}/scripts/arcade.py" look <address> [...]
   ```

   It reads each game's own page and code, and prints an entry with
   `"controller": false` or `"keyboard": false` where it finds none, and a
   `problem` when the game's host refuses to be shown in a frame (leave that
   game out and say why). The gallery's title and text win over the ones it
   prints. It can be fooled: a game whose `design/STATUS.md` (in its folder
   here, or its repo) says `Gamepad: yes` can be played with a controller,
   and an `unsure` one needs a try.

An `/arcade` already there that isn't gamegen's (no `games.json` with an
`include`) is their own page: ask for another folder name.

## 2. Make it

Copy `templates/arcade/index.html` to `arcade/index.html` in the gallery,
and write `arcade/games.json` beside it:

```json
{
 "include": "all",
 "games": [
  { "title": "Bloom Hop", "url": "https://bloomhop.example.com/",
    "image": "https://bloomhop.example.com/social-card.jpg",
    "text": "Hop every pad, eat every fly, make the pond bloom.",
    "trailer": "/plans/bloom-hop/trailer/trailer.mp4",
    "released": "2026-12-01", "controller": true, "keyboard": true }
 ]
}
```

- `include`: `all`, `controller`, `keyboard` or `named`. Publishing reads it
  to know whether a new game belongs (publish.md, step 5).
- `trailer`: the mp4 itself, not its page. `released` puts a game in "New"
  for 30 days. Leave out what a game doesn't have.
- `controller` and `keyboard`: only `false` matters. The filters for them,
  and "Needs a keyboard" on a card, appear only when some games differ.
- `starsKey`: if the gallery's own page keeps starred games in
  `localStorage` as a list of titles, its key, so the stars match.

In `index.html`, replace `ARCADE_TITLE` ("<gallery's name> Arcade") and
`ARCADE_DESCRIPTION`, and match the gallery: the colors, fonts and title
weight in `:root` (`--bg` fades into `--bg2`: the same color twice for a
plain background), its logo beside the title, its icon, and the canonical link and
preview picture its other pages have. Change nothing else in it: each odd
line in the script is there for a browser that needed it.

**The way in.** Add one link to the arcade on the gallery's page, where its
own links or controls already are (under its heading if it has none), in its
own style, and its address to `sitemap.xml` if there is one. If the page has
a comment or note on how to add a game, add "and to `arcade/games.json`"
(not for `named`, which stays as they chose it).

## 3. Check it

1. `python3 "${CLAUDE_SKILL_DIR}/scripts/arcade.py" check <gallery>/arcade <its address>/arcade/`
   until it says `all fine`: every game opens and allows a frame, every
   picture and trailer loads, nothing is left to fill in.
2. Serve the gallery's folder (`serve.py`) and use the arcade at a desktop
   and a phone size. Look at the arcade and at the gallery's page with its
   new link. Then, in the desktop session:
   - by keyboard: pick a game, play a moment, the browser's Back, pick
     another;
   - with the pretend controller (gamepad.md): the same, with Options
     (button 9) held for a second to come back; a trailer and back, and each
     filter, where there are any. The page and each game's frame get a
     pretend controller of their own there: press Options on the page's, and
     the game's buttons on its frame's (`page.frames()` in `run-code`);
   - as a Windows computer whose browser wrongly claims touch
     (playtest-guide.md, "The other kind of device"): open every game. None
     may start with touch buttons, "turn your phone" or "Made for a
     computer". One that does needs web-target.md's "What's being played
     with decides": offer to fix it, never change it here.

   A 3D game can take a minute to load on a computer with no graphics card.

## 4. Put it online

Say what will change, and ask, as publishing does (not with
`--no-confirm`, or when they've already said to put it online):

> I'll put your arcade at https://example.com/arcade: 12 games, played full
> screen with a controller, a keyboard, a mouse or a finger. Your games page
> gets an "Arcade" link at the top. You can try it first at
> http://localhost:8000/arcade/. Go ahead?

Commit ("The arcade: every game in one place"), push, and wait for the
gallery's Pages build
(`gh api repos/<repo>/pages/builds/latest --jq '.status + " " + .commit'`;
a big site takes several minutes). Then on the live page run the check
again, and open three games and a trailer.

## 5. Tell them

Its address, how many games, and how to come back from one: hold Options
(or Start) on a controller, or the browser's Back. Say, if it applies:

- any game left out, and why;
- "Your games keep separate saves in the arcade", when a game's site isn't
  the gallery's (`mygame.pages.dev` in an arcade at `example.com`): browsers
  keep those apart. Games on the same domain share theirs.
- It needs the internet: the games play from the web.

## Later

- **`--arcade` again** brings the arcade up to date: the current template,
  dressed as before, and the games' entries from the gallery. Keep what the
  person changed in the page themselves: the commits to `arcade/index.html`
  that aren't gamegen's show it (`gh api
  "repos/<repo>/commits?path=arcade/index.html"`). With nothing after it,
  keep the arcade's `include`, and for `named`, its games; a new choice
  after it replaces the old, so say which games would leave. Then check, ask
  and publish as above. If nothing changed, say it's already up to date and
  stop.
- **Publishing a game** updates its entry, or adds it when `include` covers
  it, without being asked (publish.md, step 5).
- A game's trailer, once it's online, goes in its entry (video.md).
