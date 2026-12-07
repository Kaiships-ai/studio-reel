# Studio: play the whole film

You press Space at 0:00 and watch the film with sound to the end (67 s). Every frame appears in turn and the picture stays with the voice. The run plays it, counts the film frames the studio never drew, samples every 250 ms the frame of the audio clock (the reference) against the frame on screen, and compares the frames drawn at 4 golden positions with `golden/` at 0 px.

The studio autoplays when it opens untouched (studio.html:604, :616), so the run pauses it first and then presses Space at 0:00.

## Budget (budget.json)

- 0 dropped frames over the whole film
- audio/frame drift 0 frames (the frame the audio clock is in minus the frame on screen, max over the run)
- 4 golden frames drawn during play (f300 f900 f1430 f1900) at 0 px; a quick (fast) frame that differs from the exact one fails here, with its pixel count

## Run it

```sh
node .claude/skills/verify/features/studio-play/run.mjs [--port N] [--out <dir>] [--record-current] [--secs 67] [--make-golden]
```

Without `--port` it starts its own studio on the first free port of 5194-5196 and stops it at the end (never 5180). Prints one row
`feature | budget | measured | pass/FAIL`, then a `ROW <feature> <metric> <budget> <measured> <pass>` line per metric; exit 1 on any FAIL.
Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-play`. A missed cell prints the real number; never loosen a budget to pass.

## Evidence

`runs.json` (drift samples, golden px), `play.trace.json`, `end.png`, `golden/`.
Evidence is written to `--out` (default `films/verify-evidence/studio-play/<timestamp>/`) and stays after the server and the temp profile are cleaned up.
`budget.json` `current` holds the numbers measured at the start of the round and, after `--record-current`, the last run on the branch.

## Known finding (round 1)

The golden compare FAILs on about every pixel (~515k of 518k per frame), not on a few. Cause found with `/tmp` probe: drawing the same frame twice in a row (`reel.frame(300)`, then again) already differs in ~every pixel, so a 0 px compare needs the page's seeded random reset to the same state before the compared draw (the perf round got 0 px because its call order was fixed). Until the engine's per-pixel noise follows the frame number (or `run.mjs` reseeds before each compared draw), this row FAILs by design with the real number.
