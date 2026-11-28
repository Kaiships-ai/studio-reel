---
name: verify
description: Prove a change to how a stick-man figure looks (body, hair, outfit, costume, palette, face in styles/stick-man/engine/ or kit/cast/) did not regress. Drives the golden look bench (tools/run/lookbench.html, every look's fingerprint as a tile), the hair-swap journey on the GPU, and the Mac Pro pixel sheets (wardrobe.html 90 cells, hairsheet.html type=mw, faces.html, rigtest --sheet) against the C1 baseline. Use before handing over any appearance-path PR, when a golden tile turns red, or when asked for before|after proof of a look.
---

# verify (stick-man looks)

The surface is how a figure looks. Two locks hold it, both taken at C1 before any edit:

| Lock | What | Where it runs |
|---|---|---|
| Golden fingerprint | 65 looks hashed headless: scene graph, geometry, materials, every canvas draw and every `putImageData` byte | any machine, CI (`test/unit/stick-look-golden.test.mjs`) |
| Pixel sheets | the four look sheets at review tier (720x1280), compared pixel by pixel | the Mac Pro only |

Kai's Mac runs node only: the fingerprint, the test, the scorecard. Every browser page (the bench screenshot, the hair swap, the sheets) runs on the Mac Pro, one heavy run at a time. This Mac has no Playwright browser, so a page run here fails at launch, by design.

Run every command from the repo root (the checkout under test).

## Launch

On the Mac Pro, in an Orca terminal on the paired env `mac-pro`. The Pro has one repo, `~/studio-reel-pro`, always on `main`, where no job runs. Jobs run through `tools/run/route.mjs`, which borrows a free slot worktree (`~/studio-reel-pro-slots/s1..sN`, each with `films`, `node_modules` and `.pixi` linked to the repo), checks out the head under test there and gives the job its out folder: route.mjs writes it in place of `{out}` in the command's arguments (so it never depends on your shell) and sets `$JOB_OUT`. Never make a per-PR worktree.

```sh
orca terminal create --environment mac-pro --worktree path:/Users/kienbeovl/studio-reel-pro --title "verify <pr>" --command zsh --json
# then send, in that terminal (orca terminal send --environment mac-pro --terminal <h> --text '...' --enter):
cd ~/studio-reel-pro && git fetch origin <branch>
node tools/run/route.mjs --id v<pr>-preflight-<HHMM> --kind light --sha <head sha> --film _pr<pr> -- node tools/run/preflight.mjs --pro --ffmpeg
node tools/run/route.mjs --id v<pr>-golden-<HHMM> --kind gpu --sha <head sha> --film _pr<pr> -- node styles/stick-man/tools/run/lookbench.mjs golden --out {out}/golden
node tools/run/route.mjs status
```

Kinds: `exclusive` (baseline capture, timing bench, pixel-compare sheets) runs alone; `gpu` (renders, lookbench, hairswap) `GPU_N` at a time; `cpu` (`fits --hair`, heavy tests, ffmpeg, TTS) `CPU_N` at a time; `light` (doctor, git, fast tests) unlimited. Each job's folder is `~/studio-reel-pro/films/<film>/jobs/<id>/` (`job.json` is its state, `run.log`, `out/`, `DONE` or `FAILED`); give `--out` under `{out}`. A job holds its locks only while it runs: Ctrl-C or a kill of `route.mjs` stops the job and everything it started. Set `PRO_NOTIFY` to a JSON array of arguments with `{subject}` (for example `'["orca","orchestration","send","...","--subject","{subject}"]'`) to get the `[job]` messages. `route.mjs status` shows running, queue, the last 10 and free slots.

## Doctor

```sh
node styles/stick-man/tools/run/lookbench.mjs doctor
```

Read-only. With `--base <dir>` it also fails when that dir is not the committed baseline (`test/golden/sheets.json`: its head and a sha256 per image). Prints the checked-out SHA and branch, the machine (pixel sheets only when it names the Mac Pro, `hermes-mac`), whether port 8765 is free, the Chromium build, and the WebGL renderer (must say ANGLE ... Metal). `doctor: ready` or it names what is not. `browser missing` means the Playwright browser cache was cleared: run `node node_modules/playwright-core/cli.js install chromium-headless-shell` in the worktree (it downloads the build the repo's `playwright-core` pins, 1243 for Chromium 153), then doctor again. Pixel sheets hold for one Chromium build only: a capture's `SHA` file names it, and a compare against a baseline of another build is not proof. Compare the SHA with the head you meant to test before trusting any picture.

## Drive

Every journey writes to `--out`. On the Pro run each one through `route.mjs` (Launch) with `--film _pr<pr>`; `{out}` below is that job's `~/studio-reel-pro/films/_pr<pr>/jobs/<id>/out`.

| Journey | Command | Passes when |
|---|---|---|
| Golden bench | `node styles/stick-man/tools/run/lookbench.mjs golden --out {out}/golden` | exit 0, `bench.png` shows every tile `khớp`; `golden.json` lists `fails: []` |
| Golden, no browser | `node --test test/unit/stick-look-golden.test.mjs` | 5 pass (about 8 s); the coral control moves only `look:dress` |
| Hair swap | `node styles/stick-man/tools/run/lookbench.mjs hairswap --out {out}/hairswap [--loops 50]` | one figure whose hair is swapped in place (`S.bakeHair`) to each toon hair in turn: one `hair-<style>.png` per style (11); `hairswap.json` has a swap ms per style and, with `--loops`, the live geometry count after each loop |
| Hair swap, 110 pairs | `node styles/stick-man/tools/run/lookbench.mjs hair-swap --out {out}/hair-swap` | exit 0, `hair-swap-110.png` shows 110 tiles `khớp` (every ordered pair of toon hairs swapped in place equals a fresh build, headless); `swaps.json` lists each pair |
| In place beside fresh | `node styles/stick-man/tools/run/lookbench.mjs lanes --out {out}/lanes` | exit 0; `hat-afro.png`, `child-hair.png`, `elder-hair.png`, `girth-bent.png` each say `khớp: 0 px lệch` (an in-place change on the GPU beside a fresh build); `swap-50.png` ends at its start geometry count; `lanes.json` has every row `ok` |
| Wardrobe sheet | `node styles/stick-man/tools/run/sheetbase.mjs capture --out {out}/sheets --only wardrobe` | 90 cells `wardrobe/c_<i>.png` (cells listed in `kit/cast/sheetcells.js`) |
| Hair sheet | `... capture --out {out}/sheets --only hair` | 110 frames `hair/h_<i>.png` (`type=mw`: 11 styles x 10 views) |
| Faces sheet | `... capture --out {out}/sheets --only faces` | `faces/faces.png`, the s2 expressions |
| Rig sheet | `... capture --out {out}/sheets --only rig` | `rig/rig-sheet.jpg`, one row per Mixamo clip, front / 3-4 / side / back |
| Against the baseline | `node styles/stick-man/tools/run/sheetbase.mjs compare --base ~/stick-sync/c1-baseline-f8c1411d --head {out}/sheets --out {out}/compare` | exit 0 and `index.html` says all images match; else it lists each differing cell with before, after and a red diff. Exit 2 `is not the baseline` when `--base` is not `test/golden/sheets.json`'s |
| New baseline (after Kai approves a look change) | `node styles/stick-man/tools/run/sheetbase.mjs baseline --out {out}/base [--repeat <dir>]` | captures twice (`STICK_SEED=1` seeds every page's `Math.random`) and writes `test/golden/sheets.json` only when both are the same to the byte, each re-hashed from its images and each `SHA` naming its head and browser (a stale `manifest.json`, a `SHA` without them or `--repeat` equal to `--out` is refused); `repeat differs` writes nothing. Run it as an `exclusive` job, `-- sh -c 'node styles/stick-man/tools/run/sheetbase.mjs baseline --out {out}/base && cp test/golden/sheets.json {out}/'`: its new `test/golden/sheets.json` is written in the job's slot, so the job copies it out. Copy that back (`scp pro:~/studio-reel-pro/films/_pr<pr>/jobs/<id>/out/sheets.json test/golden/sheets.json` in a normal worktree on the Air) and commit it there, never from a slot (the next job resets it) |
| Hair rows after a hair or rig change | `node styles/stick-man/tools/gates/fits.mjs --hair --shard k/n` (the parts run in one checkout one after another, each merging its rows into that checkout's `kit/compat.json`; no merge across machines) or `--restamp` when only code moved | prints `hair <done>/<rows>` per clip; `--restamp` re-measures each stale style's four deepest rows (44 of 550, ~3 min) and refuses when one reads otherwise |
| Scorecard | `node styles/stick-man/tools/run/codescore.mjs` | no `WORSE` line against `test/golden/codescore.json` |

A sheet capture without `--only` renders all four (202 images, about 10 min, rig 421 s of it): run it with a timeout in the background and post a line when it ends. `--console` on `lookbench.mjs` prints the page console. A changed look is never fixed by editing `looks.json`: show Kai the `compare` page, and only his row in `test/golden/approvals.json` (`by: "Kai"`, `page` = that page's link) lets the new hash through.

## Evidence

Screenshots and JSON reports stay in the job's `{out}`, `~/studio-reel-pro/films/_pr<pr>/jobs/<id>/out/` on the Pro; copy what the report needs back with `scp pro:~/studio-reel-pro/films/_pr<pr>/jobs/<id>/out/<file> <here>`. A proof names the head SHA (`SHA` file of a capture, `sha` in `golden.json`), shows the action and the end state (the bench before and after a change, the before|after page), and cites the command that made it.

The baseline is what `test/golden/sheets.json` names: head f8c1411d, Chromium 153.0.8010.12, 202 image hashes, the same to the byte as a second capture at 576c7ee1. Its images live at `~/stick-sync/c1-baseline-f8c1411d/` on the Pro; `sheetbase.mjs check --base <dir>` says whether a dir is it. `c1-baseline` (unseeded) and `c1-baseline-seeded` are not.

## Cleanup

Nothing to remove: a job's end kills everything it started, and the next job resets its slot. Stop a running job with Ctrl-C or `kill <pid of its route.mjs>`, never by deleting a slot. Never delete `~/studio-reel-pro/films/_pr<pr>/jobs/` or `~/stick-sync/c1-baseline-f8c1411d/`: they are the evidence.

## Feature map

`features/README.md` indexes the stick-man feature files that already live in the repo's verify skill (`.claude/skills/verify/features/stick-man-*.md`).
