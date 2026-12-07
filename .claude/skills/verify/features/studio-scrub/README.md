# Studio: scrub the playhead

You press on the timeline and drag the red playhead back and forth over the whole film. The picture follows your mouse with no stutter, and when you let go it shows exactly the frame under the playhead. The run drags for 10 s (4 s per back-and-forth, 8 ms between moves) in a studio paused and idle-filled, traces the main thread, then jumps to 8 frames (arrow keys finish the last step) and compares each shown picture with `golden/` at 0 px.

## Budget (budget.json)

- <= 2 ms from a pointer move to the new frame drawn (p95)
- 0 main-thread tasks > 16 ms during the 10 s drag (Chrome trace, RunTask)
- the picture after release is the exact one, not the quick one
- 8 golden frames (f120 f300 f520 f900 f1100 f1430 f1580 f1900) at 0 px difference

## Run it

```sh
node .claude/skills/verify/features/studio-scrub/run.mjs [--port N] [--out <dir>] [--record-current] [--secs 10] [--make-golden]
```

Without `--port` it starts its own studio on the first free port of 5194-5196 and stops it at the end (never 5180). Prints one row
`feature | budget | measured | pass/FAIL`, then a `ROW <feature> <metric> <budget> <measured> <pass>` line per metric; exit 1 on any FAIL.
Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-scrub`. A missed cell prints the real number; never loosen a budget to pass.

## Evidence

`runs.json`, `drag.trace.json`, `after-release.png`, `last-jump.png`; `golden/f<N>.png` are the straight-play pictures (540x960) of the studio's own engine. Remake them only when the picture is meant to change: `run.mjs --make-golden`.
Evidence is written to `--out` (default `films/verify-evidence/studio-scrub/<timestamp>/`) and stays after the server and the temp profile are cleaned up.
`budget.json` `current` holds the numbers measured at the start of the round and, after `--record-current`, the last run on the branch.

## Known finding (round 1)

The golden compare FAILs on about every pixel (~515k of 518k per frame), not on a few. Cause found with `/tmp` probe: drawing the same frame twice in a row (`reel.frame(300)`, then again) already differs in ~every pixel, so a 0 px compare needs the page's seeded random reset to the same state before the compared draw (the perf round got 0 px because its call order was fixed). Until the engine's per-pixel noise follows the frame number (or `run.mjs` reseeds before each compared draw), this row FAILs by design with the real number.
