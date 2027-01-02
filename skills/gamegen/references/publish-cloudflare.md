# Publishing on Cloudflare Pages

Read with publish.md: every step number here is one of its steps.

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

## Check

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

## Confirm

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

## Get ready and publish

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

## Updating a game on Cloudflare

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
5. The labels for "Report a bug" (step 4.1), then push and watch (item 6
   of "Get ready and publish").
6. A custom address whose HTTPS wasn't on yet: `publish.sh cf-https`.
7. Check the live game, the walkthrough and trailer, the gallery, and report,
   as in "Updating a published game".
