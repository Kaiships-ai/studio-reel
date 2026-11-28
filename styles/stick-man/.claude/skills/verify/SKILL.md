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

Every Pro job goes out through `tools/run/pro.mjs`: one non-interactive `ssh pro` per job, the script under `nohup` with no stdin, its own folder `/tmp/pro-jobs/<id>/` (`out.log`, `run.log` with a queued line, a heartbeat every 30 s and a last `exit N` line). Never type a job into an interactive Pro terminal and never share a helper script between agents: a job in a shared zsh read the tty and sat stopped for 26 min (C1). The job runs `tools/run/preflight.mjs --pro` first and takes the machine lock that `journeys.mjs` takes, so a second heavy job is refused (`exit 4 locked`).

The Pro has one stable checkout, `~/studio-reel-pro`, and its `node_modules` and Playwright cache (Chromium build 1243) serve every job. `start` runs `git -C ~/studio-reel-pro fetch` and `git worktree add --detach ~/studio-reel-pro-jobs/<id> <sha>` there and links that `node_modules` in: never a fresh clone, never `~/Desktop` or `~/stick-sync`. Push the head first, then:

```sh
node tools/run/pro.mjs start --id <pr>-doctor --sha <head sha> -- styles/stick-man/tools/run/lookbench.mjs doctor --base ~/stick-sync/c1-baseline-f8c1411d
node tools/run/pro.mjs watch --id <pr>-doctor --host pro
```

A job id is used once (`exit 5 taken`): pick a new one per run. A job that runs ffmpeg or ffprobe (a `compare`, a rig sheet) adds `--ffmpeg` to `start`; ffmpeg comes only from `.pixi`, pixi is not on the Pro yet (Kai's call), so preflight stops such a job with `preflight ✗ ffmpeg`. Preflight also stops a job outside `~/studio-reel-pro-jobs` (`worktree`), a missing stable checkout (`checkout`), and a `node_modules` that is not the stable checkout's or misses a version `package-lock.json` pins (`deps`: `npm ci` in `~/studio-reel-pro` at that head).

`watch` exits 0 while the job is queued or runs, or after `exit 0`, and 1 when it failed, its output sat quiet over 5 min (`--idle 300`), a process of it is stopped (state `T`), or the runner died. Poll it from a background loop of your own; read `out.log` with `ssh -n pro cat /tmp/pro-jobs/<id>/out.log`. Give `--base` and `--out` as absolute paths or `~/` ones your local shell turns into `/Users/kienbeovl/...`, the same on the Pro.

## Doctor

```sh
node styles/stick-man/tools/run/lookbench.mjs doctor
```

Read-only. With `--base <dir>` it also fails when that dir is not the committed baseline (`test/golden/sheets.json`: its head and a sha256 per image). Prints the checked-out SHA and branch, the machine (pixel sheets only when it names the Mac Pro, `hermes-mac`), whether port 8765 is free, the Chromium build, and the WebGL renderer (must say ANGLE ... Metal). `doctor: ready` or it names what is not. `browser missing` (or `preflight browser` in a job's `run.log`) means the Playwright browser cache was cleared: run `node node_modules/playwright-core/cli.js install chromium-headless-shell` in the worktree (it downloads the build the repo's `playwright-core` pins, 1243 for Chromium 153), then doctor again. Pixel sheets hold for one Chromium build only: a capture's `SHA` file names it, and a compare against a baseline of another build is not proof. Compare the SHA with the head you meant to test before trusting any picture.

## Drive

Every journey writes to `--out`; use `/tmp/swarm-<pr>/<journey>/`.

| Journey | Command | Passes when |
|---|---|---|
| Golden bench | `node styles/stick-man/tools/run/lookbench.mjs golden --out /tmp/swarm-<pr>/golden` | exit 0, `bench.png` shows every tile `khớp`; `golden.json` lists `fails: []` |
| Golden, no browser | `node --test test/unit/stick-look-golden.test.mjs` | 5 pass (about 8 s); the coral control moves only `look:dress` |
| Hair swap | `node styles/stick-man/tools/run/lookbench.mjs hairswap --out /tmp/swarm-<pr>/hairswap [--loops 50]` | one figure whose hair is swapped in place (`S.bakeHair`) to each toon hair in turn: one `hair-<style>.png` per style (11); `hairswap.json` has a swap ms per style and, with `--loops`, the live geometry count after each loop |
| Hair swap, 110 pairs | `node styles/stick-man/tools/run/lookbench.mjs hair-swap --out /tmp/swarm-<pr>/hair-swap` | exit 0, `hair-swap-110.png` shows 110 tiles `khớp` (every ordered pair of toon hairs swapped in place equals a fresh build, headless); `swaps.json` lists each pair |
| In place beside fresh | `node styles/stick-man/tools/run/lookbench.mjs lanes --out /tmp/swarm-<pr>/lanes` | exit 0; `hat-afro.png`, `child-hair.png`, `elder-hair.png`, `girth-bent.png` each say `khớp: 0 px lệch` (an in-place change on the GPU beside a fresh build); `swap-50.png` ends at its start geometry count; `lanes.json` has every row `ok` |
| Wardrobe sheet | `node styles/stick-man/tools/run/sheetbase.mjs capture --out /tmp/swarm-<pr>/sheets --only wardrobe` | 90 cells `wardrobe/c_<i>.png` (cells listed in `kit/cast/sheetcells.js`) |
| Hair sheet | `... capture --out /tmp/swarm-<pr>/sheets --only hair` | 110 frames `hair/h_<i>.png` (`type=mw`: 11 styles x 10 views) |
| Faces sheet | `... capture --out /tmp/swarm-<pr>/sheets --only faces` | `faces/faces.png`, the s2 expressions |
| Rig sheet | `... capture --out /tmp/swarm-<pr>/sheets --only rig` | `rig/rig-sheet.jpg`, one row per Mixamo clip, front / 3-4 / side / back |
| Against the baseline | `node styles/stick-man/tools/run/sheetbase.mjs compare --base ~/stick-sync/c1-baseline-f8c1411d --head /tmp/swarm-<pr>/sheets --out /tmp/swarm-<pr>/compare` | exit 0 and `index.html` says all images match; else it lists each differing cell with before, after and a red diff. Exit 2 `is not the baseline` when `--base` is not `test/golden/sheets.json`'s |
| New baseline (after Kai approves a look change) | `node styles/stick-man/tools/run/sheetbase.mjs baseline --out ~/stick-sync/base-<sha> [--repeat <dir>]` | captures twice (`STICK_SEED=1` seeds every page's `Math.random`) and writes `test/golden/sheets.json` only when both are the same to the byte, each re-hashed from its images (a stale `manifest.json` or `--repeat` equal to `--out` is refused); `repeat differs` writes nothing. Commit the file |
| Hair rows after a hair or rig change | `node styles/stick-man/tools/gates/fits.mjs --hair --shard k/n` (one run per part, merged into `kit/compat.json`) or `--restamp` when only code moved | prints `hair <done>/<rows>` per clip; `--restamp` re-measures each stale style's four deepest rows (44 of 550, ~3 min) and refuses when one reads otherwise |
| Scorecard | `node styles/stick-man/tools/run/codescore.mjs` | no `WORSE` line against `test/golden/codescore.json` |

A sheet capture without `--only` renders all four (202 images, about 10 min, rig 421 s of it): start it with `pro.mjs start` and watch it. `--console` on `lookbench.mjs` prints the page console. A changed look is never fixed by editing `looks.json`: show Kai the `compare` page, and only his row in `test/golden/approvals.json` (`by: "Kai"`, `page` = that page's link) lets the new hash through.

## Evidence

Screenshots and JSON reports stay in `/tmp/swarm-<pr>/` (on the Pro; copy what the report needs back with `scp pro:/tmp/swarm-<pr>/<file> <here>`, which works because `/tmp` is not under `~/Desktop`). A proof names the head SHA (`SHA` file of a capture, `sha` in `golden.json`), shows the action and the end state (the bench before and after a change, the before|after page), and cites the command that made it.

The baseline is what `test/golden/sheets.json` names: head f8c1411d, Chromium 153.0.8010.12, 202 image hashes, the same to the byte as a second capture at 576c7ee1. Its images live at `~/stick-sync/c1-baseline-f8c1411d/` on the Pro; `sheetbase.mjs check --base <dir>` says whether a dir is it. `c1-baseline` (unseeded) and `c1-baseline-seeded` are not.

## Cleanup

Stop only what this run started: `kill <pid printed by serve>`, or `ssh -n pro 'kill $(cat /tmp/pro-jobs/<id>/pid)'` for a job you abandon. Stop your own watch loop. Then `node tools/run/pro.mjs clean --id <id>` removes the job's worktree from `~/studio-reel-pro` (its logs stay). Never delete `/tmp/swarm-<pr>/`, `/tmp/pro-jobs/<id>/` or `~/stick-sync/c1-baseline-f8c1411d/`: they are the evidence.

## Feature map

`features/README.md` indexes the stick-man feature files that already live in the repo's verify skill (`.claude/skills/verify/features/stick-man-*.md`).
