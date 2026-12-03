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
The bar's rule is generated too (`node styles/stick-man/tools/run/recipebar.mjs readme`):

<!-- recipebar:start (recipebar.mjs readme) -->
A recipe turns `default` only when the judge first proves it ranks likeness to rick (constants `RULE`, `OFFSETS`, `DEGRADE` in `recipebar.mjs`).
Every sheet shows two rick episodes R and S (their first halves) on top as the studio's style and A, B below, in both orders, at 4 frame offsets (0, 0.15, 0.3, 0.45 of a step); a sheet read twice still counts once.
- Ladder, for each R and S: R's own second half > a third rick clip > R's second half degraded (hue: `hue=h=150`; flip: `hflip,crop=iw*0.55:ih*0.55`; sat: `hue=s=0.15`) > the bare build. Each adjacent step (own>other, other>hue, other>flip, other>sat, hue>bare, flip>bare, sat>bare) must be kept on at least 0.8 of at least 8 distinct sheets; the 95 % Wilson lower bound is recorded.
- Null: the third rick clip against itself shifted 0.5 of a step: every such pair picks its earlier row 0.3-0.7 of the time over at least 4 offsets.
- Bar: v1 beats bare on at least 8 sheets at a share no lower than the ladder's weakest step (its discrimination). v1 against another rick clip is recorded.
- The row records each render's pipeline (its git sha and a hash of the tracked files under styles/stick-man, kit, core, minus the recipes, the gate and docs) and the gate (a hash of recipebar.mjs, recipebar.question.txt, abtest.mjs, claude_headless.mjs); a `default` recipe on a row where v1's or bare's pipeline is not HEAD's, or whose gate or recipe changed, fails `recipebar.mjs check`.
<!-- recipebar:end -->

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
