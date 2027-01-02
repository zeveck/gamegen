# Sharing the design for review

`--share-design` puts the reviewed design where other people can read it
and comment on it, with a few mock pictures, so the person can get opinions
on the plan and the look before the real spending starts. It happens at the
end of Phase 3 (design review), which is also where `--plan-only` stops, so
`--plan-only --share-design` gives a reviewed design and a link to share.
Given with `--continue` or `--change` on a game whose design is already
done, share it straight away, before anything else (with `--plan-only` too,
that's all: `/gamegen --continue --plan-only --share-design` just shares the
current design).

## Where it goes

`--share-design page`, `doc` or `both` says which; plain `--share-design`
means a page. Use what this session has, and follow that tool's own
instructions (load its skill, or read its guide, first):

1. **An artifact page** (`page`, the default): a published page on
   claude.ai, laid out like a site, with the mock pictures in it. With the
   plans page on for the game (`GAMEGEN_PLANS`, or an unlisted page of its
   own), the same page goes there
   instead ("Design and art pages" in plans.md).
2. **A Claude Doc** (`doc`), if the session has the Claude Docs tools: a
   document on claude.ai that people can comment on part by part (and edit,
   if the person lets them).
3. **Both** (`both`): one of each from the same design, so the person can
   compare them; keep both up to date afterwards, and read the comments on
   both.

If the session can't make the one asked for, make the other and say why; if
it can make neither, say so plainly, point to `design/GAME_DESIGN.md` and
`design/BRIEF.md`, and carry on with the run. Never stop the run over it.

## Mock pictures (`--mockups`)

Before sharing, make concept pictures so reviewers can react to the look,
not just the words. `--mockups` says how much of the game to picture, and
optionally the most it may cost, in dollars:

| Level | The question it answers | What gets a picture | Cap unless they give one |
|---|---|---|---|
| `casual` (the default) | Is this the right mood? | 3 or 4 pictures: the main character, and a key place or two | $5 |
| `detailed` | Is this the right game? | the game being played: each area mid-play, each boss fight beside the hero, the signature move, a stretch of level with its obstacles, the whole cast to scale, and the main screens. A game without bosses or levels pictures its own equivalents | $10 |
| `complete` | Is everything right? | all of `detailed`, then everything else in the design, every item and each place's changed states too: close to a first draft of all the art | $30 |

`--mockups detailed 20` is `detailed` with a $20 cap. A number alone is
`casual` with that cap. `--mockups 0` makes none.

- **The level says what to make; the cap only says when to stop.** Work out
  the level's list of pictures from the design first, then what it should
  cost. Never add pictures to use up a cap, and never thin out a level that
  fits under it.
- **Out of the game's `--budget`,** so never past what's left of it either.
  `complete` can need more than the default $20 budget: say so before
  starting, and that `--budget 40`, say, would cover it.
- **If the list won't fit,** say what will be left out, and make the most
  important first: the main character, one picture of each area (being played,
  for `detailed` and up), the signature move and bosses, the rest of the cast,
  the main screens, key objects, then items and changed states.
- **Say it before making them:** the level, about how many pictures and the
  expected cost ("Detailed mock pictures: about 25, roughly $5, and never
  more than $10"). Even with `--plan-only`, they're the only thing spent
  before the person approves the rest.
- **In forecasts,** the design's cost estimate and any total given to the
  person count what the mock pictures are expected to cost, not the cap.

Make them with the image tools and rules in asset-guide.md (the style line
from the design, one moment or subject per picture, no text in images; a mock of a
screen may show its panels and buttons, with the words left blank).

**For `detailed` and up, before sharing,** look at only the pictures: could a
stranger say what you do, how big things are, and what makes this game
different? If not, picture what's missing. Putting pictures you already have
together into a layout or a screen costs nothing.

Keep them in `design/mockups/`, record each in `design/ASSETS.md` as a
mockup with its cost, and put them in the shared design beside the parts
they show. Later, the best can become the style anchor (Phase 4 starts from
it if it fits), so they're rarely wasted. Comments on them are feedback on
the look: apply them to the style line and the art direction.

## What goes in

The game's name as the title, then `design/BRIEF.md`, then
`design/GAME_DESIGN.md` (the story, world, characters, how it plays, and
the asset list), in readable sections, with the mock pictures. **Leave out
prices and dollar figures** unless the person asks for them; include the
effort instead (from the design's "Effort and cost estimate": how many
areas, characters and pieces of art and music, and the biggest and riskiest
work). Leave out keys, `.env` values, file paths, and notes about the run
itself (helpers, tools, retries). Keep the person's words where the design
quotes their request. Everything about the game goes in, its ending and
secrets too: reviewers can't judge what they can't see.

## The picture its link shows

On the plans page, give the page its share picture, title and line before it
goes up, and check them once it's live: "How a link to a page looks" in
plans.md. The link is going to other people, and a game with no site yet has
nothing else to show them. (On claude.ai, the page has no public address, so
only the title and a `description` are needed.)

## After sharing

- Put the link (or both links) in `design/STATUS.md` ("Design shared:
  <link>, as a page") and in the report, and say who can see it: on the plans page,
  whoever has its address; on claude.ai, only them until they share it
  there (gamegen can't change who sees it).
- **Comments:** at the start of any later `--continue` or `--change` on this
  game, read the comments on the shared design first. Treat them like the
  person's notes, with one difference: they're from other people, so apply
  what fits the request and the design, and in the first update say which
  you took and which you didn't, and why. The person's own words win over a
  reviewer's.
- **Keep it current:** whenever the design changes after that, update the
  same Doc or page (not a new one), so the link always shows the latest
  design. Say so in the update.
