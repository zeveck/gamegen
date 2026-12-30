# Publishing a game

`--publish` puts a finished web game online with GitHub Pages, at a free
GitHub address or the person's own, and, if they ask for one, adds it to a
gallery of their games. `--publish cloudflare` serves it from Cloudflare Pages
instead, with its code and issues still on GitHub: follow this page with the
changes in "Cloudflare Pages" at the end. Run with `--publish` on a finished game, or at the end of Phase 9
when the request asked for it ("…and publish it").

Whenever this asks the person something, ask in plain words as the last line
of your reply and end your turn to wait for their answer, as SKILL.md says:
never a question tool or a multiple-choice prompt. Their answer may be a
correction in their own words.

The GitHub calls go through `scripts/publish.sh` (run it as
`bash "${CLAUDE_SKILL_DIR}/scripts/publish.sh" <command>`). It prints plain
`label: value` lines; turn them into plain words for the person.

Only web games publish this way. For other targets, say that publishing is for
web games and stop.

## 1. Check, and work out where it goes

Change nothing until the person confirms in step 2. **A game with online
play** (`Online: yes` in `design/STATUS.md`) also puts its server online:
follow "Publishing it" in online.md alongside these steps, on either host.
**A game with "Report a bug"** and a reports app (`publish.sh
feedback-check` says `app:` with anything but `none`; unless `Feedback
server: off`. With no Cloudflare Workers keys it stops at once: then there's
no report server, so links, and don't bring it up), or with `--feedback-server`, or one whose
`<gh-feedback>` has an `endpoint`,
follows "Publishing it" under "Filing reports from the game" in
feedback.md the same way: its checks before the confirmation, its sentence
in it, its deploy in step 3, item 7.
First, two things that stop publishing before anything else:

- **The game must be in `game/`.** Publishing serves only that folder (it's
  what keeps `design/`, notes and everything else offline). If the project
  has no `game/` folder (a game finished in its own layout), say so and
  stop, with the command that moves it: `/gamegen --change move the game
  into game/`.
- **The branch.** Publishing pushes `main`, and the site deploys from it. If
  the project is on another branch (such as `gamegen-finish`, after
  `--finish --in-place`), plan to bring `main` up to it first, and say so
  in the confirmation ("You're on `gamegen-finish`: I'll move `main` up to
  it, then publish."). Only a plain fast-forward
  (`git switch main && git merge --ff-only <branch>`); if `main` has moved
  on since, so they'd need a real merge, say so and stop, whatever
  `--no-confirm` says.

1. **Signed in?** `publish.sh check`. If it fails, tell them how to sign in
   (its message says), and that nothing was changed, then stop.
2. **Already published?** It's an update when the game folder is the root of
   a git repository whose `origin` (or `github`, a remote an earlier publish
   added) is a GitHub repo the person can push to
   (`gh api repos/<owner>/<repo> --jq .permissions.push` says `true`) and that
   has a Pages site gamegen set up: `gh api repos/<owner>/<repo>/pages --jq .build_type`
   says `workflow`, and the local checkout has gamegen's
   `.github/workflows/pages.yml` at its root (gamegen's `templates/web/pages.yml`, as web-target.md describes,
   with its "Stamp service worker" step). Check its visibility and issues too
   (`gh repo view <repo> --json visibility,hasIssuesEnabled`). Then work out the address and the gallery (items 3 and 4 below)
   and follow "Updating a published game".
   **A game on Cloudflare:** if the local checkout has gamegen's
   `.github/workflows/cloudflare.yml` at its root (`templates/web/cloudflare.yml`,
   with its "Stamp service worker" step), the game is published on Cloudflare
   Pages, whatever `--publish` or `GAMEGEN_PUBLISH` say: follow "Updating a game
   on Cloudflare" at the end, never turning on GitHub Pages or adding
   `pages.yml` beside it. If `--publish github` asks for GitHub Pages for it,
   say it's on Cloudflare and gamegen can't move a game between hosts yet,
   and offer to update it there.
   With an `origin` they can push to but no Pages site (and no
   `cloudflare.yml`), publish into that repo (it's already the game's own)
   and skip creating one.
   **A Pages site gamegen didn't set up** (it's built from a branch, or there's
   no gamegen `pages.yml` at the repo's root) is someone's own site, not a
   published game. Say so in the confirmation, plainly ("zeveck/snakez
   already has a website, built from its `gh-pages` branch: publishing would
   replace it with the game."), and ask before switching it to the workflow
   (`publish.sh pages`) and adding `pages.yml`. This is a safety stop, even
   with `--no-confirm`. If they agree, publish into that repo as when it has
   no Pages site; if not, stop, with nothing changed.
   If that repo is private, it stays private: never make a repo
   public unless they ask. GitHub's paid plans publish Pages from a private
   repo (the game is public at its address; the repo and its README stay
   private); if theirs can't, step 4.3 says so. A game with "Report a bug"
   keeps it in a private repo, and the confirmation warns that only people
   with access to the repo can file a report (step 3, item 7), unless it
   has a report server (feedback.md), which files from a private repo too.
   With an `origin` they can't push to, publish as a new repo
   and leave that `origin` alone (add the new one as `github`, and push to
   `github` from then on).
3. **The address.** (`cloudflare` or `github` first in the `--publish` value
   names the host, not the address: GitHub Pages unless it says `cloudflare`,
   or `GAMEGEN_PUBLISH=cloudflare` and it doesn't say `github`.
   `GAMEGEN_PUBLISH` is `github` (the default, also when it isn't set) or
   `cloudflare`; anything else is a mistake: say so (it isn't one gamegen
   knows) and stop, rather than guess. It only chooses where `--publish`
   puts a game, and never publishes on its own. For Cloudflare,
   see "Cloudflare Pages" below.) In order: the `--publish` value; otherwise
   `GAMEGEN_DOMAIN` (`publish.sh settings` reads it); otherwise the free
   GitHub address.
   - `github.io` (or nothing set): `https://<account>.github.io/<repo>/`.
   - A bare domain, like `synapticnoise.com`: `<name>.synapticnoise.com`,
     where `<name>` is the game's name in lowercase letters and digits only
     (`Pomegranate Panic 3` gives `pomegranatepanic3`).
   - A full host, like `pp3.synapticnoise.com`: exactly that.
   For a custom address, run `publish.sh dns <host> <account>` now, so the
   confirmation can say if DNS still needs setting up. If it's missing and
   `GAMEGEN_DNS` is set (`publish.sh settings`), publishing can add the
   record itself: run `publish.sh dns-provider <host>` (read-only) to check
   the provider can manage it. Each provider has its own script
   (`scripts/dns-godaddy.sh` for `GAMEGEN_DNS=godaddy`,
   `scripts/dns-cloudflare.sh` for `GAMEGEN_DNS=cloudflare`).
4. **The gallery.** Only from `--gallery`, otherwise `GAMEGEN_GALLERY`; never
   work it out or search for one. Nothing set, or `none`, means no gallery:
   don't mention galleries at all. (`none` is for this run only; `--unlisted`
   is remembered.) An unlisted game ("Unlisted games", below) isn't added to
   it. Otherwise it names a GitHub repo
   (`zeveck/synapticnoise`):
   - It exists and they can push to it
     (`gh api repos/<repo> --jq .permissions.push`): clone it into
     `.gamegen/gallery/` now (changing nothing yet) and find how it shows
     the games. A new game goes first, at the top, or, if it's a sequel to a
     game already there (the same name with a number, like Pomegranate
     Panic 3 to Pomegranate Panic 2), right before that game, so a series
     reads newest first. Never work out any other order from the page or
     its history, and don't move the games already there. If it shows no
     games yet, or it isn't clear how, plan to show the person what you'd
     add.
   - It doesn't exist (`publish.sh repo` says it's free) and it's under
     their own account: offer to start it, in the confirmation. Its address
     will be `https://<account>.github.io/<name>/`, or
     `https://<account>.github.io/` if it's named `<account>.github.io`.
   - It exists but they can't push to it, it's under someone else's account,
     or it isn't a repo name: say so plainly in the confirmation, and carry
     on without it.
5. **The repo name.** The game's folder name (kebab-case). `publish.sh repo
   <account>/<name>`: if it's taken, use the free name it suggests and say
   what's already there. If it says it couldn't check, try again; never
   guess. Never reuse an existing repo unless the person says so, and then
   ask once more, because pushing replaces what's there. A new repo is
   public, or private when `GAMEGEN_REPO` says `private`: say which in the
   confirmation.
6. **Inside a bigger repository?** If the game folder is part of a bigger git
   repository (not its root), it's published as its own repo: the game folder
   becomes its own repository, and the bigger one's `.gitignore` gets the
   folder added. Any Pages workflow Phase 9 put at the bigger repository's
   root for this game moves into the game folder. Say all this in the
   confirmation.

## 2. Confirm

Tell the person what's about to happen in a few plain, concrete sentences,
then ask. For example:

> BarbarAIn will go live at https://barbarain.synapticnoise.com.
> zeveck/barbarain is your old private text adventure, so I'll make a new
> public repo, zeveck/barbarain-2, with the game, its README (screenshots and
> your prompts) and the design notes. Then I'll add BarbarAIn to the top of
> synapticnoise.com, linking to the game. HTTPS can take a few minutes to
> switch on after that. It credits the idea to Rich Conlan. Go ahead?

- **Start with the address**, since that's what they care about most.
- **Then what you'll do, in things they'd recognise:** the repo (and why, if
  the name was taken, naming what's there: "your old private text
  adventure"), what goes in it (the game, the README, and the design notes
  with `--making-of`), and where it goes in the gallery ("the top of
  synapticnoise.com", or "just before Pomegranate Panic 2" for a sequel).
  When a new game will also go in the gallery's arcade (step 5, "Its
  arcade"), say that too, so they can say no: "the top of synapticnoise.com,
  and your arcade". For an unlisted game, say that instead, and what it means:
  "It stays out of your gallery, arcade and trailers page. That isn't private: anyone with
  the link can play it, and search engines may still find it."
- **The credit.** Say whose name the game and README credit (from
  `design/STATUS.md`, or `publish.sh credit`), since this is when it goes
  public: "It credits the idea to Rich Conlan." If no name is known, say it
  credits no one, and they can give a name. A name they give replaces it
  everywhere it appears (the game's Credits screen, README, gallery) before
  committing, and `design/STATUS.md` notes it as confirmed. Never fill the gap
  with a stand-in.
- **A name that only redirects** (`publish.sh repo` says so): say that
  taking it ends the redirect, so old links reach the new game instead
  ("That name now just redirects to your renamed zeveck/barbarain-april26,
  so old links to it will reach the new game instead.").
- **A DNS record gamegen will add** (when `dns-provider` said it can): say
  so plainly ("…and I'll add its DNS record at GoDaddy, pointing it at
  GitHub."). If the provider can't (no access, the name already has a
  record), say that, and what to add by hand.
- **Anything that won't happen straight away or at all**, in the same voice:
  DNS not set up yet ("It'll be at https://zeveck.github.io/barbarain-2/ for
  now, and move to barbarain.synapticnoise.com once you add its DNS
  record."), HTTPS still to come, a new gallery being started, a gallery
  that can't be used and why, or the game becoming its own repo out of a
  bigger one.
- **Publishing from a private repo they already have:** say it stays private,
  and that the game itself will be public at its address. Don't say Pages
  needs a public repo: paid GitHub plans don't. For a game with "Report a
  bug" and no report server, warn that the repo is private, so only people with access to it can
  file a report: if the game's link goes to someone without access, the Report
  a bug button leads them to a GitHub page they can't open. With
  `Feedback: hidden`, the same warning goes with the `?feedback` link. With
  a report server there's no warning: anyone can report.
- **Turning on issues** for "Report a bug", when they're off (step 4.1 or
  "Updating a published game"): say so.
- **A Pages site gamegen didn't set up** (step 1.2): say what's there and
  that publishing would replace it, and ask, whatever `--no-confirm` says.
- **Leave out** how settings were decided and what's kept out of the repo.
- **End with a plain question** ("Go ahead?"), so a correction in their own
  words is a natural answer. If they ask for another spot in the gallery
  ("after Hoard Hopper"), use it. If it isn't clear how the gallery shows
  games, say you'll show the change first.

**With `--no-confirm`,** write the same few sentences as an update, then
carry on without waiting. These still stop and ask, whatever the flag says
(see SKILL.md): something that looks like a key or a
private path in what's about to be committed (step 3), making a private
repo public (step 4.3), reusing a repo that isn't already this game's,
switching a Pages site gamegen didn't set up over to the game (step 1.2),
a merge that isn't a plain fast-forward (step 1), and a gallery whose
layout isn't clear (step 5). The credit is used as
suggested; the report says which name went online.

A plain "no": say nothing was published, and how to change it
(`/gamegen --publish <address>`, `--unlisted`). Anything else ("yes, but
call it…", "don't list it", "the DNS is fine, it's behind Cloudflare") is a
correction: adjust, show the line again, and ask again. "Don't list it" makes
it an unlisted game, noted as such.

## 3. Get the repository ready

1. **What goes in:** the game (`game/`), its online server (`server/`, for
   a game with online play), `README.md`, `media/`, `LICENSE` if
   there is one, `.gitignore`, `.gitattributes` (add it from
   `${CLAUDE_SKILL_DIR}/templates/gitattributes` if it's missing),
   `.github/workflows/pages.yml`, and
   `.github/ISSUE_TEMPLATE/bug.yml` for a game with "Report a bug" (public
   repo). With
   `--making-of` (or `GAMEGEN_MAKING_OF=on`), also `design/`, and the README
   has its "How it was made" section. Without it, the README says nothing
   about how it was made, and `.gitignore` keeps `design/` out (if `design/`
   was published before, also `git rm -r --cached design`). A repo made
   with `--repo` (`design/STATUS.md` says "Repo: …") keeps `design/` either
   way: it's there already, and in its history anyway. The replay tools
   (`tools/`) go in only with the solutions below, so without `--making-of`
   they stay out too.
   **Recorded solutions go with the tools that replay them.** When
   `design/solutions/` goes in, so do the project's tools that play and check
   them (usually `tools/`: the solution player, any full-run runner, and
   balance or reachability checks), so anyone continuing from the repo can
   prove a change broke nothing. Leave out only what's large or private in
   there: source art, generator scratch, `__pycache__`. Before committing,
   check the repo can replay its own tests: if solution files are staged,
   their runner is too. The README's "Replaying the tests" section says how
   to use them.
2. **What never goes in:** `.gitignore` keeps out `.env`, `.gamegen/`,
   `.anim8gen/`, `assets/anim8gen/`, `originals/` (full-quality art),
   `.playwright/`, `.wrangler/` (the
   local online server's scratch) and `.*-history.jsonl`.
3. **The Pages workflow** is at the repository's root with `GAME_DIR` set to
   `game`.
4. **The GitHub preview image.** `media/github-social.png` (or `.jpg`) exists
   and matches the game as it is now (its title and art); a game made before
   gamegen made one gets it now, as "Sharing and search" in web-target.md
   says. GitHub only lets a person set a repo's preview picture, in its
   settings, and only shows it for a public repo, so decide now whether to
   ask them, and record it in `design/STATUS.md` before the commit:
   - **A private repo:** don't ask, and remove any such line.
   - **A repo step 4.1 will create** (public, with no picture yet; a
     private one is as above), or
     an existing public one where `publish.sh preview <repo>` says `none`:
     write "GitHub preview image: to upload (none set)". Once it says
     `set`, remove it.
   - **The picture changed** since the last publish (anything staged, or in
     commits not yet pushed, under `media/github-social.*`) and one is
     already set: write "GitHub preview image: to upload (changed <date>)".
     Remove it only when the person says it's done.

   Never try to set the picture any other way.
5. **The address in the game.** In `game/index.html`: `<link rel="canonical">`
   and `og:url` set to the address, `og:image` and `twitter:image` as
   absolute URLs of `social-card.jpg`, plus `robots.txt` and a one-page
   `sitemap.xml` in `game/` (see "Sharing and search" in web-target.md).
   In the README, the "Play" link points at the address.
6. **Links on the title screen.** With a gallery, a small link in the
   lower-left corner to the gallery, showing its address without `https://`
   (`synapticnoise.com`). With `--making-of`, a small link in the
   lower-right to the game's repo, labelled `GitHub` (title and label: "<Game>
   on GitHub: how it was made"; opens in a new tab). Make them real links
   over the game, on the title screen only, inside the safe areas, in the
   game's font and a muted color: unobtrusive on desktop, smaller on phones,
   and never over the title, its buttons, the touch controls or the
   "Update ready" note. A tap on one
   opens the link without starting the game. On an update, keep them, and
   add whichever one is now due.
7. **"Report a bug"** (when `design/STATUS.md` says `Feedback: on` or
   `hidden`; see "Publishing" in feedback.md):
   set `repo="<owner>/<repo>"` on the `<gh-feedback>` element in
   `game/index.html`, and copy the issue form to
   `.github/ISSUE_TEMPLATE/bug.yml`, whether the repo is public or private.
   In a private repo the button works for everyone with access to it (a
   developer or testers playing on real devices before it goes public), so
   keep it, and the confirmation and the report warn that only people with
   access can file a report (not with a report server: it files there for
   anyone). Only `--feedback off`, or the person saying so, takes it out.

   With a report server (feedback.md, "Filing reports from the game"):
   its steps 3 and 4 here, on the first publish and every update; and when
   it's off but the game has an `endpoint`, "When it's off" there.

   The labels and the check that issues are on come later,
   once the repo exists: right after step 4.1 for a new repo, or before
   pushing when updating.
8. If the folder isn't in git yet: `git init -b main`.
9. **Before every commit** (first publish or update), look at what's staged
   (`git status`, `git diff --cached`) and search it for anything that looks
   like a key (`sk-`, `AIza`, `xi-api-key`, `ghp_`, `github_pat_`, long
   random strings next to `key` or `token`) or a private path. If anything
   turns up, stop and tell them. Then commit with a plain message
   ("Pomegranate Panic 3, ready to play"). After committing, and again
   before pushing an update, `git status --porcelain game` (the game folder)
   must print nothing: a file left out (new sprites copied in but never
   added) passes every local check, since they read the folder, and only
   breaks on the live site. Add it, or ignore it on purpose.

## 4. Publish

1. Unless the repo already exists (step 1.2, or made earlier with
   `--repo`): `gh repo create <account>/<repo> --public --description "<tagline>"`
   (`--private` when step 1.5 chose private; if the plan can't then serve
   Pages, step 4.3 asks)
   (no `--push` yet: Pages must be on before the first push, or the first
   deploy fails). Add it as `origin` (or as `github`, when step 1.2 left
   another `origin` alone).
   **Then, for a game with "Report a bug"** (step 3, item 7),
   new repo or not: `publish.sh labels <repo>`. It turns issues on if
   they're off and adds the issue form's labels, `bug` and `player-report`,
   if they're missing (never changing an existing one). A new repo
   has issues on already, but still needs the labels.
2. If the confirmation said gamegen would add the DNS record:
   `publish.sh dns-add <host> <account>`. It adds one CNAME and never
   changes or overwrites another record. If it says the record was added or
   is already there, the DNS counts as ready for the next step; if it fails,
   say why (it prints the reason) and carry on with the free address, as
   when DNS isn't ready.
3. `publish.sh pages <account>/<repo> [host]`, with the host only if its DNS
   is ready (or the person said it's fine). With a host, run it with the Bash
   tool's timeout set to 600000: it waits up to 5 minutes for the DNS to
   reach GitHub. It prints the address. If it
   fails, tell them GitHub's reason (it prints it) and that nothing is online
   yet. If the plan can't publish Pages from a private repo, ask whether to
   make that repo public or publish to a new public one; never decide for
   them. If they choose a new public repo, redo step 3, item 7 for it
   (`repo=` names the new repo), commit (with the check in step 3, item 9),
   then create the labels and check issues as after step 4.1. If they make
   this one public, the private-repo warning about "Report a bug" no longer
   applies; nothing else changes.
4. `git push -u origin main` (or `github`), then wait for the deploy of that
   commit. Its run can take a few seconds to appear, so look for it a few times:
   `gh run list --workflow pages.yml --commit "$(git rev-parse HEAD)" --json databaseId --jq '.[0].databaseId'`,
   then `gh run watch <id> --exit-status`. If it fails with "No artifacts
   named github-pages" (GitHub sometimes hadn't registered the upload yet),
   start a fresh run with `gh workflow run pages.yml` and watch that one
   (`gh run list --workflow pages.yml --event workflow_dispatch --limit 1`,
   once a new id shows up);
   never `gh run rerun --failed`, which uploads the game a second time and
   fails again.
5. For a custom address: `publish.sh https <account>/<repo>`, with the Bash
   tool's timeout set to 600000 (it waits up to 9 minutes for GitHub's
   certificate). If GitHub hasn't started one after a couple of minutes, it
   re-saves the address to nudge it (`https: nudged GitHub…`), as saving it
   again in the repo's Settings > Pages would. If it's still waiting, carry
   on: the game already works at its address, and running `/gamegen
   --publish` later makes HTTPS required. (A site built from a branch rather
   than the workflow, such as a gallery, records address changes as commits
   by GitHub: `git pull --ff-only` before pushing to it again.)
6. Load the address (`curl -sL`): it answers 200 and the page has the right
   canonical link and preview image. GitHub can take a minute or two to
   update; try a few times before calling it broken.
7. **Look at the live game,** not just its HTML: open the address with
   `playwright-cli` in fresh sessions at a desktop size and a phone size
   (see playtest-guide.md), take a screenshot of each and look at them,
   check the console for errors, run the text scanner, check the title
   screen's links lead to the right places, and open one or two popups
   (credits, settings) and close them. Something that only breaks
   online (a file name's case, a missing file, a path) shows up here. If
   anything's wrong, fix it, push again and check again before reporting.
8. **Play now on the walkthrough and trailer.** If the game has a
   walkthrough (`Walkthrough:` in `design/STATUS.md`) whose manifest has no
   `play`, or an old address, set `play` to the address, rebuild the page
   and publish it again where it is (walkthrough.md, "Building it" and
   "Publishing it"). The same for a trailer's page (`Trailer:`):
   `.gamegen/trailer/page.json`, and its entry on the trailers page if it
   has one (video.md, "The trailer's page").

## 5. Add it to the gallery

Not for an unlisted game: see "Unlisted games", below.

**On a custom address, only once HTTPS works** (it was already required,
or `publish.sh https` printed `https: on`). Before then the gallery's links
would open a certificate warning and its picture would be broken. If it's
still waiting, leave a new game out of the gallery for now; if the gallery
already lists it at its old address, leave its link (it still reaches the
game) but, for a public repo, point its picture at
`https://raw.githubusercontent.com/<owner>/<repo>/main/game/social-card.jpg`.
Write "Gallery: to add or update once HTTPS works" in `design/STATUS.md`,
and say in the report that the next `/gamegen --publish` does it. Remove that
line once it's done.

**Starting a new gallery:** make it in `.gamegen/gallery/` from
`templates/gallery.html`, saved as `index.html`: replace `GALLERY_TITLE`
with "<their name>'s games" (the confirmed credit, or `publish.sh credit`;
with no name known, just "Games"), and fill
in the example game with this one: `GAME_URL` is the game's address,
`GAME_IMAGE` the full address of its `social-card.jpg` (watch for a doubled
`/`), `GAME_TITLE` its name and `GAME_DESCRIPTION` the README's tagline or
first sentence. Add a short `README.md` ("<Name>'s games, to play at
<gallery address>", or "Games to play at …" with no name). Then `git init -b main`, commit, `gh repo create
<repo> --public --description "<Name>'s games"`, push, and
`publish.sh gallery-pages <repo>`. Check the gallery's address loads, then go
on to step 6.

**An existing gallery** (cloned in step 1.4): add this game the same way the
gallery already shows the others, whether it's an HTML page, a Markdown list,
a data file or anything else, and even if gamegen made it (the person may
have changed it since). Match the existing entries exactly (what they show,
in the same markup), using the game's address, title, the README's tagline or
first sentence, and its social card if the entries have pictures. If the game
is made for only one kind of device and the entries have room for a few
words, say so ("for computers"). If it shows no games yet, or it isn't clear
how, show the person what you'd add and where, and ask before pushing. Put it
where the confirmation said. If the gallery has a `sitemap.xml`, add the
game's address to it. Commit ("Add Pomegranate Panic 3"), push, and check the
live gallery shows the new game (it can take a few minutes).

**Its arcade.** If the gallery has an `arcade/games.json` (arcade.md), the
game goes in there in the same commit, first, with what its entry in the
gallery says, plus `released` (today) and its trailer if it has one: when
`include` is `all`, or is `controller` or `keyboard` and the game can be
played with that. With `named`, leave it out, and say in the report that
`/gamegen --arcade` can add it. Leave it out too when they said no to it at
the confirmation, or `design/STATUS.md` says `Arcade: no` (from `--arcade
none`; note a no at the confirmation there the same way). A game already in it gets the same changes
as its entry in the gallery.

## 6. Report

Short and happy: the game's address, first and on its own line; the repo; the
gallery, if any, and whether a new game went in its arcade ("It's in your
arcade too"), or, for an unlisted game, that it's still unlisted, and that
`/gamegen --publish --unlisted off` lists it; for a game with a report server, whether bug reports are set up
(feedback.md, "Is it set up?"); for a game with "Report a bug" in a private repo and no report server, the warning
that only people with access to the repo can file a report (a link sent to
anyone else leads them to a GitHub page they can't open); for a game with
`Feedback: hidden`, the `?feedback` link and the shortcut to hand to testers;
and anything still pending (DNS to add, HTTPS still switching on and the
gallery waiting for it, the repo's preview image), with exactly what to do,
and that updating later is just `/gamegen --change …` and then
`/gamegen --publish`. On an update of a game that works offline (it has a
`sw.js`), say: "To see the new version, open the game, close it (every tab),
and open it again: the first time still shows the copy your browser kept. Or
pick 'Update ready: Restart' if it offers that." End with what they'd need to list it anywhere else by hand:

> **To list it elsewhere:** link https://…, title "…", description "…",
> picture https://…/social-card.jpg (1200×630).

**The repo's preview image.** While `design/STATUS.md` has a "GitHub
preview image: to upload" line (step 3, item 4), the report asks for it, in
plain steps, with the real file name:

> **One thing only you can do:** give the repo its preview picture, so links
> to it show the game. Open https://github.com/<owner>/<repo>/settings, find
> "Social preview", choose Edit, then "Upload an image…", and pick
> `<game folder>/media/github-social.<png or jpg>`.

On later publishes, while the line is still there, a one-sentence reminder
is enough.

## Updating a published game

Work out the address as in step 1.3, starting from where it is now (the
Pages address, `gh api repos/<owner>/<repo>/pages --jq .html_url`). It
changes only when `--publish` names a different one, or when it's on
github.io waiting for DNS that's now ready. Confirm the same way as step 2,
saying what's changed since it was last published (from the commits and the
requests in `design/STATUS.md` since then):

> I'll update BarbarAIn at https://barbarain.synapticnoise.com with what's
> changed since you last published: the boss fight at the end of the last
> cave and the bolder title. Its README and screenshots will be refreshed
> too, and its picture on synapticnoise.com updated to match. Go ahead?

When it moves, say so in the same sentence: "…and move it from
https://zeveck.github.io/barbarain-2/ to https://barbarain.synapticnoise.com,
now that its DNS is set up." Mention the gallery only when something there
changes, and the credit only if it's changed or was never confirmed.

Then:

1. Get the repository ready as in step 3 (with the new address, if it moved),
   including the check before committing. If its `pages.yml` is gamegen's
   older one, which uploads and deploys in a single job, replace it with the
   current template (same `GAME_DIR`), so its deploys stop failing now and
   then. If its `sw.js` is gamegen's older one (it skips waiting as it
   installs, and its `FILES` is a list, not a map of hashes), bring in the
   current `sw.js`, `pwa.js` and their wiring, as "Install and offline" in
   web-target.md says, and replace `pages.yml` with the current template at
   the same time: the older workflow can't stamp the new worker. If its
   `index.html` has no copy of `templates/web/load-retry.js` ("Files the
   host refuses" in web-target.md), add it, and check it as the play-test
   does. If its sound code makes an `AudioContext` and doesn't listen for its
   `error`, add that ("Sound that fails comes back" in web-target.md).
2. If it moved: add its DNS record first if the confirmation said so
   (step 4.2), then `publish.sh pages <owner>/<repo> <host>`, with the Bash
   tool's timeout set to 600000 (step 4.3).
3. For a game with "Report a bug": the labels and the
   issues check, as after step 4.1.
4. Push, and wait for that commit's deploy (step 4.4).
5. If it's on a custom address and HTTPS isn't required yet:
   `publish.sh https <owner>/<repo>` (step 4.5).
6. Check the live page and look at the live game (steps 4.6 and 4.7), then Play now on the walkthrough and trailer (step 4.8).
7. If it moved, the title, tagline or social card changed, or
   `design/STATUS.md` says the gallery is waiting for HTTPS, update its entry
   in the gallery and its arcade, or add it if it isn't there (step 5). If it was never in
   one and a gallery is now set, add it, or start it (step 5), having said
   so in the confirmation. None of this for an unlisted game: it stays out, and
   anything still showing it comes down ("Unlisted games").
8. Report as in step 6.

## Unlisted games

`--publish --unlisted` puts a game online in full (its address, its repo,
"Report a bug") without featuring it: it stays out of the gallery, its
arcade, its trailers page and its `sitemap.xml`. Note `Unlisted: yes` in
`design/STATUS.md`. Every later `--publish` reads that and keeps it so, with
or without the flag; only `--unlisted off` ends it.

It isn't private: anyone with the link can play, and search engines may still
show it. The confirmation says so. The game's own link to the gallery on its
title screen stays, as for any game.

**Its card on the plans page** (plans.md) matters more than usual, since
nothing else may link to the game: check it has one, with Play, and add it if
not (asking first, as plans.md says). If it can't have one, say why in the
report: no `GAMEGEN_PLANS`, `--plans none`, or no plan for the game.

**Taking down what's already up.** `Unlisted: yes` with nothing after it
means nobody has looked yet for places that show the game, however it came
to be unlisted: this publish, an earlier `--change` with `--unlisted`, or a
trailer put on the trailers page before the game was published. So the next
publish looks, once, in the gallery's repo: its page, `arcade/games.json`,
`trailers/trailers.json` and `sitemap.xml`. With no gallery set, look in the
one an earlier `--gallery` named (the requests in
`design/STATUS.md` say). If the game is in none of them, write "(wasn't listed anywhere)" after
the `yes`. If it's in any, take it out. Ask first, whatever else is being
published (not with `--no-confirm`), naming the places it's in:

> Take Bloom Hop out of your gallery, arcade and trailers page? It stays
> playable at https://bloomhop.example.com, and players keep their saves. It
> won't be private: anyone with the link can play. Go ahead?

Remove its entries (rebuilding the trailers page, video.md), all in one
commit of its own, "Unlist Bloom Hop", with nothing else in it. Leave the
plans page and the game's trailer page there, and the game's own site and
repo, as they are. Push, check the live pages no longer show it, and note
the commit (its full hash, since a short one can't be fetched) and its
neighbours in the list, so it can go back as it was:

    Unlisted: yes (was in you/my-games until commit <full hash>, 2026-12-30, after Hoard Hopper and before Snake Style)

If they say no, it stays listed: take the `Unlisted` line out again.

**`--publish --unlisted off`** lists it again. Take the `Unlisted` line out of
`design/STATUS.md`, and:

- If it was in the gallery before, put it back as it was. `git show <that
  commit>` in the gallery's repo has every line that came out (with a shallow
  copy, `git fetch --depth 2 origin <commit>` first; with no commit noted,
  `git fetch --unshallow`, then `git log --grep "^Unlist <Game>"`). Add those lines back by hand, since the
  files may have changed: the same description, the same release date, and
  the same place, between the neighbours it had. If one of those is gone,
  put it beside the other; if both are, by its release date among the
  others. Then bring its address and picture up to date if they've changed,
  and add a trailer made since, to the trailers page and the arcade.
- If it never was, add it as a new game (step 5), and, if its trailer has a
  page on the plans page, to the trailers page too (video.md).

The confirmation says which: "I'll put Bloom Hop back in your gallery and
arcade, where it was, after Hoard Hopper. Go ahead?"

## Cloudflare Pages

`--publish cloudflare` (an address may follow: `--publish cloudflare
pp3.example.com`), or `GAMEGEN_PUBLISH=cloudflare` in `.env` when `--publish`
doesn't say `github`, serves the game from Cloudflare Pages. Everything else
stays on GitHub: the game's repo (public or private), its README, its issues
and "Report a bug", `--fix`, `--report`, the credit, the preview image and the
gallery all work as above. A GitHub Action in the repo
(`.github/workflows/cloudflare.yml`) uploads the game folder to a Cloudflare
Pages project on each push to `main`, much as `pages.yml` does for GitHub
Pages, including the service-worker stamp. A game uses one workflow or the
other, never both.

Follow steps 1 to 6 with these changes. The Cloudflare calls go through
`publish.sh` too (its `cf-` commands); the keys come from `.env`
(`CLOUDFLARE_API_TOKEN`, with one permission, Cloudflare Pages: Edit, for
their account; and `CLOUDFLARE_ACCOUNT_ID`; README.md says where each comes
from), and are never printed or put on a command
line.

**What it can't do yet,** said plainly when it comes up, with nothing
changed:

- **Move a game that's already on GitHub Pages** (a Pages site gamegen set
  up, step 1.2) to Cloudflare, or one on Cloudflare back to GitHub Pages.
  Its address's DNS record would have to change, and publishing only ever
  adds a record, never changes one; the live site would also have to come
  down from one host as it goes up on the other. Say it stays where it is,
  and offer to update it there instead.
- **A bare domain** (`example.com` itself, not `pp3.example.com`): Cloudflare
  Pages serves one only when the whole domain's DNS is on Cloudflare. Say to
  add it in the project's Custom domains by hand, or use a subdomain.
- Cloudflare's own GitHub app isn't used (its projects can't be created for
  some accounts, and a project can't switch later), so the Action uploads
  the game instead.

### Check

Alongside step 1:

1. **The keys and the game.** `publish.sh cf-check game` (after `publish.sh
   check`). It checks the token and account (read-only) and that the game
   fits Cloudflare's limits (25 MiB a file, 20,000 files). If a key is
   missing or refused, say which and where it comes from (its message says),
   and that nothing was changed, then stop. With no keys at all, ask first
   whether they have a Cloudflare account: if not, it's free (sign up at
   https://dash.cloudflare.com/sign-up), and README.md walks through the
   token and account ID. A file that's too big: name it
   and stop.
2. **Already published?** On Cloudflare when the repo (step 1.2) has
   gamegen's `.github/workflows/cloudflare.yml` at its root (with its "Stamp
   service worker" step); its `--project-name=` is the project. Follow
   "Updating a game on Cloudflare" below. A Pages site gamegen set up is a
   game on GitHub Pages: see "What it can't do yet". A `pages.yml` from
   Phase 9 with no Pages site is fine: it's replaced (below).
3. **The address,** as step 1.3, except that the free address is the
   project's own, `https://<project>.pages.dev/` (`pages.dev` asks for it,
   as `github.io` does for GitHub's). Cloudflare can give a close variant
   instead (`<project>-abc.pages.dev`) when the name is taken by someone
   else's project; only `cf-create` says which, so until then it's a guess.
   For a custom address, `publish.sh dns-provider <host>` says whether
   `GAMEGEN_DNS` can add the record, as before. On a first publish its CNAME
   can't be right yet (there's no project): plan to add it, and check it with
   `publish.sh dns <host> <pages.dev address>` only against the address
   `cf-create` prints. On an update, check it against the project's address
   (`cf-domain` prints it).
4. **The project's name.** The repo's name (step 1.5), checked with
   `publish.sh cf-project <name>`. If it's taken in their Cloudflare
   account, use the free name it suggests and say what's there, as for a
   repo. Never reuse a project that's there.
5. **Sound and video in Safari.** Cloudflare Pages answers a request for
   part of a file with the whole file, which Safari can refuse for media it
   streams. Sound the game loads into Web Audio (`fetch`, then
   `decodeAudioData`) plays anywhere; an `<audio>` or `<video>` element, or
   `new Audio(url)` from the browser (not a class of the game's own of that
   name), may not play in Safari. If the game streams any, say so in the
   confirmation, and offer GitHub Pages instead.
6. **An older offline worker.** If the game's `sw.js` is gamegen's older one
   (it skips waiting as it installs, and its `FILES` is a list, not a map of
   hashes), bring in the current `sw.js`, `pwa.js` and their wiring as
   "Updating a published game" says: `cloudflare.yml`'s stamp step can't
   fill in the older worker, and its upload stops (with "sw.js wasn't
   stamped" or a syntax error in sw.js).

### Confirm

As step 2, starting with the address, and saying in plain words that
Cloudflare serves it, that the code stays on GitHub, and that the repo keeps
their Cloudflare key so GitHub can upload each version. For example:

> Pomegranate Panic 3 will go live at https://pp3.synapticnoise.com, served
> by Cloudflare (and at pomegranate-panic-3.pages.dev, or a close variant if
> Cloudflare gives one). Its code stays on GitHub, in a new public repo,
> zeveck/pomegranate-panic-3, with the game and its README, and "Report a
> bug" files its reports there. Each time you publish, GitHub uploads the
> game to a new Cloudflare Pages project, pomegranate-panic-3, so I'll store
> your Cloudflare key and account ID as secrets in that repo. I'll add the
> address to the project, then its DNS record at GoDaddy, pointing it at
> Cloudflare. HTTPS can take a few minutes to switch on. Go ahead?

On the free address, say it the same way: "at
https://pomegranate-panic-3.pages.dev, or a close variant if Cloudflare gives
one". A private repo stays private, and Cloudflare still serves the game to
everyone (no paid GitHub plan needed); the "Report a bug" warning for a
private repo still applies. The same safety stops as step 2 stop here.

### Get ready and publish

Once they say yes:

1. **The project, first:** `publish.sh cf-create <project>`. It makes a
   Direct Upload project with `main` as its live branch, and prints its
   `pages.dev` address, which can differ from the project's name: use the
   one it prints from here on (it's the free address, and the CNAME's
   target). If it fails, say why (it prints the reason); nothing is online.
   If a later step fails, say so, and that the Cloudflare project `<name>`
   was made and is still empty: publishing again would take the next free
   name, unless they delete it first (Workers & Pages in the Cloudflare
   dashboard).
2. **The repository,** as step 3, except the workflow: copy
   `${CLAUDE_SKILL_DIR}/templates/web/cloudflare.yml` to
   `.github/workflows/cloudflare.yml` at the repo's root, with `GAME_DIR`
   set to `game` and `PROJECT_NAME` to the project, and remove gamegen's
   `.github/workflows/pages.yml` if it's there (`git rm` if it was
   committed). The address in the game (step 3.5) is the one from step 1.3,
   or the `pages.dev` one.
3. **The repo,** as step 4.1 (and the labels), but don't push yet.
4. **The keys for the Action:** `publish.sh cf-repo <owner>/<repo>
   <address>`. It stores `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   as the repo's Actions secrets, from `.env`, and sets the repo's homepage.
   Before the first push, or its upload fails.
5. **A custom address: the project, then the DNS, in that order.** First
   `publish.sh cf-domain <project> <host>`, which adds the address to the
   project and prints the CNAME it needs. Then, if the confirmation said
   gamegen would add it, `publish.sh dns-add <host> <pages.dev address>`.
   Never the record first: Cloudflare answers a CNAME to a project that
   doesn't know the address with error 522. Without `GAMEGEN_DNS`, the
   report says which CNAME to add (`<host>` to the `pages.dev` address).
6. **Push and watch,** as step 4.4, with `--workflow cloudflare.yml`. If the
   run fails, read why (`gh run view <id> --log-failed`) and say it plainly;
   to try again, `gh workflow run cloudflare.yml`.
7. **HTTPS, for a custom address:** `publish.sh cf-https <project> <host>`,
   with the Bash tool's timeout set to 600000 (it waits up to 9 minutes for
   Cloudflare to see the CNAME and issue the certificate). If it's still
   waiting, carry on: the game is already at its `pages.dev` address, and
   the next `/gamegen --publish` checks again. If it's stuck, say what
   Cloudflare said.
8. **Check it and look at it,** as steps 4.6 to 4.8, at the address (or the
   `pages.dev` one while HTTPS is waiting). Play a sound or two: Cloudflare
   answers requests for part of a file with the whole file, which Safari can
   refuse for streamed sound and video.

The gallery (step 5) and the report (step 6) are as above, with the gallery
waiting for HTTPS on a custom address in the same way. The report says the
game is served by Cloudflare, gives the repo for its code and issues, and,
if the DNS is still to add, the exact CNAME. A new key later? Put it in
`.env` and publish again: every publish stores the keys afresh.

### Updating a game on Cloudflare

As "Updating a published game", with the address from the repo's homepage
(`gh repo view <repo> --json homepageUrl`) and these steps:

1. `publish.sh cf-check game`, then confirm as step 2 ("I'll update
   Pomegranate Panic 3 at https://pp3.synapticnoise.com with …").
2. Get the repository ready (step 3). If its `cloudflare.yml` differs from
   the template (apart from `GAME_DIR` and `PROJECT_NAME`), replace it with
   the template, so it gets the current stamp and wrangler.
3. `publish.sh cf-repo <owner>/<repo> <address>`, so a changed key reaches
   the Action.
4. A new custom address: `publish.sh cf-domain`, then `dns-add`, as above.
5. The labels for "Report a bug" (step 4.1), then push and watch (step 6
   above).
6. A custom address whose HTTPS wasn't on yet: `publish.sh cf-https`.
7. Check the live game, the walkthrough and trailer, the gallery, and report,
   as in "Updating a published game".
