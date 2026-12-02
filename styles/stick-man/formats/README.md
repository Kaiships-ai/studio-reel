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
