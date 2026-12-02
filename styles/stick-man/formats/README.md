# Formats

One file per short format (`<name>.json`): what `tools/run/oneline.mjs` hands the script model with the kit catalog.
Adding a format is one file here, no code: `oneline.mjs "<line>" --format <name>`.

| Field | What |
|---|---|
| `what` | the format in one sentence |
| `length` | `seconds`, `lines`, `words` as `[min, max]` |
| `voice` | `who`, `speaker` (the TTS voice), `style_prefix` |
| `music` | `moods` the script may pick (`eerie`, `sad`, `upbeat`), `default`, `rule` |
| `hook`, `caption`, `camera`, `ending` | one rule each, in words |
| `beats` | `[{ id, share (of runtime), lines (count or [min, max]), show (what the picture must show) }]`, in order |
| `rules` | anything else the script must keep |
| `sentence_words_max`, `hook_words_max`, `measured` | a script-director style's limits, measured from its reference scripts (optional) |
| `todo` | what is still missing (optional) |

`oneline.mjs` checks the fields above before it calls the model.
