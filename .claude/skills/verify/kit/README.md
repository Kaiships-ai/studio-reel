# Contract-line kit

One way to test a studio contract line: open the studio, edit like a user, wait until ready, take numbers and a photo, compare, restore the film.

```
node .claude/skills/verify/kit/run.mjs warm            once per code head, ~3-4 min, run it in the background
node .claude/skills/verify/kit/run.mjs control         once per code head: the pixel floor
node .claude/skills/verify/kit/run.mjs E5              one line, 3 runs (--runs 1 for a quick retest)
node .claude/skills/verify/kit/run.mjs --all           control, then every file in kit/lines/
```

Exit 0 only when the line passed. `fail`, `stuck` (a wait ran 60 s) and `blocked` (cannot start: port busy, profile cold, no control floor) all exit non-zero.

## What the runner does

- Preflight: the film copy `films/verify-lines` equals the pristine bytes of `films/bulls-allout/film.json` (else restored); port 5194 is free; the browser profile `films/verify-evidence/lines/profile` is warm for this git head and this port (`profile.json`).
- Open: own studio server on 5194, headed Chrome on the GPU, seed 7, playhead on the line's `at` frame, then the line's `tab` and `pick`.
- Body, then restore: pages closed, pristine bytes copied back, `cmp` equal. After every run and on Ctrl-C.
- Report: `films/verify-evidence/lines/<head>/<line>/<stamp>/result.json` (+ `run-<n>/` photos, `dump.json` on stuck or fail) and one line in `films/verify-evidence/lines/<head>/results.md`, with `cacheLeft`, film path, film tag, other Chrome processes at start.

## Writing a line

`kit/lines/<id>.mjs` exports `{ id, o, body }`. `o` = `{ at, runs, profile: 'warm', tab?, pick? }`. `body(s, run)` may use only:

| Helper | Does |
|---|---|
| `press(s, target, { expect, drag })` | hit-tests with `elementsFromPoint` and `closest(expect)`, presses, records the element the page really got the pointerdown on; a wrong one fails the run with both names |
| `edit(s, target, { expect, drag, who, clock })` | `press`, then waits for the studio's edit record (none = fail), the film.json write and a picture that holds still 300 ms; returns the film.json changes, bones, `ms`, `pxMs` (with `clock`) |
| `snap(s, frames \| 'here', { who, reseek })` | photos of exact pictures only (jumps away and back to get exact); bones read after each photo |
| `jump(s, f)` | click the track, arrow keys, wait for the exact picture |
| `filmDiff(a, b)` | changes by content, e.g. `acts@510/beats[who=you,do=set,key=show,f=610]/to` |
| `check(s, { name, measured, bar, source, ok })` | one result row; `source` is `spec` (the locked line text) or `tester choice` |
| `until(s, what, fn, arg)` | a condition wait, 60 s cap |

Session: `s.reset()` (restore the film, reopen, same setup), `s.fresh()` (a second Chrome on a temp profile, `?cache=0`), `s.pageErrors()`, `s.filmJson`, `s.pristine`, `s.floor`.

`tools/lint/kitlines.mjs` fails any file under `kit/lines/` that uses `waitForTimeout`, `setTimeout`, `.mouse` or `.keyboard`. A key or gesture a line needs goes into `helpers.mjs` once.

## Pixel checks

A pair of pictures is judged against the control floor (`s.floor`, written by `control`): `floorCheck(s.needFloor(), f, 'warmFresh' | 'warmWarm', diff)`. A frame with no floor is added to `lines/control.mjs` first.

## Notes on single lines

- `E5`: the numbers 86 px drag, 76-96 px and 1 degree are tester choices; the spec gives none. Allowed film.json paths for the drag: `people/cast/you/at*`, `people/anim/you[f=*]/pos*`.
- `E6`: judged by the spec text only: Otis in frame at 509, out of frame 510-609, in frame at 610; hide then hide again leaves film.json byte-equal. His cast shadow goes with him, so there is no "0 px outside his box" rule.
- `E1`, `E4`, `E9`: the picture time is the first frame whose pixels differ from the picture before the click, counted from the pointer up (`pxMs`); the studio's own edit time (`ms`) is checked too.
- `E9`: "in the frame" = the picture 8 frames after the word differs from the same frame before the edit.
- `E2`: also checks that the picture on screen right after the edit equals the exact picture after a seek away and back.
- `A2`: the fresh open is a second Chrome on a temp profile with `?cache=0`, reading the edited film.json; judged against the control floor of the pair `warmFresh`.
- `A5`: 20 edits that end on the starting film (each group is walked through its chips and back to the chip that was on); memory is read after `__reel.settled()`.
- `A6`: Light "night" at f780; the cards that overlap the act under the playhead change within 1 s, the card under the playhead first; other cards keep image and src key.
- Shapes: a check row is `{ name, measured, bar, source, pass }`; a Verdict is `{ line, head, when, port, status, runs[], repro?, cache{cacheLeft, filmPath, filmTag}, restored, chromesAtStart, evidence }`; `edit` returns `{ edit{ms, shownMs, kind, label}, written, film[], warnings[], bones, exactAfterEdit, pxMs, reloaded, playing, f }`; `snap` returns `{ photos[{f, buf, rgba, png, hash, w, h}], bones{f: ...} }`.
