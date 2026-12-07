# Studio: open a film

You type the studio's address with a film in it. Cold (first time in this browser): the page shows a loading screen, then the first picture of the film, then the film is ready to play. Warm (you close the tab and open it again): the first picture is on screen at once (a still of frame 0 from the browser's cache), and the live picture takes its place a few seconds later. The studio also autoplays on open when you have not touched it (studio.html:604 cold, :616 warm). `playingMs` is the first frame drawn by the play loop (:451). The run does exactly that in a fresh Chrome profile (cold), then twice more in the same profile (warm), and reads the time to the first picture and to playable from the page.

## Budget (budget.json)

- warm reopen -> first frame <= 80 ms (the still counts as the first frame; the live canvas time is printed beside it)
- cold first frame <= 800 ms
- time-to-playable (cold and warm) is printed, no budget yet

## Run it

```sh
node .claude/skills/verify/features/studio-open/run.mjs [--port N] [--out <dir>] [--record-current]
```

Without `--port` it starts its own studio on the first free port of 5194-5196 and stops it at the end (never 5180). Prints one row
`feature | budget | measured | pass/FAIL`, then a `ROW <feature> <metric> <budget> <measured> <pass>` line per metric; exit 1 on any FAIL.
Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-open`. A missed cell prints the real number; never loosen a budget to pass.

## Evidence

`runs.json` (every number, resource counts, bytes, 304s), `cold-first.png`, `warm-first.png`, `*-playable.png`, `cold.trace.json` (Chrome trace of the cold open).
Evidence is written to `--out` (default `films/verify-evidence/studio-open/<timestamp>/`) and stays after the server and the temp profile are cleaned up.
`budget.json` `current` holds the numbers measured at the start of the round and, after `--record-current`, the last run on the branch.
