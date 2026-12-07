# Studio: Make the video

You press Make the video: a dialog asks for the quality, you confirm, and a panel shows the Mac Pro rendering the 720p video with its steps; when it is done you get the mp4. The smoke run (default) opens the dialog, checks its title, its Make and close buttons, closes it, and reads the wall time of the newest finished studiomake job (`films/_make/*/state.json`, this checkout or a sibling worktree). It renders nothing itself: the time it reports is the last finished job's. Make is disabled until Check is green (the server refuses it, tools/run/studio.mjs:133); the run runs Check first to unlock it; on a film whose Check is red the button stays locked (seen 07/12 on the bull film: 4 red script-stage rows). `--real` clicks Make, waits for the job (up to 40 min, run.mjs:22; the server itself gives up after 45 min, studiomake.mjs:13) and times it (uses the Mac Pro through tools/run/studiomake.mjs, 720p only; run it in the background).

## Budget (budget.json)

- the dialog works (button, dialog, Make, close)
- <= 240 s wall for the 720p render (Kai 07/12, contract artifact Q8ZD1ME1CBDapAApMjYAop, choice 2B: "ok let stick with this spec")

## Run it

```sh
node .claude/skills/verify/features/studio-make/run.mjs [--port N] [--out <dir>] [--record-current] [--real]
```

Without `--port` it starts its own studio on the first free port of 5194-5196 and stops it at the end (never 5180). Prints one row
`feature | budget | measured | pass/FAIL`, then a `ROW <feature> <metric> <budget> <measured> <pass>` line per metric; exit 1 on any FAIL.
Through the harness: `node .claude/skills/verify/journeys.mjs --only=studio-make`. A missed cell prints the real number; never loosen a budget to pass.

## Evidence

`runs.json` (button, dialog, the job read), `1-make-dialog.png`, `2-dialog-closed.png` (`2-after-render.png` with --real).
Evidence is written to `--out` (default `films/verify-evidence/studio-make/<timestamp>/`) and stays after the server and the temp profile are cleaned up.
`budget.json` `current` holds the numbers measured at the start of the round and, after `--record-current`, the last run on the branch.
