# Stick-man stations 4-5: order sheet, spec sheet, acceptance, pantry

`node styles/stick-man/stations/breakdown.mjs films/<name>` reads the storyboard and the world bible and writes
`order.json`: every shot's needs diffed against the pantry (`stations/pantry.mjs`). `stations/lookup.mjs` only suggests
candidates (identity card names first, then #262's id word); a need is `have` only after the film's shot check passes one
(`node styles/stick-man/stations/shotcheck.mjs films/<name> --need '<cat>|<name>' --code <id> --dailies <dir> --ref <frame>
--judge 3`: the card's era, film and size by code, then the dailies judged on colour, size and era by `stations/judge.mjs`;
the record goes to `films/<name>/shotcheck/`), else an order line (candidate: still to check, missing: order new, blocked); exit 1 while lines are
open. `stations/spec.mjs` writes a spec sheet per order line (its budget from `tools/gates/props.limits.json`, the one copy
assetdoctor and the importers read); `stations/accept.mjs <spec> (--asset <file> | --built <place/slug>) --frame <png>
--dailies <dir> --judge 3 [--look-anchors <passed.jpg>,<worse.jpg>] [--source <kit file>]` runs its acceptance test
(a code-built prop is measured from the kit build, its file check N/A; the dailies' `close.jpg` carries the colour and
the object questions, the wide strip the size question)
(licence by sha256, real height and a flat piece's width, budget, fits on this file, look measures, style frame, dailies
stills, the main colour against the sheet's box on the reference, and the RIGHT OBJECT checklist of `stations/judge.mjs`:
distinct judges answer object, colour, pattern, size and era yes/no after the evidence they saw, bound to the picture and
reference by sha256, each question by majority). FITS THE LOOK (pairwise against our own anchors, both orders) is
advisory: recorded in the verdict, never a fail. A PASS is kept with its evidence in `stations/accepted/<film>/<sheet>/<asset>/v<n>/` and adds a pantry row; a
check with nothing to read is UNMEASURED. A kept version is never edited; a change is a new version.

## Verify

- `node --test test/unit/stick-stations-advisory.test.mjs` (stations 4-5 are a dry run: a gate naming them fails).
- `node --test test/unit/stick-stations-order.test.mjs` (controls: a pantry calling everything accepted, no era check).
- `node --test test/unit/stick-stations-lookup.test.mjs` (false HAVE 0 after the check on `test/fixtures/station4/gold.json`; the review-3 wrong
  objects of #262 and #264 are candidates and end NOT HAVE; controls: the check skipped, cards blind to era, film and hands).
- `node --test test/unit/stick-stations-accept.test.mjs` (controls fail and never join the pantry).
- `node --test test/unit/stick-stations-acceptfix.test.mjs` (one budget, the close-up, code-built props; controls: a raised
  `propTris` without Kai's row, a hue-turned close-up, a code-built prop over its budget, off its size, or with a map from outside).
- `node --test test/unit/stick-stations-judge.test.mjs` (controls: a judge who always picks image 1 is a tie over both orders, a half-size rug fails its width, a gold rug for a blue box fails, a read with no evidence is no read).
- `node --test test/unit/stick-stations-store.test.mjs` (pantry and kept evidence only grow against the base branch; controls: a removed or edited row, an edited or deleted verdict).
- `node --test test/unit/stick-stations-probes.test.mjs` (PR #253 review 3, one case per finding; each fails on fff1dfa2).
