# Formats

One file per short format (`<name>.json`): what `tools/run/oneline.mjs` hands the script model with the kit catalog.
Formats: `what-if`, `listicle`, `explanation`, `myth-vs-fact`, `pov`. Adding a format is one file here, no code: `oneline.mjs "<line>" --format <name>`.

| Field | What |
|---|---|
| `what` | the format in one sentence |
| `size` | the render size `[w, h]` oneline uses when no `--size` is given (9:16, at most 720x1280; optional, else 270x480) |
| `length` | `seconds`, `lines`, `words` as `[min, max]`; optional `approved_take` `{ voice_s, take, why }`: the voice's band in seconds (`secondsBand` in `oneline-plan.mjs`, the story reel's S1) runs from `seconds[0]` to the longer of `seconds[1]` and that take |
| `voice` | `who`, `speaker` (the TTS voice), `style_prefix`; optional, the format's own voice (oneline's first voice when `provider` is set): `provider`, `model`, `voice_id`, `voice_name`, `settings`, `output_format`, `endpoint`, `rate_wps` (measured words/s), `fallback`, `direction` (`words` a delivery tag may use, `character_lines`, `mood_drop`, `asr_min_pct`: voice-director) |
| `music` | `moods` the script may pick (`eerie`, `sad`, `upbeat`), `default`, `rule` |
| `hook`, `caption`, `camera`, `ending` | one rule each, in words |
| `beats` | `[{ id, share (of runtime), lines (count or [min, max]), show (what the picture must show) }]`, in order |
| `rules` | anything else the script must keep; a rule that held in only some of the sampled reels starts `(optional)` |
| `source` | the beat research it was written from (not sent to the model) |
| `gaps` | ids of the format's rules the tool cannot do yet, kept outside the repo in the dream studio's FORMATS.md (not sent to the model) |
| `sentence_words_max`, `hook_words_max`, `hook_seconds_max`, `measured` | a script-director style's limits, measured from its reference scripts (`hook_seconds_max`: when the longest first sentence ends, from the transcript times; the story reel's S2 bar) (optional) |
| `target` | the default length: `seconds` on the real take, `words` the estimate at `voice.rate_wps` (a warning, optional) |
| `todo` | what is still missing (optional) |

`oneline.mjs` checks the fields above before it calls the model.

## Recipes

A recipe (`../recipes/<format>.json`) pairs a format with a look (`../looks/<id>.js`: light, grade, framing, camera, no set),
the layers and the world. `oneline.mjs "<line>" --format <name>` with no look flag runs the format's recipe; `--template`,
`--layers`, `--world` and the other look flags override it, `--recipe none` builds the bare street, and `oneline.json`
`recipe` logs which recipe ran and what overrode it. A recipe is `candidate` until Kai picks its fixed bar script's render
(`../recipes/bar/<format>.script.json`) blind against the bare build on the page `../tools/run/recipebar.mjs pairs` feeds;
`recipebar.mjs kai` writes `../recipes/bar/<format>.kai.json`, and its verdict alone sets `default`. The table below is generated (`node styles/stick-man/tools/run/recipe.mjs readme`); a test fails when it drifts.
The bar's rule is generated too (`node styles/stick-man/tools/run/recipebar.mjs readme`):

<!-- recipebar:start (recipebar.mjs readme) -->
A recipe turns `default` only on Kai's own blind picks (constants `KAI` in `recipebar.mjs`); an AI read never sets it.
`recipebar.mjs pairs` cuts 12 pairs of v1 against bare, each at the same script line, 7 s, silent, 720x1280, each side left or right at random and the pairs in random order, under a rick clip as the reference. On the blind page Kai picks the side that looks more like a Ricks Clips film. The page holds no pair against rick: v1 is still far from rick, so such a pair would measure nothing yet.
- Default: Kai picks v1 over bare in at least 0.8 of at least 12 pairs (10 of 12: a viewer flipping a coin does that 0.019 of the time).
- `recipebar.mjs kai` writes `recipes/bar/<format>.kai.json`: who picked and when, each pick with both sides' clip, span and mp4 sha256, and v1's and bare's pipeline (a git sha and a hash of the tracked files under styles/stick-man, kit, core, minus the recipes, the gate and docs). A `default` recipe with no Kai row, with picks that no longer give its numbers or verdict, or whose recipe or pipeline is not HEAD's fails `recipebar.mjs check`; with `--kept`, an mp4 of a `default` recipe that is not there is UNMEASURED and exits 2.
The AI judge is advisory: its row (`recipes/bar/<format>.json`, constants `RULE`, `OFFSETS`, `DEGRADE`) is kept and checked for hand edits, never read for the status.
- Every sheet shows two rick episodes R and S (their first halves) on top as the studio's style and A, B below, in both orders, at 4 frame offsets (0, 0.15, 0.3, 0.45 of a step); a sheet read twice still counts once.
- Ladder, for each R and S: R's own second half > a third rick clip > R's second half degraded (hue: `hue=h=150`; flip: `hflip,crop=iw*0.55:ih*0.55`; sat: `hue=s=0.15`) > the bare build. It passes when each adjacent step (own>other, other>hue, other>flip, other>sat, hue>bare, flip>bare, sat>bare) is kept on at least 0.8 of at least 8 distinct sheets; the 95 % Wilson lower bound is recorded.
- Sample size: with r rick clips a step has r(r-1) (R, S) pairs x 4 offsets x 2 orders sheets, and the two orders show the same images, so about r(r-1) x 4 of them are independent (3 clips: 24 of 48); the Wilson bounds over all sheets read high.
- Null: the third rick clip against itself shifted 0.5 of a step: every such pair picks its earlier row 0.3-0.7 of the time over at least 4 offsets.
- v1 beats bare on at least 8 sheets at a share no lower than the ladder's weakest step; v1 against another rick clip is recorded.
<!-- recipebar:end -->

<!-- recipes:start (recipe.mjs readme) -->
| Format | Recipe | Look | Layers | Status |
|---|---|---|---|---|
| `explanation` | chưa có công thức (no recipe) | | | |
| `listicle` | chưa có công thức (no recipe) | | | |
| `myth-vs-fact` | chưa có công thức (no recipe) | | | |
| `pov` | chưa có công thức (no recipe) | | | |
| `ricksclips` | `recipes/ricksclips.json` v1 | Ricks Clips v1 (`looks/ricksclips.js`) | light, frame, camera, set, world, hero, beat, surface, mood, fill, acting, crowd, dress, stage, cover, emanata | ứng viên (candidate) |
| `what-if` | chưa có công thức (no recipe) | | | |
<!-- recipes:end -->
