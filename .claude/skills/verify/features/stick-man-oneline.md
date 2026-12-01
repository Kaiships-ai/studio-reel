# Stick-man one line -> draft reel

`node styles/stick-man/tools/run/oneline.mjs "<line>" --format <name> [--out films/<slug>] [--plan <plan.json>]` makes a
270x480 draft from one line. The AI writes only the script and the shot list (one `claude -p` Sonnet call, one repair at
most, with the format file and the compact catalog of `oneline-plan.mjs`); scripts do the set, casting, blocking, cameras,
timing, voice, music, mix and render. Per-stage seconds, tokens and $ land in `films/<slug>/oneline.json`.

## Sub-features

- Formats are data: `styles/stick-man/formats/<name>.json` (README there); a new format is one file.
- Set: `styles/stick-man/kit/sets/street.js` (day / night; `blackoutF`, `lightF` + `win`, `chair` + `prop` in setOpts).
- Cameras: `FRAMING`, `camera` in `oneline-plan.mjs` (STANDARD.md §6, Camera angle).
- Music: `tools/run/bed.py` (eerie / sad / upbeat at -26 LUFS); `mix.py --music-stem` brings a stem off -26 +-2 LUFS to -26.
- Story reel (station 3, `tools/run/oneline-storyreel.mjs`): after the voice, the shot list goes into `storyboard.json`
  (`scenes`, `shots`, one engine still per shot in `review/panels/`), `animatic.mjs` cuts `review/animatic_v001.mp4` to the
  real voice, and the check (S1 voice length, S2 hook, S3 shot length, S4 promise room, S5 twist hold, S6 the reel itself)
  stops the run before build (`review/storyreel.md`; `--storyreel warn` builds anyway, `--stop storyreel` ends there). A
  Gemini take that runs long gets one more take. `prepro.mjs` runs beside it, advisory.
- `--size 720x1280` renders at review size; `oneline.json` `generated` holds each generated file's hash.
- Scoreboard: `tools/review/scoreboard.mjs --rick <mp4> --before <mp4> --after <mp4> --out <dir>` (6 blind judges vs rick,
  machine minutes, $, manual fixes, first-pass gates, voidgate when on the branch).
- Words have pictures: `tools/gates/pictures.mjs` measures each line's `must_show` on the mp4 and the dbg rows (figure size,
  bright share after a blackout, the rise when a window lights, a prop's size on screen); fails the draft when one is missing.

## Verify

- `node --test test/unit/oneline-storyreel.test.mjs test/unit/scoreboard.test.mjs` (each story reel check has a control that fails).
- `node --test test/unit/oneline.test.mjs` (the P0 draft's measured rows FAIL on the blackout, the window and the chair).
- A real run: `oneline.mjs "What if you were the last human on Earth ?" --format what-if`; look at `renders/contact.jpg`.
