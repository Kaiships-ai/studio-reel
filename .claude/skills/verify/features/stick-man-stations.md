# Stick-man stations 4-5: order sheet, spec sheet, acceptance, pantry

`node styles/stick-man/stations/breakdown.mjs films/<name>` reads the storyboard and the world bible and writes
`order.json`: every shot's needs diffed against the pantry (`stations/pantry.mjs`); a need is `have` only when an
accepted pantry item of the film's era covers it, else an order line (missing, unproven, blocked); exit 1 while lines are
open. `stations/spec.mjs` writes a spec sheet per order line; `stations/accept.mjs <spec> --asset <file> --frame <png>
--dailies <dir> --judge 3 [--look-anchors <passed.jpg>,<worse.jpg>] [--source <kit file>]` runs its acceptance test
(licence by sha256, real height and a flat piece's width, budget, fits on this file, look measures, style frame, dailies
stills, the main colour against the sheet's box on the reference, and the RIGHT OBJECT checklist of `stations/judge.mjs`:
distinct judges answer object, colour, pattern, size and era yes/no after the evidence they saw, bound to the picture and
reference by sha256, each question by majority). FITS THE LOOK (pairwise against our own anchors, both orders) is
advisory: recorded in the verdict, never a fail. A PASS is kept with its evidence in `stations/accepted/<film>/<sheet>/<asset>/v<n>/` and adds a pantry row; a
check with nothing to read is UNMEASURED. A kept version is never edited; a change is a new version.

## Verify

- `node --test test/unit/stick-stations-advisory.test.mjs` (stations 4-5 are a dry run: a gate naming them fails).
- `node --test test/unit/stick-stations-order.test.mjs` (controls: a pantry calling everything accepted, no era check).
- `node --test test/unit/stick-stations-lookup.test.mjs` (false HAVE 0 on `test/fixtures/station4/gold.json`, hard cases left
  to Kai, #262 review probes new; controls: planner picks, a name from the id, a card-less row, no era, no film, all new).
- `node --test test/unit/stick-stations-accept.test.mjs` (controls fail and never join the pantry).
- `node --test test/unit/stick-stations-judge.test.mjs` (controls: a judge who always picks image 1 is a tie over both orders, a half-size rug fails its width, a gold rug for a blue box fails, a read with no evidence is no read).
- `node --test test/unit/stick-stations-store.test.mjs` (pantry and kept evidence only grow against the base branch; controls: a removed or edited row, an edited or deleted verdict).
- `node --test test/unit/stick-stations-probes.test.mjs` (PR #253 review 3, one case per finding; each fails on fff1dfa2).
