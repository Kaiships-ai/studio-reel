# Stick-man one line -> draft reel

`node styles/stick-man/tools/run/oneline.mjs "<line>" --format <name> [--out films/<slug>] [--plan <plan.json>]` makes a
270x480 draft from one line. The AI writes only the script and the shot list (one `claude -p` Sonnet call, one repair at
most, with the format file and the compact catalog of `oneline-plan.mjs`); scripts do the set, casting, blocking, cameras,
timing, voice, music, mix and render. Per-stage seconds, tokens and $ land in `films/<slug>/oneline.json`.

## Sub-features

- Script-director scripts: `--script <script.json> [--auto]` takes a `.claude/skills/script-director` script instead of the
  model call; `tools/run/scriptdirector-check.mjs` checks it with the same `validate` plus the style's measured bar and
  source URLs, and refuses it unless `script-approved.json` holds its hash or `--auto` is passed.
- Voice-director: script lines carry `delivery`, `emphasis`, `pause_before`, `parts`/`who` (`tools/run/voicedirect.mjs`;
  `.claude/skills/voice-director`); `--voice-format` reads the tagged script with the format's voice (`voicetake.mjs`,
  ElevenLabs; any failure, the direction.json write included, falls back to Gemini / Kokoro) and `voiceqa.mjs` measures
  the take (seconds, words heard, mood drops, a warning line's pitch against both neighbours).
- Formats are data: `styles/stick-man/formats/<name>.json` (README there); a new format is one file.
- Set: `styles/stick-man/kit/sets/street.js` (day / night; `blackoutF`, `lightF` + `win`, `chair` + `prop` in setOpts).
- Cameras: `FRAMING`, `camera` in `oneline-plan.mjs` (STANDARD.md §6, Camera angle).
- Music: `tools/run/bed.py` (eerie / sad / upbeat at -26 LUFS); `mix.py --music-stem` brings a stem off -26 +-2 LUFS to -26.
- Words have pictures: `tools/gates/pictures.mjs` measures each line's `must_show` on the mp4 and the dbg rows (figure size,
  bright share after a blackout, the rise when a window lights, a prop's size on screen); fails the draft when one is missing.

## Verify

- `node --test test/unit/scriptdirector.test.mjs` (10 reference scripts pass, one control per check fails, flag-off hash).
- `node --test test/unit/voicedirector.test.mjs` (bulls-r2 derives Kai's approved tagged text, a control per rule, mocked ElevenLabs;
  each limit at and one step past it; a real oneline run up to the voice stage against faked Gemini / Kokoro, flag off
  equal to main before #255, flag on falling back on every failure).
- `node --test test/unit/oneline.test.mjs` (the P0 draft's measured rows FAIL on the blackout, the window and the chair).
- A real run: `oneline.mjs "What if you were the last human on Earth ?" --format what-if`; look at `renders/contact.jpg`.
