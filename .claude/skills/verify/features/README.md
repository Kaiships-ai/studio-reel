# studio-reel verification map

The maintained source for proving the user-facing behavior of the Kaiships reel studio: a stick-man film in
`films/<name>/` goes from script to MP4. Read this index, then use the matching feature file as the recipe.

## Baseline preconditions

- Run from the library root (the folder with `pixi.toml`). If `pixi` is not found, it is in `~/.pixi/bin/`.
- Setup done: `pixi run studio doctor` all ✓ (else `pixi run studio install`).
- Never use a film the user is working on as a sabotage target; copy it.

## Driving conventions

- The harness is `journeys.mjs` (`--only=<journey>` for one); the stick-man features name their own tools.
- A feature change updates its file here, and its journey when it has one, which must fail when that step breaks.
- Renders are medium for review; 1080x1920 only when the user says "full".
- Treat every command as literal.

## Proof and skip reporting

- Quote the ✓/✗ lines, the exit code and the evidence paths.
- Look at the stills or the video and say what is on them: the checks don't judge the look.

## Feature entry contract

Each feature file: H1 title, one paragraph, then `Sub-features`, `How to get to it (user POV)`,
`Driving it with draft.mjs / make.mjs`, `Gotchas`.

## Features

Each entry ends with the cheapest command that fails when the feature breaks (each was seen failing on a one-line break
and passing on main; `test/unit/verify-coverage.test.mjs` holds every feature file to one entry and one such command).

- [Setup](./setup.md): `pixi run studio install | doctor`, the buyer's first run, on macOS, Windows and Linux. Fails on a break: `node --test test/unit/env.test.mjs`.
- [Progress file](./job-json.md): `films/<name>/job.json` after every step, for Lead Studio. Fails on a break: `node --test test/unit/job.test.mjs`.
- [Stick-man faces against the story, and the rig test](./stick-man-acting-rig.md): `facebeat.mjs` flags faces that miss the beat or repeat, `rigtest.mjs` holds every library clip's head, bones and joints, and held figures breathe and settle. Fails on a break: `node --test test/unit/stick-acting-rig.test.mjs`.
- [Stick-man show bible](./stick-man-bible.md): `bible/check.mjs` holds a series to its parts catalog, and `shot.mjs` refuses to render a film that fails it. Fails on a break: `node --test test/unit/stick-bible-check.test.mjs`.
- [Stick-man "thử góc máy"](./stick-man-camtry.md): a plain-words camera note resolves to a film, segment and take, renders 3-4 camera variants, and `pick` writes the chosen one into the anchors. Fails on a break: `node --test test/unit/stick-camtry.test.mjs`.
- [Stick-man colour gate](./stick-man-colourgate.md): `colourgate.mjs` holds the final render to the film's `colour-script.json` and blocks ◇5 on an unmotivated colour change. Fails on a break: `node --test test/unit/stick-colourgate.test.mjs`.
- [Stick-man costume: the hoodie](./stick-man-costume.md): `costume: ['hoodie:grey']` on a stick-man cast entry. Fails on a break: `node --test test/unit/stick-cloth.test.mjs`.
- [Stick-man camera and cut gate](./stick-man-cut-gate.md): `cutgate.mjs` on the final render blocks ◇5 on cut bursts, short takes, low cameras and cut-off faces. Fails on a break: `node --test test/unit/stick-cutgate.test.mjs`.
- [Stick-man depth](./stick-man-depth.md): lens blur by the lens on every shot, a sky with form, air by distance, and far town rows (`kit/sets/backdrop.js`). Fails on a break: `node --test test/unit/camera-dof.test.mjs`.
- [Stick-man expressions, head marks and face ages](./stick-man-expressions.md): `expressionBeats` (face + pose + mark as one asset), reel.js `headMarks: 'bold'`, cast `faceAge`; all opt-in, hash-proven unchanged without. Fails on a break: `node --test test/unit/stick-expressions.test.mjs`.
- [Stick-man face style s2](./stick-man-face-style.md): every film draws its faces in s2, the rubber style Kai approved on Hot Money reel 1; `faceStyle: 'kit'` is retired and draws s2 with a warning (the buyer pack keeps the dot faces). Fails on a break: `node --test test/unit/stick-face-default.test.mjs`.
- [Stick-man kit use gate](./stick-man-kituse.md): `kituse.mjs` blocks ◇4 and ◇5 of a film with no `life`, no far backdrop, no sound plan, no credited kit music or no Rick bench of its final, unless `DECISIONS.json` waives it. Fails on a break: `node --test test/unit/stick-kituse.test.mjs`.
- [Stick-man motion library and carried loads](./stick-man-motionlib.md): `anim` takes library clips (75 clips, 7 bodies) fitted to a target and a body, with loads kept in the hand. Fails on a break: `node --test --test-name-pattern="heads for the target" test/unit/stick-motionlib.test.mjs`.
- [Stick-man one line -> draft reel](./stick-man-oneline.md): `oneline.mjs "<line>" --format <name>` turns one line into a 270x480 draft reel; the AI writes only the script and shot list. Fails on a break: `node --test test/unit/oneline.test.mjs`.
- [Stick-man overlays](./stick-man-overlays.md): boxed labels, ticking clocks, the meter and the dotted path in `engine/overlays.js`. Fails on a break: `node --test test/unit/stick-overlays.test.mjs`.
- [Stick-man previs and temp-music animatic](./stick-man-previs.md): `previs.mjs` cuts a scene or the whole film as a grey 3D blockout with the camera path, cuts vs flights, a Vietnamese label bar and the voice and temp music under it; ◇2b needs its `previs.md`. Fails on a break: `node --test test/unit/previs.test.mjs`.
- [Stick-man props and sky](./stick-man-props-solid.md): the shot gate's prop checks: in a head or a set, out of view, out of scale, cut by the far plane, resting, held with a gap. Fails on a break: `node --test test/unit/stick-props-solid.test.mjs`.
- [Stick-man Quầy](./stick-man-quay.md): the Tủ and Thiết kế dashboard: shelves of bodies, hair and outfits on a live figure, Puppet and the stage cost. Fails on a break: `node --test test/unit/quay-shelves.test.mjs`.
- [Stick-man render tiers](./stick-man-render-tiers.md): `shot.mjs --tier dbg|still|proof|review|final` renders for a purpose; tier mp4s are cached by their inputs, renders hold a lock, and `render/pro.mjs` runs them on the Mac Pro. Fails on a break: `node --test test/unit/stick-render-tiers.test.mjs`.
- [Stick-man review trust](./stick-man-review.md): the retake log per round, and the reviewer calibration ◇5 needs. Fails on a break: `node --test test/unit/stick-retakes.test.mjs`.
- [Stick-man measured shot gate](./stick-man-shotgate.md): `shotgate.mjs films/<slug>`, run by ◇4 and ◇5, blocks on faults between frames. Fails on a break: `node --test test/unit/stick-shotgate.test.mjs`.
- [Stick-man sound](./stick-man-sound.md): `styles/stick-man/tools/run/mix.py` mixes from the kit's recorded CC0 library; `--mux` keeps the mp4 at −1 dBTP. Fails on a break: `node --test test/unit/sound-lib.test.mjs`.
- [Stick-man stations 4-5](./stick-man-stations.md): a film's needs against the pantry as an order sheet and spec sheets; an asset joins the pantry only after its acceptance test. Fails on a break: `node --test test/unit/stick-stations-judge.test.mjs`.
- [Void gate](./stick-man-voidgate.md): `voidgate.mjs` fails a film whose camera sees past the edge of the world for 3 frames in a row; `layergate.mjs` checks 3 depth layers. Fails on a break: `node --test test/unit/gate-contract.test.mjs`.
- [Stick-man wardrobe](./stick-man-wardrobe.md): job uniforms, layered clothes and cloth parts on a cast entry; `clothgate` flags hanging cloth in a clip where it is not clean. Fails on a break: `node --test test/unit/stick-clothgate.test.mjs`.

## Studio features (measured, not just described)

Rows marked **run** have a `README.md`, a `run.mjs` (Playwright in real Chrome: prints one row and `ROW` lines, writes evidence, exit 1 on a missed budget), a `budget.json` and, for scrub and play, `golden/` (0 px). `node .claude/skills/verify/journeys.mjs --only=studio-open` runs one; see the Studio section of `../SKILL.md`. Rows marked **manual walk** have a `README.md` only: a person walks them with a real mouse (Kai: no new Playwright tests), and each lists what to look at, what counts as a bug and what was seen on 07/12/2026.

| folder | feature | how it is checked | budget |
|---|---|---|---|
| [studio-open](./studio-open/README.md) | open a film, cold and reopened | run | reopen first frame <= 80 ms; cold first frame <= 800 ms |
| [studio-scrub](./studio-scrub/README.md) | drag the playhead | run | <= 2 ms a move; 0 tasks > 16 ms in 10 s; release exact; 8 golden frames 0 px |
| [studio-play](./studio-play/README.md) | play the whole film | run | 0 dropped frames; 0 frames drift from the audio clock; golden 0 px |
| [studio-camera](./studio-camera/README.md) | edit the camera | run | edit -> picture <= 4 ms; film.json written; outside write picked up <= 100 ms |
| [studio-make](./studio-make/README.md) | Make the video (720p on the Mac Pro) | run | <= 240 s (Kai 07/12, choice 2B) |
| [studio-i18n](./studio-i18n/README.md) | English only, strings from the locale | run (own ports 5197-5199) | 0 hard-coded strings; 0 Vietnamese letters; fallback works |
| [studio-people](./studio-people/README.md) | People tab: who, outfit, acting, position | manual walk | none |
| [studio-things](./studio-things/README.md) | Things tab: held props | manual walk | none |
| [studio-light](./studio-light/README.md) | Light tab | manual walk | none |
| [studio-place](./studio-place/README.md) | Place tab | manual walk | none |
| [studio-effects](./studio-effects/README.md) | Effects tab | manual walk | none |
| [studio-words](./studio-words/README.md) | Words tab and Sound cue pane | manual walk | none |
| [studio-check](./studio-check/README.md) | Check popup | manual walk | none |
| [studio-feedback](./studio-feedback/README.md) | Feedback popup | manual walk | none |
| [studio-history](./studio-history/README.md) | Undo, Redo and History | manual walk | none |
| [studio-moments](./studio-moments/README.md) | Moments rail and timeline lanes | manual walk | none |
