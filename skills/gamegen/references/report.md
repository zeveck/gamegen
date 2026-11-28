# Filing an issue (`--report`)

`--report [<repo>] <what's wrong>` files a GitHub issue: by default in the
repo you're in (usually the game's own), or in the one named. It changes
nothing in the game and costs nothing.

## Which repo

- **A repo named:** the first word after `--report` is a repo only when it
  has a `/` (`<owner>/<name>`), as `--repo` reads names, so a description is
  never taken for one. `--report zeveck/gamegen <what happened>` reports a
  problem with gamegen itself, from anywhere. If it's unclear whether the
  first word is a repo, ask.
- **None named:** find the game as SKILL.md says, and use its repo: its
  `origin` (or `github`) remote on GitHub, or the "Repo: …" line in its
  `design/STATUS.md`. With no game here, use the GitHub repo of the folder
  you're in (in gamegen's own checkout, that's zeveck/gamegen).
- **No repo at all:** say plainly that a game needs a repo on GitHub before
  issues can be filed there, and that `/gamegen --repo` (or `--publish`)
  makes one. Don't make one unless they ask.

A **gamegen issue** is one filed in zeveck/gamegen; anything else is a
**game issue**.

## Writing it

1. **Gather what a reader needs,** from this conversation and the game's
   `design/STATUS.md`:
   - For a game issue: what happens, how to see it (the level, the steps,
     the screen size or device), what was expected, and the evidence from
     this conversation, or from a quick, cheap look at the game (run it and
     look; don't spend on art or long play).
   - For a gamegen issue: what happened, what was expected, and the
     evidence (the steps, the file and line, the message printed), plus
     gamegen's version (`${CLAUDE_SKILL_DIR}/../.claude-plugin/plugin.json`),
     the request and flags of the run, and the target (web, 3D, an engine).
     If there's no game here, leave out the game details and use only this
     conversation.

   A screenshot only if the repo is public, linked by its address there.
   Never anything private: no `.env` values or keys, no names or emails
   (not even the credit name in STATUS.md), only paths relative to the game
   folder, and the request in your own words, not quoted. In a gamegen
   issue, name the game's repo or link its files only if `gh repo view
   --json visibility` says `PUBLIC`; otherwise don't name the game.
2. **Look for it first:** `gh issue list -R <repo> --state all --search "<a
   few words>"`. If an issue already covers it, say so and offer to add a
   comment there instead (the same rules: it stands on its own, is shown
   first when the repo is public, and holds nothing private).
3. **Write it to stand on its own:** a plain title, then what happened, the
   evidence, what was expected, and a short proposal in plain words. Never
   point to work that only exists on this machine (a local branch, a
   scratch file). If a fix to gamegen is already drafted, offer to open it
   as a pull request that says which issue it fixes (from a fork, if they
   can't push to zeveck/gamegen), once the issue is filed. Use the repo's
   labels where they fit (`gh label list -R <repo>`: a game with "Report a
   bug" has `bug`); never create new ones.

## Filing it

4. **A public repo** (`gh repo view <repo> --json visibility`): show it to
   the person and ask before filing, even with `--no-confirm`, since anyone
   can read it. **A private repo of their own** (its owner is `gh api user
   --jq .login`): file it straight away. Any other private repo: ask first.
5. Write the body to a temporary file outside the game folder, then `gh
   issue create -R <repo> --title … --body-file …`. If `gh auth status`
   fails, give them the finished text and `https://github.com/<repo>/issues/new`
   to paste it into.
6. Give them its link. For a game issue, add that `/gamegen --fix #<n>`
   will fix it.
