# gamegen: working on the plugin

gamegen is a Claude Code plugin: one skill, `/gamegen`, that designs, reviews,
builds and play-tests a game, using the imagegen2, nanogen, anim8gen and
audiogen plugins for art and sound, and meshgen for 3D games.

## Layout

- `skills/` is the plugin root (what Claude Code copies on install):
  `skills/.claude-plugin/plugin.json`, `skills/LICENSE`, and the skill in
  `skills/gamegen/`.
- `skills/gamegen/SKILL.md` is the pipeline. Detail for each phase lives in
  `skills/gamegen/references/`, read by the skill when it reaches that phase.
  Keep SKILL.md readable end to end; move long detail into a reference file.
- Guides for kinds of game live in `skills/gamegen/references/genres/`, one
  file per lesson-sharing group (`adventure.md` is for adventure games and
  RPGs), each saying at its top which kinds it's for. SKILL.md has only the
  gate (the design's `Kinds:`). They're built from real games: ones made with
  gamegen (an issue, a fix, a bugcheck, a report), and published ones we've
  researched (`tactics.md`). Only particular lessons with a real game or
  test behind them, never general advice and never cloning a game. There's
  no aim to cover every genre: add a lesson to the guide for its kind, or
  start one, when it would clearly make those games better.
- Isometric drawing has its own guide, `references/isometric.md`, for any
  kind of game with that view, and `templates/web/iso.js` (tested in
  `tests/iso.test.mjs`), which is copied into those games unchanged.
- 3D is opt-in (`--3d`, or "3D" in the request). All 3D guidance lives in
  `references/3d.md`, which only 3D games read; SKILL.md has just the gate.
- The plugin is named `gamegen`, so its skill shows as `/gamegen:gamegen` (and
  plain `/gamegen`). It was `gg` until v2026.11.2.2; `renames` in
  `marketplace.json` moves old installs over (keep it, and keep it
  append-only).
- `.claude-plugin/marketplace.json` is the marketplace. It lists gamegen and
  the five companion plugins (from their own repositories, via `git-subdir`),
  so `/plugin install gamegen --marketplace zeveck/gamegen` installs everything.
  anim8gen's imagegen2 dependency is declared on its entry here (anim8gen's
  own `plugin.json` declares none, so each marketplace can supply its own).
- `skills/gamegen/scripts/check-setup.sh` tests the API keys with free requests
  before a run spends anything, and warns (never blocks) when a plugin is out
  of date.
- DNS providers: `GAMEGEN_DNS` (opt-in) names one, and
  `scripts/dns-<provider>.sh` talks to it, with its own keys in `.env`. Each
  provider script answers the same three commands (`access`, `lookup`,
  `add-cname`; see `dns-godaddy.sh`), and `publish.sh dns-add` only ever adds
  a record, never overwrites one. To add a provider: a new script, its keys
  in `dns_provider` in `publish.sh`, the template, README and help, and tests.
- `--arcade` (references/arcade.md): `templates/arcade/index.html` is the
  page, copied into a gallery's site with a `games.json`; it plays each game
  from its own address in a frame named `arcade:<what it was picked with>`,
  which `other-devices.js` and the games' touch controls read.
  `scripts/arcade.py` reads games' pages and checks a finished arcade.
  synapticnoise.com/arcade is the owner's: after changing the template, the
  copy there needs the change too.
- `--package` (references/package.md): `scripts/package.sh` wraps an
  unchanged copy of `game/` in the Electron app in `templates/desktop/` for
  Windows and Linux; `templates/steam/` has the SteamPipe upload files. The
  Electron version is pinned in `package.sh`: raise it on purpose, and
  re-test a packaged 2D and 3D game (`package.sh test`).
- `--feedback` (references/feedback.md) bundles gh-feedback
  (github.com/zeveck/gh-feedback, the owner's) into each game from
  `templates/feedback/gh-feedback.js`, an unchanged copy of a release, named
  in `templates/feedback/SOURCE`. To update it: copy the new release, change
  the version in `SOURCE`, and run the tests. Beside it, `report.js` is
  gamegen's own: the plumbing that connects the form to a game (the shortcut,
  the screenshot, the details, holding Create), copied into each game unchanged.
  `scripts/feedback-check.cjs` checks a game's form against a stand-in server.
  The reports app's setup sends people through `docs/reports-app.html` and
  `docs/reports-app-code.html`; older gamegens still use the first, so keep
  what it accepts. `--gamepad` is in references/gamepad.md.
- `templates/online/`: `netplay.js` and `worker.js` are copied into each
  `--online` game unchanged, and publishing replaces older copies, both
  together. `released.txt` lists every released copy's checksum: add the new
  one when either changes (a test checks). Old and new copies meet (a tab
  left open, a server not updated yet), so both must still play.
- `docs/` is the site at gamegen.synapticnoise.com (GitHub Pages, from
  `main`'s `/docs`): the home page and the Steam guide (`docs/steam-guide.md`).
  Everything in `docs/` is public.
- `skills/gamegen/companions.json` lists the companions, where they live, and
  the oldest version of each that gamegen works with. When gamegen starts
  relying on something new in a companion, raise its `minimum` (and say why
  in `needs`) in the same change, and add the check to
  `tests/companions.test.mjs`, which the companions workflow runs daily
  against each companion's latest main. Don't use version requirements in
  `plugin.json`'s `dependencies`: a companion that's behind would stop
  gamegen from loading at all.

## What belongs in the skill

These are for judgment, not a checklist: when one would make the games worse,
say so and do the better thing.

- **A lesson holds for more than the game it came from.** One game's slips go
  in that game's issues. One game can be evidence enough when the cause would
  clearly be there in others, or when our own guidance caused it; otherwise
  wait until it's been seen again. The issue says which. Before calling
  something common or rare, look at other games, in a way that could have
  found it.
- **Say what goes wrong and why, and leave the game its choices.** "Hitting a
  boss from out of its reach always gets an answer" suits any boss; "a boss
  holds its ground" doesn't. Still be concrete: numbers and examples that
  worked are useful as a place to start, and vague advice helps nobody. Keep
  flat rules for what has no good exception (lost saves, soft-locks, secrets).
- **Each run reads what it needs, when it needs it.** What only some games
  need goes in a reference file they're pointed to, and how to use a script
  goes in its opening comment. What every game needs stays in the guide for
  that phase, kept short: a pointer costs a read and can be missed, so don't
  split off a few lines, or hide a rule that matters. Cut what's said twice,
  not what's needed.
- **A script for what a script does reliably,** and is done again and again:
  measuring, comparing, laying things side by side. It has a test, and says
  what it can't see, so a clean result isn't taken for more than it is. A
  one-off is a command in the guide. Whether something looks right, is fun or
  should be used is judgment: a script can show or list what to look at, and
  the agent decides.

## Rules

- Versions are CalVer (`YYYY.M.D`). A release updates `plugin.json` and adds a
  `## vYYYY.M.D` heading at the top of CHANGELOG.md; the tests check they match.
- Every flag must appear in SKILL.md's flag table, the README options table,
  and `help.md`; the tests check this too. The `argument-hint` lists only the
  common ones and stays short (110 characters at most), so it can be read in
  full.
- User-facing text (README, the skill's report to the person) is friendly and
  plain, not technical.
- Keep `skills/LICENSE` identical to `LICENSE`.
- "All open issues" leaves out ones labelled `on hold`, unless they're named
  (`gh issue list --search '-label:"on hold"'` lists the rest). Say which were
  left out. Take the label off when one is started; putting it on is the
  owner's call, with a comment saying what it waits for.
- This repo is public, and the owner's unlisted pages aren't: never put the
  name or address of a real one in it (an issue, a guide, a test).
- Never use the AskUserQuestion tool, when working on this repo. Ask
  questions in plain text in the reply instead.

## Tests

`node --test`, plus `claude plugin validate --strict skills` before a release.
To try the plugin locally without installing it:
`claude --plugin-dir skills` (with the companion plugins installed).
