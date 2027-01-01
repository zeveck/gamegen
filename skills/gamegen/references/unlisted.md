# Unlisted games (`--unlisted`)

Read this when the request has `--unlisted`, or a game's `design/STATUS.md`
has an `Unlisted:` line.

An unlisted game is online in full (its address, its repo, "Report a bug")
without being featured: it stays out of the gallery, its arcade, its trailers
page and its `sitemap.xml`.

| Given | `design/STATUS.md` says | Where its card goes |
|---|---|---|
| `--unlisted` | `Unlisted: yes` | the plans page, as for any game |
| `--unlisted cousins` | `Unlisted: cousins` | a page of its own on the gallery's site, `/cousins/`, shared with the other games given that name ("A page of its own", below) |
| `--unlisted off` | no line | the gallery, the arcade and the plans page |

**It's remembered.** Every later `--publish` reads the line and keeps the
game where it is, with or without the flag; only `--unlisted off` ends it. A
plain `--unlisted` on a game that has a page keeps it there; another name
moves it to that page. Changing `yes` or the name keeps whatever is in
brackets after it: that's how the game goes back to its old place.

**It isn't private:** anyone with the address can play, and the confirmation
says so. With a plain `--unlisted`, search engines may still show it too. The
game's own link to the gallery on its title screen stays, as for any game.

**Reading the name.** The word after `--unlisted` is the page's name when
nothing but other options follows it (`--unlisted cousins --plan-only`). A
game idea goes first (`/gamegen a frog game --unlisted cousins`); if words
after it could be either, ask. The name becomes lowercase letters, digits and
hyphens ("Our Cousins" gives `our-cousins`).

**Its card on the plans page,** with a plain `--unlisted` (plans.md), matters
more than usual, since nothing else may link to the game: check it has one,
with Play, and add it if not (asking first, as plans.md says). If it can't
have one, say why in the report: no `GAMEGEN_PLANS`, `--plans none`, or no
plan for the game.

## Taking down what's already up

An `Unlisted:` line with nothing after its `yes` or name means nobody has
looked yet for places that show the game, however it came to be unlisted:
this publish, an earlier `--change` with `--unlisted`, or a trailer put on
the trailers page before the game was published. So the next publish looks,
once, in the gallery's repo: its page, `arcade/games.json`,
`trailers/trailers.json` and `sitemap.xml`, and, for a game with a page of
its own, the plans page. With no gallery set, look in the one an earlier
`--gallery` named (the requests in `design/STATUS.md` say). If the game is in
none of them, write "(wasn't listed anywhere)" at the end of the line. If
it's in any, take it out. Ask first, whatever else is being published (not
with `--no-confirm`), naming the places it's in:

> Take Bloom Hop out of your gallery, arcade and trailers page? It stays
> playable at https://bloomhop.example.com, and players keep their saves. It
> won't be private: anyone with the link can play. Go ahead?

Remove its entries (rebuilding the trailers page, video.md), all in one
commit of its own, "Unlist Bloom Hop", with nothing else in it. Leave the
game's own site and repo as they are, and, with a plain `--unlisted`, the
plans page and the game's pages there. Push, check the live pages no longer
show it, and note the commit (its full hash, since a short one can't be
fetched) and its neighbours in the list, so it can go back as it was:

    Unlisted: yes (was in you/my-games until commit <full hash>, 2026-12-30, after Hoard Hopper and before Snake Style)

If they say no, it stays listed: take the `Unlisted` line out again.

## Listing it again (`--unlisted off`)

Take the `Unlisted` line out of `design/STATUS.md`, and:

- If it was in the gallery before, put it back as it was. `git show <that
  commit>` in the gallery's repo has every line that came out (with a shallow
  copy, `git fetch --depth 2 origin <commit>` first; with no commit noted,
  `git fetch --unshallow`, then `git log --grep "^Unlist <Game>"`). Add those
  lines back by hand, since the files may have changed: the same description,
  the same release date, and the same place, between the neighbours it had.
  If one of those is gone, put it beside the other; if both are, by its
  release date among the others. Then bring its address and picture up to
  date if they've changed, and add a trailer made since, to the trailers page
  and the arcade.
- If it never was, add it as a new game (publish.md, step 5), and, if its
  trailer has a page on the plans page, to the trailers page too (video.md).
- If it had a page of its own, undo what that changed ("Leaving a page",
  below).

The confirmation says which: "I'll put Bloom Hop back in your gallery and
arcade, where it was, after Hoard Hopper. Go ahead?"

## A page of its own (`--unlisted <name>`)

`https://<the gallery's address>/<name>/` is a plans page for just the games
given that name: made for the people the games are for, and led to by nothing
else. It works as plans.md says, with `<name>` as the plans folder: the same
cards, statuses and moments (planned, built, published), the same Design,
Art, Walkthrough and Trailer pages beside it, the same "Asking first".
"The plans page is on for the game" is always true here. What's different:

- **`GAMEGEN_PLANS` isn't needed,** and the game never goes on that page. The
  gallery is (`--gallery` or `GAMEGEN_GALLERY`), since the page is on its
  site. With none, say so, and ask whether to publish the game with a plain
  `--unlisted` instead.
- **Every game gets a card,** even one with no plan, or with `--plans none`:
  just without Plan.
- **Plan opens for everyone with the page.** The game's repo is private, and
  the gallery's may be, so Plan never links to GitHub unless that repo is
  public. It opens the readable design page, `<name>/<game-slug>/design/`,
  made from the plan as share-design.md's "What goes in" says if there isn't
  one yet (with the pictures there are: never making new ones for it). One
  button, **Plan**, not Plan and Design. The plan's own files go in
  `<name>/<game-slug>/` only while no repo of the game's holds them.
  **GitHub** is on the card too, as plans.md says, though most people with
  the page can't open it.
- **Its pages' pictures and sound open for everyone too.** Until the game is
  published, they're copied beside each page (no `links` in the art sheet's
  manifest), unless its repo is public. Once it's published, they come from
  its site, as plans.md says.
- **Nothing leads to it:** never a link to it, or its name, on the gallery,
  the arcade, the trailers page, the plans page, `sitemap.xml` or
  `robots.txt` (a line there asking search engines to stay out would tell
  everyone where it is), nor in the game. With a Jekyll gallery, leave its
  `_config.yml` alone.
- **Search engines are asked not to list any of it,** the walkthrough and
  the trailer included. The page's template says so already. Its games' pages
  say so with `"unlisted": true`: in the manifest's `share` (art sheet,
  walkthrough), in the trailer's `page.json`, and `share.py add ...
  --unlisted` for a design page.

**Is the name free?** With the gallery cloned (plans.md, "The gallery repo"),
look at `<name>/`:

- **Nothing there:** it's a new page.
- **One of these pages** (`<meta name="gamegen" content="unlisted">` in its
  `index.html`): the game joins it, at the top.
- **Already this game's page,** but made some other way or locked with a
  password: update the game and its own pages under `<name>/<game-slug>/`,
  leave the page itself alone, and say if its card there needs a change.
- **Anything else** (a game, `plans`, `arcade`, `trailers`, a page made some
  other way, or one locked with a password): never add to it, change it or
  write over it. Say what's there, and ask for another name.

**Starting the page.** Copy `${CLAUDE_SKILL_DIR}/templates/unlisted.html` to
`<name>/index.html`. Its title and the line under it come from the name and
what they've said ("Cousins' games", "Made for the cousins"): give both in
the question that asks before it goes up, so they can put them in their own
words. Then give the page itself a picture for when its link is sent
(plans.md, "How a link to a page looks"): `share.py add <the page's folder>
--unlisted --url <the page's address> --about "<the line>" --name "<the
title>" --picture <the first game's title picture>` (one without the game's
name on it). Later games leave all three as
they are, unless asked.

### The game itself

When it's published (publish.md), with these changes:

- **The repo is private** (step 1.5), whatever `GAMEGEN_REPO` says, unless
  the request itself says public. So is one made early with `--repo`. A
  paid GitHub plan serves the game from a private repo; on a free one,
  `--publish cloudflare` does. **A repo that's already public stays public:**
  never change that. Say in the confirmation that it shows on their GitHub
  profile, and that they can make it private in the repo's settings.
- **A public repo never names the page.** Its README has no link to the page
  or to anything on it (take out the trailer's), and the requests it quotes
  leave out the name after `--unlisted`. Its `design/STATUS.md`, if that goes
  up, says only `Unlisted: a page of its own`, with no addresses on the page:
  find which page it is by looking in the gallery's repo for the unlisted
  page with this game's card. Commit messages don't say it either.
- **"Report a bug"** needs the report server to work for people who can't see
  the repo (feedback.md): publishing adds the repo to it, as usual.
- **Search engines** (step 3.5): `<meta name="robots" content="noindex,
  nofollow, noarchive">` in `game/index.html`, no `sitemap.xml`, and no
  `Sitemap:` line in `robots.txt`. It must not block anything there: a search
  engine has to read the page to see that it shouldn't list it. The canonical
  link and the preview tags stay, so its link still shows a picture.
- **The title screen** (step 3.6) keeps its links, as for any game: the
  `GitHub` one too, with `--making-of`, though the repo is private. The report
  says who can open it (step 6).
- **The gallery** (step 5): the page's card, instead of the gallery and
  arcade. Its Play link, and any picture from the game's address, wait until
  HTTPS works there, as step 5 says of a gallery's.

**The confirmation** has everything in one question, the page's included:

> Bloom Hop will go live at https://bloomhop.example.com, in a new private
> repo, you/bloom-hop. I'll start a new page for it at example.com/cousins,
> called "Cousins' games", with the line "Made for the cousins". Nothing will
> link to that page, and search engines are asked not to list it or the game.
> It isn't private, though: anyone with the address can open it. Go ahead?

For a page that's already there, "I'll add it to Cousins' games, at
example.com/cousins". Say too, when they apply: the gallery's repo is public,
so anyone looking through it can see the page; and, for a new address on
their own domain, that it will show in the public lists of secure addresses,
which the free address (`--publish github.io`) avoids.

**After publishing,** check that Play, Plan and the card's other links open
without signing in (`curl -s -o /dev/null -w '%{http_code}'`; not GitHub, when
the repo is private), that the live
game and page both have the `noindex` line, and each page's shared picture
with `share.py check <address> --unlisted`. The report gives the page's
address first, since that's the link to send, and says that nothing else
leads to it.

### Moving to a page, between pages, or off one

- **From the plans page, or another of these pages:** the game's card and its
  folder move together (`git mv`), in the "Unlist" commit if there is one.
  The pages' old addresses stop working: say so in the confirmation. Give
  each page its new address and `noindex` (rebuild it, or `share.py add`),
  and do what "The game itself" says.
- **Leaving a page** (`--unlisted off`): the card and folder move to the plans
  page, when `GAMEGEN_PLANS` is set and it isn't `--plans none`; otherwise
  they're removed. Rebuild its walkthrough and trailer pages without
  `unlisted`; its design and art pages keep it there (plans.md). Take the robots line out of `game/index.html` too, and give it back
  its `sitemap.xml`. The repo stays private: say so. If the page has no games
  left, say so, and ask whether to take it down.
