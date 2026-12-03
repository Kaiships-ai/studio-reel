# Formats

One file per short format (`<name>.json`): what `tools/run/oneline.mjs` hands the script model with the kit catalog.
Formats: `what-if`, `listicle`, `explanation`, `myth-vs-fact`, `pov`. Adding a format is one file here, no code: `oneline.mjs "<line>" --format <name>`.

| Field | What |
|---|---|
| `what` | the format in one sentence |
| `length` | `seconds`, `lines`, `words` as `[min, max]` |
| `voice` | `who`, `speaker` (the TTS voice), `style_prefix`; optional, for `oneline.mjs --voice-format`: `provider`, `model`, `voice_id`, `voice_name`, `settings`, `output_format`, `endpoint`, `rate_wps` (measured words/s), `fallback`, `direction` (`words` a delivery tag may use, `character_lines`, `mood_drop`, `asr_min_pct`: voice-director) |
| `music` | `moods` the script may pick (`eerie`, `sad`, `upbeat`), `default`, `rule` |
| `hook`, `caption`, `camera`, `ending` | one rule each, in words |
| `beats` | `[{ id, share (of runtime), lines (count or [min, max]), show (what the picture must show) }]`, in order |
| `rules` | anything else the script must keep; a rule that held in only some of the sampled reels starts `(optional)` |
| `source` | the beat research it was written from (not sent to the model) |
| `gaps` | ids of the format's rules the tool cannot do yet, kept outside the repo in the dream studio's FORMATS.md (not sent to the model) |
| `sentence_words_max`, `hook_words_max`, `measured` | a script-director style's limits, measured from its reference scripts (optional) |
| `target` | the default length: `seconds` on the real take, `words` the estimate at `voice.rate_wps` (a warning, optional) |
| `todo` | what is still missing (optional) |

`oneline.mjs` checks the fields above before it calls the model.

## Recipes

A recipe (`../recipes/<format>.json`) pairs a format with a look (`../looks/<id>.js`: light, grade, framing, camera, no set),
the layers and the world. `oneline.mjs "<line>" --format <name>` with no look flag runs the format's recipe; `--template`,
`--layers`, `--world` and the other look flags override it, `--recipe none` builds the bare street, and `oneline.json`
`recipe` logs which recipe ran and what overrode it. A recipe is `candidate` until `../tools/run/recipebar.mjs` scores its
fixed bar script (`../recipes/bar/<format>.script.json`) blind against the rick clips and writes `../recipes/bar/<format>.json`;
its verdict alone sets `default`. The table below is generated (`node styles/stick-man/tools/run/recipe.mjs readme`); a test fails when it drifts.

<!-- recipes:start (recipe.mjs readme) -->
| Format | Recipe | Look | Layers | Status |
|---|---|---|---|---|
| `explanation` | chưa có công thức (no recipe) | | | |
| `listicle` | chưa có công thức (no recipe) | | | |
| `myth-vs-fact` | chưa có công thức (no recipe) | | | |
| `pov` | chưa có công thức (no recipe) | | | |
| `ricksclips` | `recipes/ricksclips.json` v1 | Ricks Clips v1 (`looks/ricksclips.js`) | light, frame, camera, set, world, hero, beat, surface, mood, fill | ứng viên (candidate) |
| `what-if` | chưa có công thức (no recipe) | | | |
<!-- recipes:end -->
