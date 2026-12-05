# The craft standard (stick-man)

Every stick-man reel is made and judged on one backbone: **12 stations in a fixed order plus one layer** (Kai, 02/12).
Each station has a contract: what comes in, what goes out, and the acceptance test the output must pass before the next
station starts. Under each station are its craft terms, each with a one-line definition, its input and output, the check
that accepts it, and a published source. The eight **place steps** (◆) are how a film builds its world, from the bible to
the air in the shot.

```
1 Script → 2 World bible → 3 Storyboard/Animatic → 4 Breakdown + order sheet → 5 Asset build → 6 Layout/Previs
  → 7 Performance/Animation → 8 Look → 9 Sound → 10 Edit, captions, export → 11 Review → 12 Publish + audience
  layer: Production management (queue, Mac Pro in parallel, minutes and $ per station)
```

## Invariants

| Invariant | What it means | Enforced by |
|---|---|---|
| The backbone is fixed | Order and each station's contract (input, output, acceptance test) never change; measures tighten and tools improve. A station changes only after an A/B on a real film and Kai's sign | review of this file in the PR diff (Kai) |
| Feedback rule | A new fault becomes an acceptance test at the station that caused it, never a new prose rule | `test/unit/stick-rules.test.mjs` (a registry rule with no station fails; a hand copy of a rule fails) |
| Limits only tighten | A measured limit is never loosened without Kai's row, and a registry rule is never turned off without one (its gate stops checking) | `tools/gates/ledger.mjs`, `test/unit/limit-ledger.test.mjs` |
| The pantry only grows | An asset that passed station 5 is reused forever; a film never edits `core/` or `styles/`, only `films/<name>/` | `test/unit/stick-world.test.mjs`, `test/unit/stick-look-golden.test.mjs` |
| A fault is fixed where it was made | A later station's problem goes back to the station that caused it | `tools/gates/stagegate.mjs` (a gate locks only on its own fresh evidence) |

How to read it:
- A check named in backticks is a repo path, under `styles/stick-man/` unless it starts with `test/`, `tools/run/projob.mjs`,
  `core/` or `.claude/`. Its numbers live in that code, never in prose. `test/unit/stick-rules.test.mjs` fails when a
  check named here no longer exists.
- The studio's own patches (an engine number, a platform box) and Kai's taste are the **rule registry**
  (`rules/<id>.json`, one file each), generated into [SKILL.md](SKILL.md) § Rules with the numbers their check uses. Every
  registry rule names its station and a term of this file; CI fails one that does not.
- Today's steps and gates (`[x.y]`, `◇`) are named per station; [SKILL.md](SKILL.md) § Stages and gates runs them.
- For a stick-man film this file and the registry replace the general `DIRECTOR.md` (written for every style).

## 1. Script · `s1`

**Contract.** Input: one line (topic) and the reel type. Output: `script.json` with the reel type, the hook, the beats and
the declared pace (cut pace and face pace for this reel type, then this script). Acceptance: `tools/gates/scriptlint.mjs`
passes and the ◇S independent script tests are fresh. Today: [0.1]-[0.5], [1.0], [1.1]; gates ◇1, ◇S.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Reel type and pace** | The script names its reel type and declares how often the film cuts and how often a face changes, first from the reel type, then for this script | one line → `script.json` type, pace | registry `too-many-cuts`, `face-pace` (station 6 and 7 measure what the script declared) | Murch 2001, *In the Blink of an Eye* (rhythm serves story); Kai 01/12 pace table |
| **Premise and hook** | The first seconds state who wants what and what is at risk, in a picture, before a viewer can swipe | one line → hook line + first shot | registry `hook-window`; `tools/gates/scriptlint.mjs` S5; `tools/gates/prepro.mjs` H1 | Meta for Business, Reels creative best practices (hook in the first seconds); Snyder 2005, *Save the Cat!* (opening image) |
| **Beat outline** | One beat per change; each beat follows from the last by "but" or "therefore"; each scene has a question and the film one climax | premise → beat sheet | `tools/gates/scriptlint.mjs` (escalation, rehook); `tools/gates/prepro.mjs` scene brief | Parker & Stone, NYU 2011 ("but / therefore"); Snyder 2005 (beat sheet) |
| **Setup and payoff** | Everything set up is paid off; everything in the ending was set up | beat sheet → plant list | `tools/gates/scriptlint.mjs` plants | Chekhov, letter of 1 Nov 1889; McKee 1997, *Story* |
| **Ending** | The ending answers the film's question and stops; its form (choice, loop, consequence) comes from the format file | beats → last line | `tools/gates/scriptlint.mjs` S8; `formats/what-if.json` | McKee 1997 (climax and resolution) |
| **Spoken script** | Written for the ear: short sentences, common words, one new number at a time | beats → lines | `tools/gates/scriptlint.mjs` S1-S4; registry `speech-rate` | US Federal Plain Language Guidelines (2011); BBC News style guide (write for the ear) |
| **Fact check** | Every fact and every on-screen claim is opened at its source, recomputed and marked true | script → facts | `tools/gates/scriptlint.mjs` F-checks; `tools/review/claims.mjs` | Silverman (ed.) 2014, *Verification Handbook* |
| **Script test** | Readers who did not write it retell it, attack its logic and compare it blind with the last locked draft; it implies rather than shows harm | script → ◇S reviews | ◇S evidence in `tools/gates/GATES.json`; registry `imply-dont-show` | Catmull 2014, *Creativity, Inc.* (Braintrust); the table read |

## 2. World bible · `s2`

**Contract.** Input: the script. Output: the film's world bible: one place, one era, one palette, the cast (model sheets)
and the colour script. Acceptance: an independent reviewer checks every planned set and figure against the bible at ◇2c;
face designs pass Kai's face sheet. Today: [1.2], [1.3], [1.7], [2.2] faces; gates ◇2c, S1, S2.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| ◆ **World bible** | One place, one era, one palette per film: the architecture, materials, costume and light every set, prop and figure must fit | script → bible (refs, palette, materials, hero pieces, cast) | independent check of every set against it at ◇2c; `bible/check.mjs` for a series with a catalog | Disney Animation, *Process* (visual development), disneyanimation.com/process; LoBrutto 2002, *The Filmmaker's Guide to Production Design* |
| **Model sheet** | Each character is designed once and drawn the same in every shot: proportions, face, hair, expressions; hair and caps rigid to the head | script → cast, face sheet | `tools/series/facesheet.mjs`; `tools/gates/facebeat.mjs`; registry `face-sheet`, `face-default`, `hair-rigid` | Thomas & Johnston 1981, *The Illusion of Life* (model sheets) |
| **Colour script** | The colour and value of every scene planned as one strip before lighting, so the film's colour follows the story | beats → `colour-script.json` | `tools/gates/colourgate.mjs` reads it at station 8 | Amidi 2011, *The Art of Pixar: The Complete Colorscripts* |

## 3. Storyboard / Animatic · `s3`

**Contract.** Input: the script, the bible and the **real voice**. Output: the shot list (`storyboard.json`) and a story
reel (animatic) timed to the voice's words. Acceptance: the story reel is watched at 1x and reviewed (retell, swipe) before
any build; `tools/gates/prepro.mjs` passes at ◇2a. Today: [1.4], [1.5], [1.6], [1.6p]; gates ◇2a, ◇2b (K1).

What exists and what is missing (code read 02/12):

| Piece of the contract | Today | To build |
|---|---|---|
| Animatic from the shot list, voice under, burn-in | `tools/run/animatic.mjs`; whole-film grey previs `tools/run/previs.mjs` | nothing |
| Real voice before the reel locks | only at the lock: `tools/gates/prepro.mjs` V2 fails estimated word times; the animatic itself may be cut on a scratch voice | refuse an animatic build without the real voice's word times |
| Review of the story reel before build | ◇2a evidence (watch at 1x, retell, swipe) as hand-written files, checked for freshness by `tools/gates/stagegate.mjs`; storyboard reviewer `tools/review/board.mjs` | a gate that watches the reel itself (length against the voice, black or frozen frames, burn-in) |
| One-line flow | `tools/run/oneline.mjs` runs script, voice, build, render: **no story-reel stage and no review stop** | a story-reel stage after the voice and before build |

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Story reel** | The boards cut to the real voice and timing so the whole film can be watched and torn apart before anything is built | shot list + voice → `review/animatic_vNNN.mp4` | ◇2a evidence (watch 1x, retell, swipe); `tools/gates/prepro.mjs` V1, V2 | Disney Animation, *Process* (Story; Editorial and Sound "piece together evolving story ideas"); Catmull 2014 (story reels and the Braintrust) |
| **Shot list** | The shot (id, purpose, size, angle, lens, move, story intensity) is the unit of the film, not the voice line | script → `storyboard.json` | `tools/gates/prepro.mjs` C2 (every field) | Katz 1991, *Film Directing Shot by Shot* |
| **Visual intensity curve** | Visual intensity (contrast, size, movement, rhythm) rises with the story, peaks at the climax and releases after it | beats + shots → intensity curve | `tools/gates/prepro.mjs` I1-I4 | Block 2008, *The Visual Story* (intensity, contrast and affinity) |
| **Shot length** | A shot stays on screen long enough to be read | timed reel → shot lengths | registry `min-shot-length` | Pearlman 2016, *Cutting Rhythms* |
| **Show, don't tell** | Each beat is explained by a picture first (event, object, counter, insert); a card comes last; a number gets a picture of quantity | beat → picture per beat | `tools/gates/prepro.mjs` C5; registry `card-load` | McKee 1997 (exposition); Block 2008 |

## 4. Breakdown + order sheet · `s4`

**Contract.** Input: the locked shot list and the bible. Output: a breakdown per shot (cast, wardrobe, set, hero prop,
lights, FX) and an **order sheet**: the breakdown diffed against the pantry (kit props, `assets/props/list.json`, cast and
sets, the fits table `kit/compat.json`) into a list of what is missing. Acceptance: every shot's needs are either in the
pantry or on the missing list, and every pair the film combines is `pass` or `accepted` in the fits table. Today: [2.4];
gate ◇3.

What exists and what is missing (code read 02/12):

| Piece of the contract | Today | To build |
|---|---|---|
| Breakdown per shot | set, cast, props, state, reset only (`BREAKDOWN` in `tools/gates/fresh.mjs`); asset table by asset in `tools/gates/assets.mjs` | wardrobe, hero prop, lights, FX fields |
| Diff against the pantry | `tools/gates/assets.mjs` marks "to build" by a text search over the kit's source; no missing-list file, no fail | **the order sheet**: a diff against the real pantry data (props manifest and list, cast, sets, fits table, bible catalog) that writes `missing[]` and holds the film while it is not empty |
| Fits of every pair | `tools/gates/fits.mjs`, `kit/film.js` `must()` | call it from the order sheet for every cast × outfit × clip a shot needs |
| Pantry index | scattered over `assets/props/`, `kit/cast/`, `kit/sets/`, `kit/compat.json`; Quầy (`quay/`) is a figure editor, not a roster | one pantry index the order sheet reads |
| One-line planner | `tools/run/oneline-plan.mjs` sees one set and two props | read the pantry index |

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Breakdown** | A list per shot of everything the camera will see: cast, wardrobe, set, hero prop, lights, FX | shot list → breakdown | `tools/gates/assets.mjs` A1 (a shot with no fields fails) | CGWire, "Shot casting in a CG pipeline" ("the initial asset list is often identified during storyboarding and refined during layout"); Winder & Dowlatabadi, *Producing Animation* (pre-production planning) |
| **Order sheet** | The breakdown diffed against the pantry: what we have, what must be built; reuse first | breakdown + pantry → missing list | not built yet (see above) | Autodesk Flow Production Tracking (ShotGrid): shots linked to assets; Netflix Animation, "Core Assets" before "Performance" |
| **Fits table** | Only kit pairs measured `pass` or `accepted` go into a film; a pair nobody measured stops it | breakdown → fits rows | `tools/gates/fits.mjs`; `kit/film.js`; registry `fits-table` | Okun & Zwerman (eds.) 2010, *The VES Handbook of Visual Effects* (asset management) |

## 5. Asset build · `s5`

**Contract.** Input: one line of the missing list as a **spec sheet**: reference frames, real size in cm, style
(hand-painted, the bible palette), detail level, load budget, licence (CC0 or our own). Output: the asset in the pantry.
Acceptance: a style frame of the asset beside a character, an AI blind judge against the reference at or above the target,
the real-height and catalog checks; a passing asset joins the pantry and is reused forever. Today: [2.1], [2.2] set and
props, [2.3]; gate ◇3.

What exists and what is missing (code read 02/12):

| Piece of the contract | Today | To build |
|---|---|---|
| Spec sheet | fragments: `assets/props/list.json` (size in m, licence, film need), "Add a prop" steps in `docs/PROPS.md` | **the spec sheet**: one schema (reference frames, size cm, style, detail, budget, licence) and its validator |
| Real size | `PROP_HEIGHT` in `kit/props/sizes.js`, `test/unit/stick-props-catalog.test.mjs` | the spec's size feeds the row |
| Licence | `tools/run/import_props.py` refuses anything not CC0 | a licence value for our own work |
| Style and palette | colour clamps in `tools/run/import_props.py` | a match against the bible palette; "hand-painted" has no measure |
| Budget | one copy, `tools/gates/props.limits.json` (triangles per prop, bytes per file, pinned by the limits ledger), read by assetdoctor, the spec sheet and the importers | per-asset GPU time |
| Style frame with a character | `tools/run/propsheet.mjs` renders a prop alone; `tools/run/lookbench.mjs`, `tools/run/sheetbase.mjs` for cast looks | the asset next to a figure in the set's light |
| AI blind judge vs the reference | `tools/review/judge.mjs` judges whole reels against a reference | point it at the asset's style frame with an asset target |
| Join the pantry | by hand (`tools/run/import_props.py` merges the manifest) | promote on pass |

Note: `tools/gates/importgate.mjs` is the film-code import gate (a film takes only `kit/film.js`), not an asset gate.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Spec sheet** | The order for one asset: what it looks like (reference frames), how big, in what style and detail, at what cost, under what licence | missing line → spec | not built yet | Disney Animation, *Process* (Asset Creation turns "visual development and concept drawings" into models); Netflix Animation Technology ("Core Assets: Modeling, Surfacing, Rigging") |
| **Asset acceptance** | The built asset matches its reference beside a character, at its real size and stance, under a clean licence | asset → pass or fail | `tools/gates/assetdoctor.mjs <place/slug>` runs every machine condition on one prop, each with a control that must fail (`test/unit/assetdoctor.test.mjs`); `kit/props/sizes.js` with `test/unit/stick-props-catalog.test.mjs`; `tools/run/import_props.py` (CC0); `test/unit/stick-prop-roll.test.mjs` | Krasner 2013, *Motion Graphic Design* (style frames); Pixar, The Science Behind Pixar (Modeling, Surfaces) |
| **Real-world scale** | Every prop, set piece and effect is its real size and kind | spec → sized asset | `kit/props/sizes.js`; `tools/gates/shotfaults.mjs` (prop out of scale) | LoBrutto 2002; Block 2008 (size as a depth cue) |
| **Collision parts** | An asset carries its measured solid parts, added to the set only, never one block with open space in it | asset → collision boxes | `test/unit/stick-props-kit.test.mjs`; `test/unit/stick-props-unchecked.test.mjs` | Parent 2012, *Computer Animation: Algorithms and Techniques* (collision detection) |
| **Cast assets** | Faces, hair and costumes stay on model in every view: the eye never stares, hair covers the scalp and leaves the face in sight, cloth obeys physics | design → accepted cast part | `tools/gates/eyegate.mjs`; `tools/gates/scalpgate.mjs`; `tools/gates/facegate-hair.mjs`; `test/unit/stick-hair-body.test.mjs`; `test/unit/stick-hair-seam.test.mjs`; `test/unit/stick-toon-hair.test.mjs`; `test/unit/stick-cloth.test.mjs`; registry `eye-no-stare` | Thomas & Johnston 1981 ("on model"); Baraff & Witkin 1998, "Large Steps in Cloth Simulation" |
| **Pantry** | Every set, prop, effect and verb lives in the shared kit with its rule and measured fits, never for one film's taste | accepted asset → kit catalog | `bible/check.mjs`; registry `kit-catalog` | Okun & Zwerman 2010 (asset management) |
| **Pantry integrity** | An approved asset never changes unseen and one film never shifts another's state | change → golden hash or Kai row | `test/unit/stick-look-golden.test.mjs`; `test/unit/stick-look-swap.test.mjs`; `test/unit/stick-world.test.mjs` | Feathers 2004, *Working Effectively with Legacy Code* (characterization tests) |

## 6. Layout / Previs · `s6`

**Contract.** Input: the shot list, the order sheet's assets and the bible. Output: every shot staged in 3D with its
camera, lens, move, depth layers (FG/MG/BG) and dressing. Acceptance: the independent camera pass at ◇2b and the cut and
camera gates on the previs. The close-up lens is Kai's taste (registry `close-up-lens`); the cut pace is the one the script declared. Today:
[1.6p], [3.1], [3.2]; gates ◇2b, ◇4.

The five C's (Mascelli): camera angles, continuity, cutting, close-ups, composition.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| ◆ **Floor plan** | A top view per place: walls, set pieces, the actors' marks and the camera positions, drawn before anything is shot | bible + shot list → floor plan | `tools/gates/prepro.mjs` (one camera axis per place) | Katz 1991 (floor plans); Disney Animation, *Process* (Layout "stage, block, and shoot the film, shot by shot") |
| **Shot size** | Each shot is one size from extreme wide to insert, chosen for what the viewer must read in it | beat → size | `tools/gates/prepro.mjs` C2 | Katz 1991; Mascelli 1965, *The Five C's of Cinematography* |
| **Camera angle** | Eye level is neutral, so a change of angle must mean something | shot → angle | `tools/gates/cutgate.mjs` C3; registry `low-camera` | Mascelli 1965 (camera angles) |
| **Lens** | One lens set per film, chosen by distance and feeling; a wide lens close to a face distorts it | shot → lens | `engine/camera.js` shot kinds; registry `close-up-lens` | Brown 2016, *Cinematography: Theory and Practice* |
| **Motivated camera move** | A camera moves for a story reason (follow, reveal, push in on a thought), never faster than the eye can follow, and never sits still for long | shot → move | `engine/camera.js`; registry `camera-speed`, `fly-camera`, `still-camera` | Brown 2016 (camera movement); Katz 1991 |
| **Composition** | One focal point, headroom and lead room, a clean background behind the face; nothing important cut by the frame or by the camera's far plane | shot → framing | `tools/gates/prepro.mjs` C3; `tools/gates/cutgate.mjs` C4, C6; `tools/gates/shotfaults.mjs` (far plane, prop leaves view) | Mascelli 1965 (composition); Block 2008 |
| **Staging** | The action reads at a glance at phone size: a clear silhouette, cause before effect, the face open to the lens | blocking → staged shot | `tools/gates/headgate.mjs`; `tools/gates/readgate.mjs` R3 | Thomas & Johnston 1981 (staging); Katz 1991 (blocking) |
| **180-degree rule** | The camera stays on one side of the line of action and crosses it only in a legal way (the camera moves across in the shot, a figure crosses on screen, a neutral shot on the line, a re-establishing wide); a cut between angles of one subject changes size or angle by at least 30° | floor plan → camera axis | `tools/gates/prepro.mjs` (axis, 30-degree); `tools/gates/cutgate.mjs` C5 | Bordwell & Thompson, *Film Art* (continuity editing) |
| **Eyeline match** | A look off screen is answered by a shot of what is seen, from the matching direction | shot pair → eyelines | independent camera pass at ◇2b (`review/campass1.md`) | Bordwell & Thompson, *Film Art* |
| **Establishing shot** | A scene opens on, or soon shows, a wide that tells the viewer where they are | scene → first shots | `tools/gates/prepro.mjs` C8 | Bordwell & Thompson; Katz 1991 |
| ◆ **Depth layering** | Foreground, middle ground and background in most frames, separated by size, value and lens blur | set → layered frame | `tools/gates/kituse.mjs` depth | Block 2008 (depth); Disney multiplane camera (1937) |
| ◆ **Set dressing and hero prop** | The place is dressed in layers behind the actors' marks, never across a body; the story object gets its own detail and insert | bible + shot → dressed set | `tools/gates/shotfaults.mjs` (prop in a head or in the set); Kai at K2 | LoBrutto 2002 (set dressing, props) |
| **Cutting pace** | How often the film cuts is set by the reel type the script declared, then by the script | cut list → cuts per minute | `tools/gates/cutgate.mjs` C1, C2; registry `too-many-cuts` | Murch 2001 (the rule of six); Pearlman 2016 |
| **Layout review** | Each shot's camera is checked by someone who did not set it, against a fixed list, with options for a flagged shot; a later camera note is tried in the engine | previs → CAM LOCK or FIX | ◇2b evidence; `tools/run/camtry.mjs` | Imageworks rough layout (SIGGRAPH Talks 2024, Hwang et al.); Katz 1991 |

## 7. Performance / Animation · `s7`

**Contract.** Input: the laid-out shots and the voice. Output: blocking from the motion library, the lead keyed on top,
polished. Acceptance: `tools/gates/shotgate.mjs` and the motion gates pass at ◇4. Today: [3.3a], [3.3], [3.4]; gate ◇4.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Twelve principles** | Squash and stretch, anticipation, staging, straight ahead and pose to pose, follow-through and overlap, slow in and out, arcs, secondary action, timing, exaggeration, solid drawing, appeal | blocking → polished motion | `tools/gates/shotgate.mjs`; `tools/gates/rigtest.mjs`; [animation-principles](../animation-principles/SKILL.md) | Thomas & Johnston 1981; Lasseter 1987, "Principles of Traditional Animation Applied to 3D Computer Animation", SIGGRAPH |
| **Pose to pose and holds** | Key poses snap and hold so they read; a hold keeps a little life; a pose never pops back | keys → timed poses | `kit/acting/keys.js`; `tools/gates/kituse.mjs` life; `tools/gates/shotfaults.mjs` pose snap | Williams 2001, *The Animator's Survival Kit* (moving holds) |
| **Timing** | The number of frames between keys sets weight and mood; no joint jumps between two frames | keys → spacing | `tools/gates/jointstep.mjs`; Kai at K2 (motion feel) | Whitaker & Halas 1981, *Timing for Animation*; Williams 2001 |
| **Contact and weight** | Feet plant and never slide; a hand is on what it holds and a hit lands on its target; things fall and rest under gravity | motion → grounded motion | `tools/gates/shotfaults.mjs` (skates); `tools/gates/handgrip.mjs`; `engine/propobj.js` with `test/unit/stick-prop-rest.test.mjs` | Williams 2001 (weight, contact) |
| **Collision** | No body, limb or prop passes through another or through the set | motion → clean contacts | `tools/gates/shotfaults.mjs` (arm through arm, arm in the set, prop in the head) | Parent 2012 |
| **Continuity in a shot** | Nothing appears, vanishes, resizes or jumps inside a shot | shot → continuous shot | `tools/gates/shotfaults.mjs` (prop appears, figure jumps) | Mascelli 1965 (continuity) |
| **On model** | The rig keeps the design in every frame: bones keep length, the head keeps its shape, the face stays put on a turning head | rig + clip → frames on model | `tools/gates/rigtest.mjs`; `tools/gates/facegate.mjs` | Thomas & Johnston 1981 ("on model") |
| **Acting** | The face and body show what the character thinks on this beat; a new expression lands on a cut or a thought, at the pace the script declared | beat → acting brief, faces | `tools/gates/facebeat.mjs`; registry `face-pace`; Kai at K2 | Hooks 2011, *Acting for Animators* |
| **Secondary motion** | Cloth follows the body by physics and settles; it never jitters or passes through it (hair is rigid: station 2) | clip + costume → cloth | `tools/gates/clothgate.mjs`; `test/unit/stick-cloth.test.mjs` | Thomas & Johnston 1981 (follow-through); Baraff & Witkin 1998 |
| **Blocking from library** | Background action and first blocking come from a library of measured clips in five body types; the lead's acting is keyed on top | blocking → clips | `bible/check.mjs`; `tools/gates/motionlib.mjs`; registry `library-first` | Kovar, Gleicher & Pighin 2002, "Motion Graphs", SIGGRAPH |

## 8. Look · `s8`

**Contract.** Input: animated shots, the colour script, the bible's materials. Output: surfaced, lit shots with
atmosphere, FX and contact shadows. Acceptance: the value and colour gates and the look baselines pass; the look matches
the approved style frame side by side. Today: [1.2] S1 look, [3.4b]; gates ◇2c, ◇4, ◇5.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| ◆ **Surfacing** | Every surface has its material: colour, texture, roughness, wear, painted where the bible says painted | model → shaded asset | style frame beside the approved one; Kai at S1 | Disney Animation, *Process* (Look Development); Pixar, The Science Behind Pixar (Surfaces) |
| ◆ **Lighting** | Motivated light, lit in the acts from the colour script and never graded onto the picture: a key on the face, a rim off the background, no light riding a figure unless it carries it | colour script + set → lit shot | `tools/gates/colourgate.mjs`; `tools/gates/readgate.mjs`; `tools/gates/valuegate.mjs`; `kit/look/exposure.js`; registry `colour-script` | Birn 2013, *Digital Lighting and Rendering* (motivated light); Amidi 2011 |
| **Exposure** | Values sit inside the range: no blown glare pool, no crushed subject, no object gone flat white; bright enough per scene | lit shot → graded frame | `tools/gates/valuegate.mjs`; `tools/gates/readgate.mjs` R1; registry `brightness` | Adams 1948, *The Negative* (zone system) |
| ◆ **Atmosphere and FX** | Air between camera and background (haze, dust, glow) and the story's effects (smoke, rubble, fire) at their real scale and kind | lit shot → atmosphere and FX pass | style frame; Kai at S1 and K2 | Gurney 2010, *Color and Light* (atmospheric perspective); Netflix Animation Technology ("Procedural Assets & FX") |
| **Contact shadow** | Every figure and prop touching the ground casts a soft shadow under it, so it sits in the set | lit shot → grounded shot | style frame; Kai at K2 | Birn 2013 (shadows and contact) |
| **Colour continuity** | Colour does not jump at a cut or dim inside a shot without a motivating light | shots → continuous colour | `tools/gates/colourgate.mjs` | Bordwell & Thompson, *Film Art* (continuity) |
| **Look lock** | An approved look sheet changes only from two identical captures, and a change is shown before it lands | look → baseline | `tools/run/sheetbase.mjs`; `test/unit/sheet-baseline.test.mjs` | Feathers 2004 (characterization tests) |

## 9. Sound · `s9`

**Contract.** Input: the voice (recorded at station 3), the cut, the sound plan. Output: the mix. Acceptance: loudness,
sync, bed and licence checks pass. Today: [1.5] voice, [4.0], [4.1]; gate ◇5.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Sound plan** | A spotting pass per scene: bed, foley, music state, where sound carries a transition, and any planned silence | cut → `sound-plan.json` | `tools/gates/kituse.mjs` sound plan | Holman 2010, *Sound for Film and Television* (spotting) |
| **Loudness** | The mix is measured and lands where platforms play it, the voice on top, no clipping | stems → master | `tools/run/mix.py` | ITU-R BS.1770 (loudness measurement) |
| **Sync** | A hit sounds with its picture, inside what viewers accept | mix + picture → synced film | `tools/gates/soundgate.mjs` | ITU-R BT.1359-1 (relative timing of sound and vision) |
| **Room tone** | The film never drops to dead air under its words | mix → full bed | `tools/gates/floorgate.mjs` | Holman 2010 (room tone, beds) |
| **Music licence** | Every track is cleared and credited | track → CREDITS | `tools/gates/kituse.mjs` music; registry `music-licence` | Passman, *All You Need to Know About the Music Business* (sync licences) |

## 10. Edit, captions, export · `s10`

**Contract.** Input: the shots and the mix. Output: the cut with captions, exported at the review tier (registry `render-tiers`). Acceptance: text,
caption and render checks pass; a rendering change still exports the smoke films. Today: [4.2], [4.3]; gate ◇5.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Cut on action** | Cut on a movement or on the stressed word, with a beat before the turn; check at 1x | cut list → timed cuts | independent feel check at ◇4 (`review/feel-check.md`) | Murch 2001; Bordwell & Thompson (match on action) |
| **Continuity across cuts** | A prop, a place or a figure does not jump or vanish across a cut | cut → continuous film | Kai at K2 | Mascelli 1965 (continuity) |
| **Title safe** | Words stay inside the area no platform UI covers | frame → text placement | `tools/gates/textgate.mjs` T2; registry `text-safe-box` | SMPTE ST 2046-1 (safe areas); Meta Reels safe zones |
| **Reading speed** | On-screen text stays long enough to be read at a normal pace | text → durations | `tools/gates/prepro.mjs` T3; `core/render/readcheck.mjs` | Netflix Timed Text Style Guide (reading speed); BBC Subtitle Guidelines |
| **Text contrast** | Words read against the picture right behind them and never sit on a face or under the app's buttons | frame → readable text | `tools/gates/textgate.mjs` T1-T6 | WCAG 2.1 SC 1.4.3 Contrast (Minimum) |
| **Captions** | Spoken words burnt in, short and in time with the voice, in their own band | voice → captions | `engine/captions.js`; registry `one-caption-word` | BBC Subtitle Guidelines (segmentation) |
| **Render tiers** | Render at the size the purpose needs: the review size for review, full size only when asked | purpose → render | `tools/render/tiers.mjs`; registry `render-tiers` | Birn 2013 (test renders) |
| **Render smoke** | A change to rendering still renders the stick-man sample with a picture | change → sample render that passes | registry `render-smoke` (`tools/run/picturecheck.mjs`, the `stick-sample` journey) | Fowler 2006, "Continuous Integration" |

## 11. Review · `s11`

**Contract.** Input: the exported film. Output: a verdict in three steps: machine gates, then an AI blind judge against
rick, then Kai blind. Acceptance: every gate of ◇5 locks, the blind judge result is recorded, Kai signs K2. Today: [3.5],
[4.4]; gates ◇4, ◇5 (K2), K3.

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Machine gates** | Every gate measures, never writes its own verdict; a fault counts only when it holds (3 frames), so a one-frame spike is watched, not blocked; limits only tighten | film → gate verdicts | `tools/gates/lib/gate.mjs`; `test/unit/gate-contract.test.mjs`; `tools/gates/ledger.mjs`; `tools/run/logline.mjs`; `test/unit/stick-gates-voice.test.mjs` | Ohno 1988, *Toyota Production System* (jidoka) |
| **Independent review** | The maker never judges their own work; a fresh reviewer sees only what a viewer sees; evidence older than the last change does not count; at most 3 rounds, then rethink | work → verdict | `tools/gates/stagegate.mjs`; `tools/gates/fresh.mjs`; registry `fresh-evidence` | Catmull 2014 (Braintrust); the four-eyes principle |
| **Blind A/B** | Two cuts judged without labels against the bar (rick clip, side by side, by eye); a new version replaces the old only if it wins | two versions → pick | `tools/review/judge.mjs`; `tools/review/board.mjs`; `tools/review/refbench.mjs`; registry `the-bar` | ITU-R BS.1116 (double-blind tests); Bradley & Terry 1952 (paired comparison) |
| **Dailies** | The director watches the work at 1x with sound, whole, on one page showing only the latest state, and gives notes per segment | render → notes | Kai at K2 (`tools/gates/stagegate.mjs` reads his sign) | Catmull 2014 (dailies) |
| **Touchpoints** | The director is asked only at fixed points, each shown as pictures side by side with one recommendation | gates → Kai's picks | `test/unit/stick-touchpoints.test.mjs`; registry `touchpoints` | Catmull 2014 |
| **Notes and retakes** | Every note is logged with its shot and kind and stays open until a later round closes it; two failed rounds on one direction change the approach; a fault goes back to the station that made it | notes → `retakes.json` | `tools/review/retakes.mjs`; `tools/series/firstrun.mjs`; `tools/gates/develop.mjs`; registry `premise-stop`, `first-run-notes` | Catmull 2014 (notes); the production retake log |

## 12. Publish + audience · `s12`

**Contract.** Input: the approved film. Output: the upload copy, posted on Kai's go, and the audience numbers. Acceptance:
the copy is the approved film frame for frame; retention is read at 24 h. On hold (Kai).

| Term | Definition | Input → output | Acceptance | Source |
|---|---|---|---|---|
| **Delivery QC** | The delivered file is the approved film, frame for frame, in the platform's format; nothing is posted without Kai | approved film → upload copy | `tools/gates/copycheck.mjs`; registry `delivery-copy` | Meta Reels specs (1080x1920); Netflix Partner Help Center (delivery) |
| **Audience measure** | What viewers did with the film (retention, the first 5 s) is read back and feeds the next script | posted film → retention | `tools/series/retention.mjs` | Winder & Dowlatabadi, *Producing Animation* (distribution and marketing) |

## Layer: production management · `pm`

Decides how many reels a day: the queue, the Mac Pro in parallel, minutes and $ per station, the stage order and who does
what.

| Term | Definition | Acceptance | Source |
|---|---|---|---|
| **Queue and machines** | A heavy job runs on the Mac Pro through the queue, one heavy run at a time on Kai's Mac, long commands in the background; Kai's main checkout is never a work place | `tools/run/projob.mjs`; `.claude/skills/verify/journeys.mjs`; `tools/run/preflight.mjs` | Netflix Animation Technology ("Digital Resources: manage our in-house render farm") |
| **Station cost** | Minutes and $ are measured per station, so the slowest station is fixed first | not built yet | Winder & Dowlatabadi, *Producing Animation* (tracking production) |
| **Stage order** | A step starts only after the one before it is approved; the status shows every station's gate state | `tools/gates/stagegate.mjs`; `tools/run/status.mjs` | Disney Animation, *Process* (Production Management) |
| **Agent roles** | One builder and one independent reviewer per task; merging is Kai's, after he has seen the video; no message to another session without his go | the `peer-message-gate` hook in the user settings; kai-mode | Catmull 2014 |
