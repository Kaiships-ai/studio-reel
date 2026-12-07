# Studio: edit the camera

You click the Camera tab, pick a camera key on the timeline, and click a size chip (the "Shot size" row). The picture changes at once and film.json on disk is updated; Undo puts both back. If an agent writes film.json meanwhile, the studio shows it without a page reload. The run does this on a copy of the film (`films/verify-camera-<timestamp>`, no renders, deleted at the end): two chip clicks, two undos (file back to the original), then an outside write of film.json while it watches the picture.

## Budget (budget.json)

- chip click -> new picture <= 4 ms (the studio's own edit timer; the click-to-next-frame time is printed)
- film.json written by the click, and Undo restores it
- an outside write of film.json shows in the picture <= 100 ms with no reload (live reload exists: studio.html:574-587 watches `/api/watch`, tools/run/studio.mjs:119)

## Also true when you walk it by hand

- An outside edit of film.json that is not a camera edit (a people, words or light edit by an agent) reloads the whole page (studio.html:581).
- An outside camera edit swaps the picture in place and clears Undo and Redo (studio.html:583): Undo is disabled after it.

## Run it

```sh
node .claude/skills/verify/features/studio-camera/run.mjs [--port N] [--out <dir>] [--record-current]
```

Without `--port` it starts its own studio on the first free port of 5194-5196 and stops it at the end (never 5180). Prints one row
`feature | budget | measured | pass/FAIL`, then a `ROW <feature> <metric> <budget> <measured> <pass>` line per metric; exit 1 on any FAIL.
Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-camera`. A missed cell prints the real number; never loosen a budget to pass.

## Evidence

`runs.json`, `1-key-selected.png`, `2-size-chip-clicked.png`, `3-undone.png`, `4-after-external-write.png`.
Evidence is written to `--out` (default `films/verify-evidence/studio-camera/<timestamp>/`) and stays after the server and the temp profile are cleaned up.
`budget.json` `current` holds the numbers measured at the start of the round and, after `--record-current`, the last run on the branch.
