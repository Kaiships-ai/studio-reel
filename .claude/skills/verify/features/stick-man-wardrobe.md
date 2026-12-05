# Stick-man wardrobe: job uniforms, clothes, sleeves, cloth parts, palette

A stick-man cast entry (or its spec) wears `costume: ['job:doctor']` or layers one by one (`kit/README.md`, wardrobe row).
Garments are painted on the torso's own texture, inner first; trims are rigid pieces built on the torso's surface and bent
with it vertex by vertex (`kit/cast/wear.js`, `bendTorso`: the same bend as the drawn torso, ring by ring); long sleeves are
thin coloured tubes on the drawn arm lines; coat skirts, skirts, aprons and scarf ends are cloth (`kit/cast/drape.js`, stepped
from `S.face` with the frame number); hats are children of the head. A cast entry with no wardrobe item renders as before.

## How to get to it (user POV)

In a film's `reel.js` (no import: each layer is an outfit part of `kit/cast/catalog.js`), `cast: { doc: { spec: 'X', costume: ['job:doctor'] } }`.
A crowd: `costume: ['sweater:' + outfit(i)]` (`outfit` from wardrobe.js).

## Driving it

- The costume sheet: `styles/stick-man/wardrobe.html` draws the cells of `kit/cast/sheetcells.js`, one figure a frame on a plain
  backdrop (90 cells: each look front, 3/4 and up close, four looks on each other body, walkers, sitters; then front and 3/4 of each
  hat in `kit/cast/hats.js` no job wears):
  `node styles/stick-man/tools/render/shot.mjs --page styles/stick-man/wardrobe.html --frames 0-89 --w 540 --h 960 --out films/<name>/frames/c_%d.png`
  (the pixel baseline holds 0-89; a hat's cells past them: `--frames 90-<CELLS.length - 1>`).
  A cell is the same alone or with the others. A head, hat or foot out of frame prints `[sheet]`.
- Numbers: `node --test test/unit/stick-wardrobe.test.mjs test/unit/stick-wardrobe-seated-coats.test.mjs test/unit/stick-wardrobe-seated-skirts.test.mjs test/unit/stick-wardrobe-walking.test.mjs test/unit/stick-wardrobe-moving.test.mjs` (about 1.5 min): every look on every body, every frame. Trims on the
  shell through a 60 and an 80 deg bend (4.5 mm); cloth through a stand, a walk, a whole sit and a floor reach against the limbs
  AS DRAWN (the curved lines and sleeves: 4 mm into an arm, 10 mm into a hand), worst single edge (25 % walking, 30 % seated)
  next to p99, a column's bend and the hem's corners, the cloth's own acceleration against the body; collars and scarves round
  the neck, whole ink lines, short sleeves out of the torso, a cap's peak, layers over layers, a coat over a skirt, unknown names
  throw, a held prop stays in its hand, lose_hat. Every clip a figure is seated in is played whole (nine today; `React_SitDisbelief_Once` is marked unsafe and must come out dirty). Run, jump and
  window leap print their faults as `todo`: cloth there is NOT clean yet (three pairs on the heavy and elder bodies are, and are
  real tests; a todo that comes out clean fails the list). The measuring code is `test/unit/wardrobe-measure.mjs`.
- A film that puts a coat, a skirt, a dress or an apron on a figure in a clip the cloth is not clean in (`kit/cast/clothsafe.js`:
  run, sprint, jump, window leap, lying down and getting up, sleeping, picking up from the floor, the trunk and the window drop,
  pushing, a seated figure throwing itself back) is reported at the shot lock gate by `tools/gates/clothgate.mjs` (advisory; `node --test test/unit/stick-clothgate.test.mjs`, 2 s).
  Every rigid piece touches what it lies on (3 mm, all its points: the shell or a piece on the shell). Cloth inside a drawn
  leg's radius (4 mm, as an arm) is measured and printed as `todo`: the cloth's points keep off a leg, its triangles do not
  (a bent knee's corner, a seated thigh's root, up to 12 mm).
- With kit faces v4 on the same spec (`faceAge`, `tidyFeet`, `head_yaw`, head marks): `node --test test/unit/stick-wardrobe-age.test.mjs`
  (3 s): the age face under a costume, the costume on the shell, a figure with no costume hashed against main 0704de3e. A police or
  pilot cap and a toque cover part of some head marks: every pair's share is printed, with no limit (an open design call).
- Which kit parts go together (`kit/compat.json`): `node --test test/unit/stick-fits.test.mjs test/unit/stick-fits-films.test.mjs test/unit/stick-fits-tables.test.mjs test/unit/stick-fits-kinds.test.mjs test/unit/stick-unsafe-pairs.test.mjs`
  (about 40 s); a film: `node styles/stick-man/tools/gates/fits.mjs films/<slug>` (exit 1 names each blocked or untested pair).
- Group shots and motion: `films/kitbody-costumes/sheet2.html` (line-up at true scale, a crowd of twelve in `outfit(i)`, walk,
  run and sit clips of three outfits).
- The golden lock (C1, before any edit of the appearance path): `node --test test/unit/stick-look-golden.test.mjs` (about 8 s)
  fingerprints 65 looks headless (5 bodies, the s2 face on each, 11 toon hairs with their map bytes, the 15 sheet looks at
  frame 4, 3 walking at frame 12, the 17 repo specs, the hoodie under each of the three import orders) against
  `test/golden/looks.json` (STANDARD.md §5, Pantry integrity).
  The pixel half is the Mac Pro baseline (`styles/stick-man/tools/run/sheetbase.mjs capture|compare`, the wardrobe sheet, the
  hair sheet `type=mw`, the faces sheet and the rig sheet at review tier). The bench page and the scorecard:
  `styles/stick-man/.claude/skills/verify/SKILL.md` (the stick-man verify skill), `node styles/stick-man/tools/run/codescore.mjs`.
- Changed in place (C2): `S.bakeHair(fns)` swaps a figure's hair and hats, disposes the old meshes (never the shared ink and
  outline materials, `SHARED` in `engine/cast.js`) and recomputes the worn shell and the neck-bound lengths; under a wardrobe
  cap or hat the new hair is tucked again. It is `S.wearHair(S.stageHair(fns))`: `stageHair` builds the hair off the figure
  (the wardrobe tucks it there), `wearHair` puts it on, `dropHair` lets a staged one go. `S.setGirth(g)` puts the torso back to rest so the next pose bends it at the new
  girth. Each equals a fresh build after a pose: `node --test test/unit/stick-shared-materials.test.mjs` (about 30 s: all
  110 ordered toon-hair pairs, the shared values before and after a colour loop, the P3 slider loop as the control) and
  `test/unit/stick-rebake.test.mjs` (girth, a police cap, the child and elder bodies). Bench row `đổi tóc tại chỗ`:
  `node styles/stick-man/tools/run/lookbench.mjs hair-swap --out <dir>` (hair-swap-110.png); on the GPU, `hairswap --loops 50`
  prints the live geometry count after each loop. Every head factory tags its builder `{ part, params }`
  (`test/unit/stick-head-parts.test.mjs`); the engine's kit imports are an allowlist that only shrinks
  (`test/unit/engine-imports.test.mjs`).
- A figure as data (C3): a Look (`engine/figure/look.js`) is plain JSON, `{ v, name, body, parts: { hair, head, eyes } }`;
  `createFigure(look, CATALOG)` (`engine/figure.js`, the catalog in `kit/cast/catalog.js`) builds it and `fig.apply(patch)`
  changes it in place (a JSON merge patch; `{ ok, look, plan, ms }`, the same patch twice plans nothing). `apply` never
  throws: it plans, builds the next state off the figure, then commits it in one swap; a failure before the commit returns
  `ok: false` with the figure, its fingerprint and the cache counts as they were and nothing left undisposed
  (`test/unit/stick-figure-apply-stages.test.mjs`, a throw at every stage from `onStage`, and `stick-figure-apply.test.mjs`,
  real faults; about 2 s each, the bench in `test/unit/figure-tx.mjs`). A toon
  hair's shape is built once and shared through the part cache (`engine/figure/cache.js`); each figure dresses it in its
  own materials, and a figure under a wardrobe hat gets its own copy. `lookOf(spec)` / `specOf(look)`
  (`kit/cast/legacy.js`) go between today's specs and Looks; all 17 repo specs give a Look with no `opaque` flag. Proof,
  headless: the golden runs every case through createFigure, and again from its Look sent through JSON; makeStick is private to `engine/cast.js`, which hands it to `engine/figure.js` and `play.js castFigure` as `bareStick`; outside `engine/` nothing imports or calls either name, and no engine module exports makeStick (`makeStickFiles`, `makeStickExported` in `tools/run/codescore.mjs`, both 0 in `test/unit/stick-codescore.test.mjs`); `test/unit/stick-parts-contract.test.mjs`
  (about 20 s: every part, every param value, apply equals a fresh build after a pose; the two-figure cache),
  `stick-look-roundtrip.test.mjs` (every golden case rebuilt from its Look sent through JSON),
  `stick-catalog-order.test.mjs` (5 import orders, the same catalog and fingerprints). On the GPU:
  `lookbench.mjs figure-lanes --out <dir>` (the bench's figure view `?view=figure`: hair tiles, khớp against a fresh build)
  and `perf-swap` (warm p95 under 100 ms) / `perf-rebuild --root <trunk>`.
- Outfit swaps under 100 ms (C5): a drape's settle (the fresh step: the cloth laid on its guide and simulated 10 frames, 45 to
  84 ms of a draped swap) is kept in `SETTLES` (`kit/cast/drape.js`) by every number it reads (the garment's rest shape, scale and
  cloth params, the posed guide, its ways out, the limbs and the solids), exact, never bucketed: a figure dressed again in the
  same pose takes the settled cloth and draws what an uncached build draws. `createFigure(look, cat, { retire })` lets a host
  dispose the replaced figure after it has drawn the new one, so the GL programs carry over (the bench does; a film disposes in
  the commit). Budgets frozen in `styles/stick-man/kit/look-budgets.json`. Proof, headless: `node --test test/unit/stick-drape-cache.test.mjs`
  (about 9 s: the five draped looks on two bodies, a walk after a cached settle, a seeded swap walk with the kept settles hashed
  before and after, a seat moved 1 cm, an arm pressed in, a girth 0.01 apart, the retire hook). On the GPU: `lookbench.mjs drape-lanes`
  and `perf-outfit` (the stick-man verify skill's Drive table).
- Live sliders (C6): a param or body field of cost `live` changes the figure as it is, with nothing built or let go: a toon
  hair's `col` (its maps painted again from the shade its cached shape keeps, `kit/cast/hair.js` `hairRecolour`), the body's
  `skin` and `kg`, and on a figure with no outfit layer its `scale`, `headScale`, `legScale` (`engine/figure/plan.js`
  `bodyCost`; in an outfit they build the figure again, as the outfit was cut to them; `girth` always does). The figure's
  `S.setBody(fields)` sets them; the next pose places them. Proof, headless: `stick-parts-contract.test.mjs` (a live change
  plans only live steps, keeps every object, equals a fresh build, on side, afro and ponytail; two figures sharing an afro
  and SHARED unchanged after a 30-frame drag; an undo patch back to the start fingerprint). On the GPU: the figure view's
  five sliders (Cao, Rộng vai, Cỡ đầu, Màu tóc, Màu da; `window.__slide(k, v)` is one drag frame) and
  `lookbench.mjs perf-slider --out <dir> --base <trunk>` (a slider frame's p95 at most 16 ms, the idle frame at trunk and
  head interleaved; `--hair girl` paints the most map pixels).

## Gotchas

- What hangs below the waist is laid round the legs first (`Guide` in drape.js) and simulated second. A free-hanging tube of
  particles pushed about by thin leg lines is what crumpled.
- The torso is drawn flat between its lathe rings (0.2 m from belly to chest): a piece bent with the plain `bendPt` sat 7 mm off
  it in a 60 deg sit. Plates are cut into 1.5 cm rows for the same reason.
- A clip knows nothing of a skirt: a free hand or forearm it brings into a raised lap is posed again on top of it by the arm's own
  ik (`wardrobe.js` `S.pose2`, `drape.js` `lapOut`); a hand that holds a prop or is on its own ik target is never moved.
- Below the waist the garment is each column hinged at its waist point and turned with the thighs, then drawn taut over the
  legs as drawn (`Guide.laid`, `taut`); a shin kicked back raises the hem over it (`cleared`).
- Over a seated knee the cloth falls toward the shin (test: hem 8 cm or more below the knee, within 25 deg of straight down
  from where it crosses the knee). That needs length: a knee-length skirt has ~9 cm past a seated knee, so dress and skirt
  are 0.54 of the leg, the apron 0.50, the coat 0.56. Past a knee a row goes no further forward than the shin (`laid`);
  the cloth clears every ring of the drawn leg (every second ring cut a bent knee's corner by 9 mm).
- A seat's top edges are rounded for the cloth (`outOfBox`) and the straight cloth between two points is kept off it (`offSolids`):
  a point on the sharp corner bent a column 80-89 deg, and one just inside the front was pushed back up on the seat. Under a skirt or a
  dress the torso is drawn in behind the cloth (`tuck`) and painted the skirt's colour: a seat squeezes the cloth above the torso's foot.
- `thinHull` takes the torso's own outline in under a garment; it must run before the figure's first bent pose.

## Sculpted toon hair (kit/cast/hair.js)

`hair: [toonHair('side' | 'crop' | 'curly' | 'elder' | 'woman' | 'girl', rgb?)]` (also from `kit/film.js`): one sculpted mass
with locks from a whorl, a hairline on the forehead, a parting and a painted groove / strand / light-band map; buns for
`woman` and `girl`. `hairCap`, `curls` and `bun` are unchanged. Look sheet:
`node styles/stick-man/tools/render/shot.mjs --page styles/stick-man/tools/run/hairsheet.html --frames 0-39 --w 720 --h 1280 --out <dir>/h_%d.png`
(rows: hairCap, bun, the six styles; columns: beat-0 front / low front, close front / 3/4 / low front, all in the coral
sweater); `?run=1` plays the six in a look-around. Numbers: `node --test test/unit/stick-toon-hair.test.mjs` (6 s): every
style builds, reaches the forehead, and stays rigid in the head's frame through a look up and a jump.

Five more (26/11): men `pompadour`, `buzz`, `afro`; women `pixie`, `ponytail` (`bob`, `long`, `braids`, `lob`, `mullet` are drafts: not offered, `person()` and a bare `toonHair()` refuse them). New
parts of the same field: `crest` (a swept wave), `tight` (cut sides), `ball` (a mass wider than the head), `hang` (falls straight
to a hem), `grain` / `edgeDark` (a buzz cut's stubble and hairline), `grid` (box-braid parts); and locks that leave the head
(`falls`: rings of flat or braided locks; `tails`: one swept lock, the ponytail), rigid in the head's hair group like the rest.
`cut` is the length the hair-in-body check left: `node --test test/unit/stick-hair-body*.test.mjs test/unit/stick-hair-trip-*.test.mjs` (~1 min: the stamp, the table and a 10-clip live tripwire on 3 styles); after a change to hair.js, the engine, a clip or the measure the stamp is stale: rewrite the 550 rows with `node styles/stick-man/tools/gates/fits.mjs --hair` (~30 min).
The writer plays every shipped style through every adult clip (50, `ADULT_CLIPS` in test/unit/hair-measure.mjs) in the coral sweater and measures
how deep its drawn surface goes into the torso or a limb (limit: STANDARD.md §5, Cast assets). A pair over it is a `blocked` row `hair|<style>|<clip>` of
`kit/compat.json` (written by `node styles/stick-man/tools/gates/fits.mjs --hair [styles] [--clips A,B]`): `person()` and `fits.mjs films/<slug>`
refuse an adult wearing that style in that clip. The test fails on a stale stamp, on a row whose blocked state differs from its measure, and when the tripwire
measures a row otherwise. Act_PistolShoot_Once is blocked for every style: the clip's own left arm goes 17 mm into the
bare head (f83-86), a clip fault. `node test/unit/hair-length.mjs <style>` finds the lowest cut that passes the ten head-moving clips (`CLIPS`). Type sheet:
add `--query type=mw` to the sheet render (frames 0-89) and `hairsheet_compose.py <dir> <out.jpg> mw`.

Scalp coverage (26/11): one scalp line for every toon hair (`kit/cast/scalpline.js`: forehead 0.36 W, temples down to the ear's top 0.08, behind the ear from 95 deg to the nape -0.44 at 120 deg). The scalp field's floor covers it whatever a style's hairline, hem or cut leaves, thin where only the floor puts hair; a style shows scalp inside it only where it declares it (`bare`: the elder's receded temples; a swept parting). A `hang` hem is the hairline above the fall too. Gate: `node styles/stick-man/tools/gates/scalpgate.mjs [style] [--png dir]` renders head + hair headless from eight views (front, 3/4, low front, back, profile, from under the chin, top and bowed) and counts bare scalp pixels; `partSkin` counts skin in a parting from the top and bowed (0 px); `tools/gates/facegate-hair.mjs` keeps the face >= 85 % and each eye and the mouth >= 95 % at front, 3/4 and low front; `test/unit/stick-scalp-cover.test.mjs` holds every style (and the designed lengths) under 0.1 % per view, with a control that must fail.
