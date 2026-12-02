---
name: make-prop
description: Make one missing kit prop (a line of the order sheet the pantry lacks) so it passes every machine condition on the first try, in the kit's hand-painted look, at its real size, and joins the pantry with its proof. Two paths - CODE (the craft library kit/props/craft/, sculpt + lathe + paint) and BLENDER (Blender MCP to a CC0/own .glb through the importer). Seven steps from blender-director, each ending in a tool. Use when a reel's order sheet has missing[] lines, or Kai or Studio asks for a new prop, set piece or hero prop. Trigger: /make-prop
argument-hint: "<place/slug> <what it is, the shot it is for>"
---

# /make-prop

Station 3 of a missing prop (dev only): order line in, a pantry prop with its proof out. Every number below lives in the
code it names; this file never repeats one. Work in a fresh worktree from `origin/main`; a prop lands by PR (an
independent reviewer says CLEAN, CI green, ≤ 3 rounds).

Paths: station files are `styles/stick-man/stations/`, `kit/props/hall/` and `kit/props/castle.js` under
`styles/stick-man/` (all on main), and so is `kit/props/craft/` (#258). Not on main until they merge: `assetdoctor.mjs`,
`lib/propmeasure.mjs` (`styles/stick-man/tools/gates/`, #256) and `dailies.mjs` (`styles/stick-man/tools/run/`, #260);
before then, work from a branch that holds them. `projob.mjs` is the repo's `tools/run/projob.mjs`; on the Mac Pro it runs from that
machine's own checkout, `git pull`ed first.

## The bar

- **Kai's eye**: the rick clip and Ep1 H2 V2.1 side by side, by eye. Hero props move the picture most: the sculpted gold
  dragon head doubled its shots' blind score where a repaint barely moved (dev notes: memory `kai-taste-hero-props`).
- **The machine**: `node styles/stick-man/tools/gates/assetdoctor.mjs <place/slug> --dailies <dir>` says PASS. Every
  condition there has a control that must fail (`--controls`); never loosen a limit to pass (`ledger.mjs`).
- **Pantry only grows**: a prop is added, never edited for one film; a change to an approved prop is a new prop.

## Seven steps (blender-director's frame, each with its tool)

| # | Step | Do | Tool | Ends in |
|---|---|---|---|---|
| 1 | Analyse | Read the order line and its spec sheet: what the camera sees, how big on screen, held or set, which shots. Tier it: **hero** (fills a third of a frame or is held: sculpt + paint), **standard** (mid ground: shape + painted map), **background** (silhouette + one colour). | `styles/stick-man/stations/breakdown.mjs`, `spec.mjs` (order and spec sheet); rick's frame of the shot | `brief.md` part 1: tier, size, shots, reference frame |
| 2 | Plan | Pick the path (table below). Find the height kind in `PROP_HEIGHT` and the front rule in `FRONT` / `NO_FRONT` (`kit/props/sizes.js`): a prop with no row there cannot pass, so add the row first: its own kind with the real thing's range and its source, never the `ANY_SIZE` kind. Budget: `BUDGET` in `tools/gates/lib/propmeasure.mjs`. | `kit/props/sizes.js`, `lib/propmeasure.mjs` | `brief.md` part 2: path, kind row, front rule, budget |
| 3 | Brief | One page: name `<place>/<slug>`, size w x d x h m, palette sampled from rick's frame, the parts list (silhouette first, then breaks, then detail), done-when = assetdoctor PASS + dailies looked at beside the reference. | this file's art bible | `brief.md` complete, before any modelling |
| 4 | Delegate | CODE: the craft library. BLENDER: skills `prop-artist`, `sculpting`, `hand-painted-style`, `asset-optimization`, `export-pipeline` (and `blender-director`'s references for MCP). | skills | the maker function or the .blend |
| 5 | Make | CODE: a maker in `kit/props/<group>/` that builds a THREE group from `kit/props/craft/` helpers, added to `BUILT` with `Object.assign` in `kit/props/built.js`, each entry `{ id, size: [w, d, h], make(k) }` (`docs/PROPS.md` § Add a prop); run `test/unit/stick-props-catalog.test.mjs` and look at it with `tools/run/propsheet.mjs --view front|back` before the doctor. BLENDER: `get_addon_status`, `get_scene_info`, model, `look` at it, export to `films/kit-props-src/<id>/<id>.glb` (the importer's `--src`). Add a row to `styles/stick-man/assets/props/list.json`: `id`, `place`, `name` (the slug is made from it, lowercased and hyphenated), `size_m` (w x d x h in metres: the importer scales the model to it), `source`, `source_url`, `author`, `licence` (our own model: `CC0 1.0`, source and author us, `source_url` the PR; the importer refuses any licence not starting `CC0`). From the repo root, headless: `Blender -b --factory-startup --python styles/stick-man/tools/run/import_props.py -- --ids <id>`; it writes the kit .glb, `manifest.json` and `LICENSES.md` (`styles/stick-man/docs/PROPS.md` § Add a prop). A wrong turn, front or size is fixed in the importer's tables (`ROT`, `ORIENT`, `SIZE`, `BUDGET` and the others `docs/PROPS.md` names, in `import_props.py`); never edit a .glb by hand. | `kit/props/craft/`, Blender MCP, `import_props.py` | the prop in `catalog()` |
| 6 | Check | Static: `assetdoctor.mjs <place/slug>` (every condition but the dailies). Dailies: `node styles/stick-man/tools/run/dailies.mjs <place/slug>` on the Mac Pro (the projob line is in `dailies.mjs`'s header: `add --id dailies-<slug>-<HHMM> --kind gpu --sha <sha> --film dailies -- node styles/stick-man/tools/run/dailies.mjs <place/slug> --out {out}`), then look at the stills beside rick's frame. Fix and repeat; after 3 failed rounds on one condition, rethink the approach, never the limit. | `assetdoctor.mjs`, `styles/stick-man/tools/run/dailies.mjs`, `tools/run/projob.mjs` | `doctor.json` PASS, stills, mp4 |
| 7 | Deliver | PR with the doctor table and the stills; the proof page shows the stills at once, marked "chờ soát độc lập". A .glb (BLENDER) also runs station 5's acceptance: `styles/stick-man/stations/accept.mjs films/<name>/specs/<id>.json --asset <file.glb> --frame <style frame>`, which adds it to the pantry on PASS; a code-built prop has no file for `--asset` and is accepted by assetdoctor plus the review | `gh`, `assetdoctor.mjs`, `accept.mjs` | PR (+ verdict and pantry line for a .glb) |

## The craft library (`kit/props/craft/`)

| module | for |
|---|---|
| `math.js` | `v3`, `clamp01`, `mix`, `smooth`, `hash`, `noise` |
| `sdf.js` | signed distances (`sph`, `ell`, `rcone`, `rbox`, `torusY`), smooth union `smin` / `smax`, `rotX/Y/Z` |
| `nets.js` | `surfaceNets`, `sculptBudget` (a sculpt meshed under its triangle budget), `trisOf` |
| `bake.js` | `bakeSphere`, `paintVerts`, `sphereUV` (paint onto a sculpt) |
| `canvas.js` | `canvas`, `texOf`, `normalFrom`, `INK`, `once` (one map per page) |
| `textures.js` | painted maps: `stoneBlocks`, `planks`, `velvet`, `ironTex`, `flameTex`, `glowTex`, `brushwork` |
| `material.js` | `painted`, `flat`, `metal`, `castPainted`, `glowMat`, `markGlow` |
| `mesh.js` | `mesh`, `lathe`, `extrude`, `boxUV`, `flameGeo`, `settle` (origin to the bottom centre) |

Read a maker that uses them before writing one: `kit/props/hall/sculpt.js` (frog, statue), `kit/props/hall/props.js`
(jar, column, candelabrum), `kit/props/castle.js` (dragon head).

## Two paths

| The prop | Path | Why (measured where we have it) |
|---|---|---|
| Organic hero: a head, an animal, a statue, food | CODE: sculpt (signed distance + surface nets) and painted maps | dragon head, frog, lion, roast passed every machine check and lifted the blind read (allout A2, L2) |
| Turned or cut: a jar, a pot, a goblet, a column, an arch, a window, a door | CODE: lathe and extrude, painted maps | hall jar, column, arcade, candelabrum (allout A2) |
| Cloth that hangs: a banner, a curtain, a carpet | CODE: flat or folded sheet with a painted map | carpet, the one allout A2 line that passed acceptance |
| Hard surface with many parts: a vehicle, a machine | BLENDER, or a CC0 model first | parts and bevels are cheaper in Blender; the importer clusters colours and decimates to the budget |
| An everyday object any shop sells | the CC0 catalog first (`assets/props/list.json`, imported ones in `manifest.json`), else BLENDER | a new one is one list row |

Until the decisive experiment (Part B, three paths x five props) measures minutes, dollars and first-pass rate, pick by
this table; the experiment's numbers replace it.

## Art bible (from the dragon head and the great hall, approved by Kai 02/12)

1. **Volume, never a box.** A hero prop is sculpted (`kit/props/castle.js` dragon: one signed-distance sculpt for
   cranium, snout, brow, cheeks and sockets, a separate open jaw, fangs, swept horns). Turned things are lathed, cut
   things extruded with a bevel. A box is only for what is a box.
2. **Paint the map, not the vertex.** Colour lives in canvas-painted maps: scales as rows of overlapping dabs, each a
   pale crown, a darker rim and a brown ink edge; stone as blocks with mortar and chips; cloth with folds and a fringe.
   The same canvas drawn as a height map becomes the normal map (`normalFrom`), so a lamp catches the relief.
3. **Ink is dark brown or plum, never black** (`INK` in the craft library). No base colour near black or white: the
   doctor's `near-black`, `white-black`, `dark` and `black-area` conditions hold it.
4. **Gold is metal on a painted warm reflection**, kept out of the toon ramp (`userData.noToon`): the toon ramp reads gold
   as wood (set3 round 2).
5. **Palette from rick's frame, sampled**, never guessed: the jar and toads are rick's smooth pale grey sampled from SH010
   and SH020; robes deep blue and brown so figures read off pale sets.
6. **Detail where the camera looks.** Hero: relief + paint + ink. Standard: shape + painted map. Background: silhouette and
   one colour. Spend triangles on the silhouette first.
7. **The catalog contract**: Blender metres, origin at the bottom centre, front to -y, real height of its kind, under
   the budget. Randomness only from `engine/rng.js` (seeded), never `Math.random`.
8. **Characters stay as they are**: a prop never changes a figure; a held prop is sized to the hand (handgrip on the
   dailies).

What the judges still mark down (dev notes: `~/.claude/orchestrate/dream-studio/p1q/allout/*/RESULT.md`; gold as wood: `~/.claude/orchestrate/dream-studio/p1q/set3/RESULT.md`; outside the repo): "3D with hard outlines" against rick's soft flat painting is
the film-wide look layer, not one prop; a path too wide and too saturated; a frame missing rubble and smoke. Fix those in
the look and the set, not by repainting a prop.

## Never

- Loosen a limit or add a name to an allow list (`DARK.ok`, `BLACK_OK`, `ANY_SIZE`) to pass: those lists only shrink.
- A licence other than CC0 (our own work is written `CC0 1.0`); a download from a source that names none.
- Run a render on Kai's Mac when the Pro is up; a render is 720p review size.
- Change the default look: a new prop is behind its own name, the look golden (`test/unit/stick-look-golden.test.mjs`)
  stays the same.
