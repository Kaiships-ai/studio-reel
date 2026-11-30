# Formats

One file per short format (`<name>.json`): what `tools/run/oneline.mjs` hands the script model with the kit catalog.
Formats: `what-if`, `listicle`, `explanation`, `myth-vs-fact`, `pov`. Adding a format is one file here, no code: `oneline.mjs "<line>" --format <name>`.

| Field | What |
|---|---|
| `what` | the format in one sentence |
| `length` | `seconds`, `lines`, `words` as `[min, max]` |
| `voice` | `who`, `speaker` (the TTS voice), `style_prefix` |
| `music` | `moods` the script may pick (`eerie`, `sad`, `upbeat`), `default`, `rule` |
| `hook`, `caption`, `camera`, `ending` | one rule each, in words |
| `beats` | `[{ id, share (of runtime), lines (count or [min, max]), show (what the picture must show) }]`, in order |
| `rules` | anything else the script must keep; a rule that held in only some of the sampled reels starts `(optional)` |
| `source` | the beat research it was written from (not sent to the model) |
| `gaps` | ids of the format's rules the tool cannot do yet, kept outside the repo in the dream studio's FORMATS.md (not sent to the model) |

`oneline.mjs` checks the fields above before it calls the model.
