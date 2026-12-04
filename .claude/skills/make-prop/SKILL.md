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
| 1 | Analyse | Read the order line and its spec sheet: what the camera sees, how big on screen, held or set, which shots. Tier it: **hero** (fills a third of a frame or is held: sculpt + paint), **standard** (mid ground: shape + painted map), **background** (silhouette + one colour). | the order and spec sheets that stations 1-2 (`breakdown.mjs`, `spec.mjs` in `styles/stick-man/stations/`) wrote; rick's frame of the shot | `brief.md` part 1: tier, size, shots, reference frame |
| 2 | Plan | Pick the path (table below). Find the height kind in `PROP_HEIGHT` and the front rule in `FRONT` / `NO_FRONT` (`kit/props/sizes.js`): a prop with no row there cannot pass, so add the row first: its own kind with the real thing's range and its source, never the `ANY_SIZE` kind. Budget: `propTris` (every prop, code-built or .glb) and `fileBytes` (a .glb) in `tools/gates/props.limits.json`, the one copy the spec sheet, assetdoctor and the importer read (pinned by `ledger.mjs`: a raise needs Kai). | `kit/props/sizes.js`, `tools/gates/props.limits.json` | `brief.md` part 2: path, kind row, front rule, budget |
| 3 | Brief | One page: name `<place>/<slug>`, size w x d x h m, palette sampled from rick's frame, the parts list (silhouette first, then breaks, then detail), done-when = assetdoctor PASS + dailies looked at beside the reference. | this file's art bible | `brief.md` complete, before any modelling |
| 4 | Delegate | CODE: the craft library. BLENDER: skills `prop-artist`, `sculpting`, `hand-painted-style`, `asset-optimization`, `export-pipeline` (and `blender-director`'s references for MCP). | skills | the maker function or the .blend |
| 5 | Make | CODE: a maker in `kit/props/<group>/` that builds a THREE group from `kit/props/craft/` helpers, added to `BUILT` with `Object.assign` in `kit/props/built.js`, each entry `{ id, size: [w, d, h], make(k) }` (`docs/PROPS.md` § Add a prop); run `test/unit/stick-props-catalog.test.mjs` and look at it with `tools/run/propsheet.mjs --view front|back` before the doctor. BLENDER: `get_addon_status`, `get_scene_info`, model, `look` at it, export to `films/kit-props-src/<id>/<id>.glb` (the importer's `--src`). Add a row to `styles/stick-man/assets/props/list.json`: `id`, `place`, `name` (the slug is made from it, lowercased and hyphenated), `size_m` (w x d x h in metres: the importer scales the model to it), `source`, `source_url`, `author`, `licence` (our own model: `CC0 1.0`, source and author us, `source_url` the PR; the importer refuses any licence not starting `CC0`). From the repo root, headless: `Blender -b --factory-startup --python styles/stick-man/tools/run/import_props.py -- --ids <id>`; it writes the kit .glb, `manifest.json` and `LICENSES.md` (`styles/stick-man/docs/PROPS.md` § Add a prop). A wrong turn, front or size is fixed in the importer's tables (`ROT`, `ORIENT`, `SIZE`, `BUDGET` and the others `docs/PROPS.md` names, in `import_props.py`); never edit a .glb by hand. | `kit/props/craft/`, Blender MCP, `import_props.py` | the prop in `catalog()` |
| 6 | Check | Static: `assetdoctor.mjs <place/slug>` (every condition but the dailies). Dailies: `node styles/stick-man/tools/run/dailies.mjs <place/slug>` on the Mac Pro (the projob line is in `dailies.mjs`'s header: `add --id dailies-<slug>-<HHMM> --kind gpu --sha <sha> --film dailies -- node styles/stick-man/tools/run/dailies.mjs <place/slug> --out {out}`), then look at the stills and `close.jpg` (the prop alone, framed to its size: what station 5's judges read the object, colour and pattern on) beside rick's frame. Fix and repeat; after 3 failed rounds on one condition, rethink the approach, never the limit. | `assetdoctor.mjs`, `styles/stick-man/tools/run/dailies.mjs`, `tools/run/projob.mjs` | `doctor.json` PASS, stills, mp4 |
| 7 | Deliver | PR with the doctor table and the stills; the proof page shows the stills at once, marked "chờ soát độc lập". Station 5 (`accept.mjs` in `styles/stick-man/stations/`) is a dry run, advisory: never a gate yet (`test/unit/stick-stations-advisory.test.mjs`); a .glb runs through it with `--asset <file>`, a code-built prop with `--built <place/slug>` (measured from the kit build, as assetdoctor measures it: no export, no file size). | `gh`, `assetdoctor.mjs` | PR |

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

Measured (sp-experiment 02/12: five props, three paths each, the same order, references and model; a blind rank by three
judges per prop, first = 3 points, 45 at most; dev notes `~/.claude/orchestrate/dream-studio/p1q/final/exp/RESULT.md`,
outside the repo): CODE with this skill 36 points, 10.4 min and $2.29 a prop; free hands (all five chose three.js) 38;
BLENDER with this skill 16, 12.9 min and $3.06, last on 14 of 15 ranks and first on none. Every path passed assetdoctor.

| The prop | Path | Why (measured) |
|---|---|---|
| Every kind: a hand prop, furniture, a vehicle, an animal, a flat piece | CODE: the craft library | it won or tied every kind; Blender won none |
| Organic: a head, an animal, a statue, food | CODE: sculpt (signed distance + surface nets), painted gradients; never BLENDER | the importer clusters colours to 8 flat ones: the Blender pigeon came out in patches (blind: last 3 of 3) |
| A vehicle, a machine with many parts | CODE: lathe, extrude, tubes; never BLENDER | the code bicycle ranked first 3 of 3, the Blender one last 3 of 3 |
| A small hand prop (a watch) | CODE | the Blender watch: 3 of 45 points, read "wrong object" on the wide and the close view |
| Flat with a pattern (a mat, a rug, a banner) | CODE: the pattern painted on the face, never cut as holes | the ink outline turns small real holes into black dots (the code and the Blender doormat both) |
| An everyday object any shop sells | the CC0 catalog first (`assets/props/list.json`, imported ones in `manifest.json`), else CODE | a new one is one list row |

BLENDER stays a path for what code has not built yet; no kind has measured it better.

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

## A set for a place

oneline's place step (`styles/stick-man/tools/run/oneline-places.mjs`) calls this skill when a script's place names no set
the pantry has (`stations/places.mjs` `placeFits`: a kit world or an accepted set only when one of the place's noun groups has a
phrase's head noun and qualifiers and no other qualifying noun, at the set's hour and the place's era). The
brief gives the place `{ id, what, era, palette, time }`, its order line and a reference photo of the real place.

- **One file**: `styles/stick-man/kit/sets/places/<id>.js`, nothing else. Its first export is one line of JSON,
  `export const PLACE = {...};` with the keys `SET_KEYS` in `stations/places.mjs` names: `name`, `words` (the phrases a
  later place must name to stand in this set: its kind with the nouns that qualify it, "village bullring", never a near
  one), `time` (`day` or `night`, as the brief says), `era` (the brief's era as written: a file left by a stopped run is
  reused only for a place of its era),
  `dark` (true), `practicals` (the lamps, fires or signs a dark promise puts out), `lightAt` (where a light promise turns
  one on), `srcR`, `about`. Then `export async function make(c)`.
- **What `make` gets** (`kit/sets/worlds.js`, the `place` branch of `build`): `c.THREE`, `c.K` (the set kit: `box`, `cyl`,
  `sphere`, `card`, `mat`, `glow`, `skyDome`), `c.B`, `c.r` (seeded random), `c.tex`, `c.SURF`, `c.room`, `c.windowY`,
  `c.put(catalogName, [x, y, z], yaw, opts)` (a kit catalog prop), `c.piece(kind, [x, y, z], yaw, opts)` (a `dress.js`
  piece), `c.practical(kind, [x, y, z], colour)` (`lamp`, `neon`, `chand`, `fire`, `bulb`: call it for every
  `PLACE.practicals` point), `c.light`, `c.glowMat`, `c.lit`, `c.loadP(names)` (load catalog props first), `c.place`.
- **The world grammar** (`kit/sets/worlds.js` header): Blender metres, z up; the lead starts at x 0, y -0.6 and walks +x
  (at most 8 m); the camera stands on -y looking +y; the back plane is at y 4-12; practicals behind the lead's line
  (`setFaults` holds y ≥ 1.5); nothing on the camera side (y < -1.2) near the path; a ground plane and a sky dome (or a
  ceiling) so no frame shows the void. Read `hall()` and `ruins()` in `kit/sets/worlds.js` before writing.
- **The look**: the palette from the brief, the art bible above (volume, painted maps, ink never black), randomness only
  from `c.r`, every map a kit canvas: imports only `three` and `/styles/stick-man/kit/` modules, the page only through `c`, no loader,
  dynamic import, network call, URL, `data:` string or file name (`outsideFaults`; a set's licence is `own` only then). Hero pieces of the place (a
  barrier, a gate, the stands) come from the craft library.
- **No comments** in the set file: names and calls say what each block builds, and `tools/lint/comments.mjs` fails a
  comment line that no comment-sicko report keeps.
- **Done when**: `node styles/stick-man/stations/places.mjs check <id>` says PASS and
  `node styles/stick-man/tools/run/setdailies.mjs <id> --out <dir>` renders stills that read as the place beside the
  reference photo. The place step then runs the spec sheet and station 5 (`accept.mjs --set <id>`) itself.
- **Called by the place step**: the maker runs locked (`makerArgs` in `oneline-places.mjs`): no shell, no web, its own folder
  as its cwd, and it may write only `./<id>.js` there. The step copies that file to `kit/sets/places/<id>.js`, then runs
  the check, the render and station 5 above for it.

## Never

- Loosen a limit or add a name to an allow list (`DARK.ok`, `BLACK_OK`, `ANY_SIZE`) to pass: those lists only shrink.
- A licence other than CC0 (our own work is written `CC0 1.0`); a download from a source that names none.
- Run a render on Kai's Mac when the Pro is up; a render is 720p review size.
- Change the default look: a new prop is behind its own name, the look golden (`test/unit/stick-look-golden.test.mjs`)
  stays the same.
