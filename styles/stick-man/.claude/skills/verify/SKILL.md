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

Kai's Mac runs node only: the fingerprint, the test, the scorecard. Every browser page (the bench screenshot, the hair swap, the sheets) runs on the Mac Pro as a pueue job (`docs/pro-queue.md`): 2 `gpu` jobs at a time, 3 `cpu`, 2 `light`, and a timing or perf job (`perf-outfit`) as `exclusive`, alone on the machine. No sheet or render job needs the machine to itself: a parallel run gives the same pixels as a lone one (PSNR measured on 29/11), so sheets, baselines and compares run as `gpu` beside other jobs. This Mac has no Playwright browser, so a page run here fails at launch, by design.

On Kai's Mac, run every command from the repo root of the checkout under test. On the Pro, run `projob.mjs` from `~/studio-reel-pro`; the job runs in a slot checked out at `--sha`.

## Launch

On the Mac Pro, in an Orca terminal on the paired env `mac-pro`, in its one repo `~/studio-reel-pro` (always on `main`; no job runs in it). Push the head under test first: a job fetches its `--sha` from origin.

```sh
orca terminal create --environment mac-pro --worktree path:/Users/kienbeovl/studio-reel-pro --title "verify <pr>" --command zsh --json
# then send, in that terminal (orca terminal send --environment mac-pro --terminal <h> --text '...' --enter):
cd ~/studio-reel-pro && git pull --ff-only && node tools/run/projob.mjs status
J() { node tools/run/projob.mjs add --sha <head sha> --film _pr<n> "$@"; }
J --id pr<n>-preflight-<HHMM> --kind light -- node tools/run/preflight.mjs --pro --ffmpeg
```

Ready when `status` lists that job `DONE` under FINISHED. `FAILED` names the exit; the job's `run.log` (in `films/_pr<n>/jobs/<id>/`) says which check failed and its fix. Every job below is `J --id pr<n>-<journey>-<HHMM> --kind <kind> -- <command>`, with `{out}` for the job's out folder. A job's id is never reused, so a rerun takes a new `<HHMM>`.

## Doctor

```sh
J --id pr<n>-doctor-<HHMM> --kind light -- node styles/stick-man/tools/run/lookbench.mjs doctor
```

Read-only; its report is the job's `run.log`. With `--base <dir>` it also fails when that dir is not the committed baseline (`test/golden/sheets.json`: its head and a sha256 per image). Prints the checked-out SHA and branch, the machine (pixel sheets only when it names the Mac Pro, `hermes-mac`), whether port 8765 is free, the Chromium build, and the WebGL renderer (must say ANGLE ... Metal). `doctor: ready` or it names what is not. `browser missing` means the Playwright browser cache was cleared: run `node node_modules/playwright-core/cli.js install chromium-headless-shell` in `~/studio-reel-pro` by hand while `status` shows `RUNNING 0` (every slot links its `node_modules`) (it downloads the build the repo's `playwright-core` pins, 1243 for Chromium 153), then doctor again. Pixel sheets hold for one Chromium build only: a capture's `SHA` file names it, and a compare against a baseline of another build is not proof. Compare the SHA with the head you meant to test before trusting any picture.

## Drive

Every journey writes to `--out {out}`, which becomes `~/studio-reel-pro/films/_pr<n>/jobs/<id>/out`. Kind is the `--kind` of its job.

| Journey | Kind | Command | Passes when |
|---|---|---|---|
| Golden bench | gpu | `node styles/stick-man/tools/run/lookbench.mjs golden --out {out}` | exit 0, `bench.png` shows every tile `khớp`; `golden.json` lists `fails: []` |
| Golden, no browser | light | `node --test test/unit/stick-look-golden.test.mjs` | 5 pass (about 8 s); the coral control moves only `look:dress` |
| Hair swap | gpu | `node styles/stick-man/tools/run/lookbench.mjs hairswap --out {out} [--loops 50]` | one figure whose hair is swapped in place (`S.bakeHair`) to each toon hair in turn: one `hair-<style>.png` per style (11); `hairswap.json` has a swap ms per style and, with `--loops`, the live geometry count after each loop |
| Hair swap, 110 pairs | gpu | `node styles/stick-man/tools/run/lookbench.mjs hair-swap --out {out}` | exit 0, `hair-swap-110.png` shows 110 tiles `khớp` (every ordered pair of toon hairs swapped in place equals a fresh build, headless); `swaps.json` lists each pair |
| In place beside fresh | gpu | `node styles/stick-man/tools/run/lookbench.mjs lanes --out {out}` | exit 0; `hat-afro.png`, `child-hair.png`, `elder-hair.png`, `girth-bent.png` each say `khớp: 0 px lệch` (an in-place change on the GPU beside a fresh build); `swap-50.png` ends at its start geometry count; `lanes.json` has every row `ok` |
| Drape lanes (C5) | gpu | `node styles/stick-man/tools/run/lookbench.mjs drape-lanes --out {out}` | exit 0; `doctor.png`, `nurse.png`, `chef.png`, `dress.png`, `sweater-skirt.png`, `dress-heavy.png` each show the last log row `khớp` (a warm swap, or the dress moved from the thin to the heavy body, beside a fresh build that never reads the drape settle cache); `dress-walk.png` says `khớp` (the wardrobe sheet's dress walk cell drawn cold, then from the cache); `memory.png` ends at the geometry count of its second loop, the settle cache under its budget; `cold-dress-busy.png` shows the `đang dựng…` line before the cold swap's work, `cold-dress.png` its finished cold row saying `đã hiện "đang dựng"`; `drape-lanes.json` has every row `ok` |
| Drape video (C5) | gpu | `node styles/stick-man/tools/run/lookbench.mjs drape-video --out {out}` | `C5-review.mp4`, about 55 s: the five draped looks clicked cold (each row says `đã hiện "đang dựng"`), then each warm from office with a row under the 100 ms budget (`ms + khung` not red) |
| Outfit swap timing (C5) | exclusive | `node styles/stick-man/tools/run/lookbench.mjs perf-outfit --out {out} [--root <trunk checkout>] [--retire now]` | the head's run (no `--root`) exits 0: every look's `frame` p95 (the swap plus the next frame drawn) under `swapP95Ms` of `styles/stick-man/kit/look-budgets.json` (100 ms); `perf-outfit-<sha>.json` also has `apply`, `ms` (with a grab), `programs` (GL programs compiled) and `settles` per look. Time trunk and head in the same job, one after the other, three times (interleaved); the trunk's `--root` run and a `--retire now` run list their `over` looks and exit 0 (they report; the rule judges the page as it ships); after the warm pass every look's `programs` median is 0 (the view pins each GL program it compiled) |
| Wardrobe sheet | gpu | `node styles/stick-man/tools/run/sheetbase.mjs capture --out {out} --only wardrobe` | 90 cells `wardrobe/c_<i>.png` (cells listed in `kit/cast/sheetcells.js`) |
| Hair sheet | gpu | `... capture --out {out} --only hair` | 110 frames `hair/h_<i>.png` (`type=mw`: 11 styles x 10 views) |
| Faces sheet | gpu | `... capture --out {out} --only faces` | `faces/faces.png`, the s2 expressions |
| Rig sheet | gpu | `... capture --out {out} --only rig` | `rig/rig-sheet.jpg`, one row per Mixamo clip, front / 3-4 / side / back |
| Against the baseline | gpu | `node styles/stick-man/tools/run/sheetbase.mjs compare --base ~/stick-sync/c1-baseline-f8c1411d --head <out of the capture job> --out {out}` | exit 0 and `index.html` says all images match; else it lists each differing cell with before, after and a red diff. Exit 2 `is not the baseline` when `--base` is not `test/golden/sheets.json`'s |
| New baseline (after Kai approves a look change) | gpu | `sh -c 'node styles/stick-man/tools/run/sheetbase.mjs baseline --out ~/stick-sync/base-<sha> [--repeat <dir>] && cp test/golden/sheets.json "$JOB_OUT"/'` | captures twice (`STICK_SEED=1` seeds every page's `Math.random`) and writes `test/golden/sheets.json` only when both are the same to the byte, each re-hashed from its images and each `SHA` naming its head and browser (a stale `manifest.json`, a `SHA` without them or `--repeat` equal to `--out` is refused); `repeat differs` writes nothing. The next job in that slot resets it, so the `cp` inside the same `sh -c` keeps the result in the out folder (a bare `&&` would run in your own shell, not in the job). Copy that back (`scp pro:~/studio-reel-pro/films/_pr<n>/jobs/<id>/out/sheets.json test/golden/sheets.json` in a normal worktree on the Air) and commit it there, never from the Pro |
| Hair rows after a hair or rig change | cpu | the hair rows block below (one job, so the parts merge into one slot's `kit/compat.json` one after another; the copy in its out folder is the result), or `--restamp` when only code moved | prints `hair <done>/<rows>` per clip; `--restamp` re-measures each stale style's four deepest rows (44 of 550, ~3 min) and refuses when one reads otherwise |
| Scorecard | light | `node styles/stick-man/tools/run/codescore.mjs` | no `WORSE` line against `test/golden/codescore.json` |

The hair rows job's command:

```sh
sh -c 'for k in 1 2 3 4; do node styles/stick-man/tools/gates/fits.mjs --hair --shard $k/4 || exit 1; done; cp kit/compat.json "$JOB_OUT"/'
```

A sheet capture without `--only` renders all four (202 images, about 10 min, rig 421 s of it) as one `gpu` job; a `baseline` captures twice, so give it `--timeout 60`. `node tools/run/projob.mjs status` shows it running, with its last log line; post a line when FINISHED lists it. `--console` on `lookbench.mjs` prints the page console. A changed look is never fixed by editing `looks.json`: show Kai the `compare` page, and only his row in `test/golden/approvals.json` (`by: "Kai"`, `page` = that page's link) lets the new hash through.

## Evidence

Screenshots and JSON reports stay in each job's folder on the Pro, `~/studio-reel-pro/films/_pr<n>/jobs/<id>/`: `out/`, `run.log`, `job.json` (the sha and the slot) and `DONE` or `FAILED` (the exit and how long it took). Copy what the report needs back with `scp pro:~/studio-reel-pro/films/_pr<n>/jobs/<id>/out/<file> <here>`. A proof names the job id and the head SHA (`SHA` file of a capture, `sha` in `golden.json`), shows the action and the end state (the bench before and after a change, the before|after page), and cites the command that made it.

The baseline is what `test/golden/sheets.json` names: head f8c1411d, Chromium 153.0.8010.12, 202 image hashes, the same to the byte as a second capture at 576c7ee1. Its images live at `~/stick-sync/c1-baseline-f8c1411d/` on the Pro; `sheetbase.mjs check --base <dir>` says whether a dir is it. `c1-baseline` (unseeded) and `c1-baseline-seeded` are not.

## Cleanup

Nothing to remove: the slots stay, and the next job resets its slot. Stop a job of this run that is still going with `pueue kill -s SIGTERM <task id>` (the id is in `pueue status`). Never delete a job folder or `~/stick-sync/c1-baseline-f8c1411d/`: they are the evidence.

## Feature map

`features/README.md` indexes the stick-man feature files that already live in the repo's verify skill (`.claude/skills/verify/features/stick-man-*.md`).
