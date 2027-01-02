# The plans page (`GAMEGEN_PLANS`)

Read this when `publish.sh settings` shows an address for `GAMEGEN_PLANS`
(such as `example.com/plans`) and the run doesn't say `--plans none`. It
keeps one page of every game's plans at that address: a card per game,
linking to its plan as files anyone can read or download, so a plan can be
shared, discussed, or picked up on another machine.

**A game with an unlisted page** (`Unlisted: <name>` in its
`design/STATUS.md`) goes on that page instead, with or without
`GAMEGEN_PLANS`: everything here works the same with `<name>` as the plans
folder, except as unlisted.md says ("A page of its own").

The page lives in the gallery repo (`GAMEGEN_GALLERY`), in the folder the
address adds to the gallery's own address (`gh api repos/<gallery>/pages
--jq .html_url`, ignoring `https://` and a trailing `/`): `plans/` for
`example.com/plans` with the gallery at `example.com`, and for
`you.github.io/my-games/plans` with it at `you.github.io/my-games`. If the
address isn't on the gallery's site, is the gallery's own address, or no
gallery is set, say so and carry on. It's a page of its
own: the gallery page never links to it (the plans page links to the
gallery, from the template). Whoever has the address can open it, but
search engines are asked not to list it, or the Design and Art pages on it,
which only it leads to. Keep it, and them, out of `sitemap.xml`, and out of
`robots.txt` too: a search engine that can't read a page can't see that it's
asked not to list it. Trailer and Walkthrough pages can be listed: the
gallery and the trailers page lead to them.

**Treat it as the person's own page, not as going public.** They turned it on
to show their plans to whoever they give the address. So put the plan up
whole: the ending, secrets and bosses, unfinished ideas, open questions, what
the reviewers said and what was turned down. Don't trim, soften or warn about
any of it because the page is on the web. Only two things stay out: what
"What goes up" below lists (keys, prices and the like), and what the person
asks to keep off. People set this up differently: if they say theirs is for
everyone to find, or want something held back, go by that.

It only ever puts up a plan the game already has (its `design/` folder); it
never writes one. A game without one gets "there's no plan for this game".

## When

- At the end of the design, with `--plan-only` or `--share-design`: add the
  game's card (status "Planned"). With `--repo` too, after the repo is made
  (repo.md's last step adds the card).
- At the end of a build (Phase 9): "Built". After `--publish`: "Published",
  with a link to play (an unlisted game too: it may be the only link to it). After `--continue` or `--change` that changed the
  design: update its plan files.

- `--plans` on its own, in a game's folder: add or update just this game's
  card now, and do nothing else (no setup check: nothing is generated). If
  `GAMEGEN_PLANS` isn't set, say so, show the line to add to `.env`
  (`GAMEGEN_PLANS=<your gallery's address>/plans`), and stop.

Never for a game with `--plans none` in its requests; say so once.

## Asking first

It's their page, so before a game's first card, say what will go up
(its name, one line, the mock picture if any, and the files below, or,
for a game whose repo already shows its plan, just the card) and ask,
as publishing does: "Add Bloom Hop's plan to your plans page at …? It
includes your request in your words. Go ahead?" With `--no-confirm`, go
on. Record "Plans page: yes" (or "no", and then never ask again for it) in
`design/STATUS.md`. Updates don't ask.

## The gallery repo

Check it as publish.md step 1.4 does: clone it into `.gamegen/gallery/` if
it isn't there, or `git pull --ff-only` if it is (another computer may have
added plans). If it doesn't exist yet, offer to start it in the same
question (publish.md step 5, "Starting a new gallery"), or skip the plans
page and say why. If they can't push to it, say so and carry on. If it's
private, say so in the question: the cards' links open only for people
with access (not on an unlisted page, whose links open for everyone).

## What goes up

**A game with its own repo holding its `design/` folder** (made with
`--repo`, or published with `--making-of`), public or private, shows its
plan there: its card's Plan links to that folder
(`https://github.com/<owner>/<repo>/tree/main/design`, or where the game
folder is), and nothing is copied. A private repo's link opens only for
people with access, and its readable Design page (below) stays here. Its
`STATUS.md` is in that repo already; that's the only exception to the rule
below.

**A game with no repo yet** has its plan in `<plans folder>/<game-slug>/`:

- Copies of `BRIEF.md`, `GAME_DESIGN.md` and `REVIEW_LOG.md`, cleaned as
  share-design.md's "What goes in" says (no prices or dollar figures, the
  effort instead; no paths, keys or `.env` values; the person's words
  kept), and the mock pictures, if any (`--share-design`'s).
- A short `README.md`: the name, one line, the mock picture, the status, the
  links (the design and art pages below, or their claude.ai links if
  that's where they are; the game, once published), and how
  to build it: "Run `/gamegen --continue <this page's address>`."

Never copy `design/STATUS.md` (it holds costs and settings), `.env`, prices, or
paths on this machine. The credit name only if the person allowed it for
publishing (`publish.sh credit`).

`<plans folder>/index.html` is the page of cards, from
`${CLAUDE_SKILL_DIR}/templates/plans.html` the first time ("<their name>'s
game plans", the credit as for a new gallery; `GALLERY_URL` the gallery's
address). Each card: the mock picture (or the game's social card, once
there is one), name, one line, status, and its links: **Plan** (the game
repo's `design/` folder, or
`https://github.com/<gallery repo>/tree/main/<plans folder>/<game-slug>`;
GitHub shows the README and lets anyone download the files, however the
gallery site is built), **Design**, **Art**, **Walkthrough** and **Trailer** when it has those pages
(below, or their claude.ai links if they're shared there), **Play**
once it's published, and **GitHub**, last, once the game has a repo of its
own: the repo itself (`https://github.com/<owner>/<repo>`), public or
private. A private one opens only for people with access to it, so check it
with `gh repo view <owner>/<repo>`, and say so in the report when its link is
new. A game whose plan is only copied here has no repo, so no GitHub link.
Check each link whenever the card is updated (a
`--publish` without `--making-of` takes `design/` out of a game repo not
made with `--repo`: then the plan is copied as above). Newest first; a game already there gets its card
updated, not a second one. Never change the gallery's own page.

**A plans page made before** v2027.1.1 gets what it lacks whenever a card on
it is updated: the template's `<meta name="robots" ...>` line, in its head;
that line in each Design and Art page here that has none (for an art sheet,
`"unlisted": true` in its manifest's `share` too, so a rebuild keeps it); and a
GitHub link on each card whose Plan opens a game's own repo.

## Design and art pages

With the plans page on for a game, `--share-design page`, `--art-sheet`,
`--walkthrough` and `--trailer` make their pages here instead of on
claude.ai, in `<plans folder>/<game-slug>/design/`, `.../art/`,
`.../walkthrough/` and `.../trailer/`, and its card links them. "On for a game" means `design/STATUS.md` says "Plans
page: yes". If it hasn't been asked yet, ask the question in "Asking first"
now, before anything goes up, naming the page too ("…and its art sheet");
on "no", the page goes to claude.ai as usual. (`--share-design doc` is still a Claude Doc: that's where people
comment.) Their pictures and sound link to the game's own files wherever
someone can reach them, so nothing big is copied:

| The game | Pictures and sound come from |
|---|---|
| Published (its site is public, even from a private repo) | Its site: base `https://<its address>/`, without the game folder's path |
| A public repo, not yet published | `https://raw.githubusercontent.com/<owner>/<repo>/main/` |
| A private repo, not yet published | Pictures: small copies here. Sound: links to `https://github.com/<owner>/<repo>/raw/main/…`, which open for people with access |

For the art sheet, give art-sheet.md's manifest a `links` entry saying so
(`"pictures": "copy"` and `"audio": "links"` for a private repo), build it
as usual, and copy its folder here. The design page's mock pictures are its
web-sized copies, not the full-size originals in `design/mockups/`: linked
from the repo when it's public, otherwise copied. When a game
is published later, rebuild its pages to use its site and remove the
copies. The walkthrough is the exception: its screenshots aren't the
game's files, so its page is always copied here as the script built it,
`index.html`, `social.jpg`, `img/` and `fonts/` only (never `shots/` or the `.json`
files), and kept when the game is published. So is the trailer's page:
its `index.html`, the mp4, `poster.jpg` and `fonts/`, as video.py built
it.

## How a link to a page looks

A page's link gets sent to people, so every page here (design, art,
walkthrough, trailer) shares with a picture, a title and a line about it.
Chat apps and social sites read them from tags in the page, and
`scripts/share.py` makes both: a 1200x630 `social.jpg` beside the page's
`index.html`, and `description`, `og:title`, `og:description`, `og:url`,
`og:image` (its full address, size and alt text) and `twitter:card`.

- **The art sheet and the walkthrough:** give the manifest a `share` entry
  (the page's address here, a line about it, and the picture), and the script
  does it. The trailer's page does it by itself, from its `url` and `about`.
- **The design page,** which is written by hand: once it's in its folder here,
  from the project folder:

  ```bash
  python3 "${CLAUDE_SKILL_DIR}/scripts/share.py" add .gamegen/gallery/<plans folder>/<game-slug>/design \
    --url https://<this site>/<plans folder>/<game-slug>/design/ --about "<one line>" \
    --picture design/mockups/<title picture>.png --name "<Game>" --font <the page's font file> --unlisted
  ```

  A page that loads its font from the web (Google Fonts) has no file to give:
  download the font's `.ttf` or `.woff2` first. Without `--font`, the name is in
  a plain one.

- **The design page and the art sheet ask search engines not to list them:**
  `--unlisted` with `share.py add`, and `"unlisted": true` in the art sheet's
  `share`.

- **The picture:** once the game has its own `game/social-card.jpg`, that one,
  as it is. Before that, the title mock picture (or the best one of the main
  character or a place) with the game's name drawn on it (`name`, in the
  page's font): never a mock of a screen, with its menus and labels. `focus`
  brings the main subject to the middle, and `place` puts the name at the
  `top`, `middle` or `bottom`, wherever it covers least. With no pictures at
  all (`--mockups 0`), use a plain picture in the design's colours with the
  name in the `middle`.
- **Look at it,** and, for a picture made here, at its middle 630x630 alone:
  some apps show only that square, so the name and the main subject must be
  whole inside it. A game's own card is used as it is, even an older one
  whose name is wider than that: don't remake it for this.
- **A replaced picture gets a new address** by itself (`social.jpg?v=...`
  changes with the picture), so apps don't show the old one: run it again
  whenever the picture changes, such as when the game is published.
- **Older pages:** whenever a game's card is updated, look at the pages it
  links here, and run `add` on each one with no `og:image` in its
  `index.html` (or, for a page about to be rebuilt, add `share` to its manifest).

After pushing, once the site has updated, check each page that changed. It loads
the page and its picture from the address in the tags:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/share.py" check https://<this site>/<plans folder>/<game-slug>/design/ --unlisted
```

(`--unlisted` for a Design or Art page: it checks for the search engine line
too.)

## Sending it

If the gallery is a Jekyll site (it has a `_config.yml`), add
`<plans folder>/*/` to its `exclude:` list once, so the plan files are left
to GitHub's own view.
Commit ("Plans: add Bloom Hop", "Plans: Bloom Hop is published"), push, check
the shared pictures (above), and give the plans page's address in the report.
