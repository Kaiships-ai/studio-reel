# Stick-man stations 4-5: order sheet, spec sheet, acceptance, pantry

`node styles/stick-man/stations/breakdown.mjs films/<name>` reads the storyboard and the world bible and writes
`order.json`: every shot's needs diffed against the pantry (`stations/pantry.mjs`); a need is `have` only when an
accepted pantry item of the film's era covers it, else an order line (missing, unproven, blocked); exit 1 while lines are
open. `stations/spec.mjs` writes a spec sheet per order line; `stations/accept.mjs <spec> --asset <glb> --frame <png>`
runs its acceptance test (licence, real height, budget, fits, look, blind read): PASS joins the pantry, a check with
nothing to read is UNMEASURED.

## Verify

- `node --test test/unit/stick-stations-advisory.test.mjs` (stations 4-5 are a dry run: a gate naming them fails).
- `node --test test/unit/stick-stations-order.test.mjs` (controls: a pantry calling everything accepted, no era check).
- `node --test test/unit/stick-stations-accept.test.mjs` (controls fail and never join the pantry).
