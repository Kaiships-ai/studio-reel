# core/: the shared production tools

Command reference for `core/`. How the pieces fit together is in [`TECHNIQUE.md`](../TECHNIQUE.md). Run commands from the library root; Python is run as `pixi run python`. `<demo>` is any folder with an `index.html`.

## Install

| Command | What it does |
|---|---|
| `pixi run studio install` | first-time setup: node, Python, ffmpeg, npm packages and the headless browser, all inside this folder |
| `pixi run studio doctor` | checks the setup and names what is missing |
| `pixi run studio linux-deps` | Linux only: the system libraries the headless browser needs |
| `pixi run -e full python …` | the optional full environment: kokoro-onnx (offline Kokoro voice, `tts.py`) and numba (`pluck.py`); not available on Intel Macs. `sampler.py` needs only the default environment |
| `pixi run fetch voice` \| `hdri` \| `instruments <lib>` \| `instruments all` | Kokoro model · HDRIs · a sample library (`freepats`, `karoryfer`, `salamander`, `vcsl`, `vsco2ce`) |

Sizes are in TECHNIQUE.md §1.

## The page contract

| Global | Required | Meaning |
|---|---|---|
| `window.READY = true` | yes | set once fonts and images are loaded |
| `window.render(t)` | yes | draw the frame at second `t`; deterministic |
| `window.DUR` | readcheck | film length in seconds |
| `window.TEXTS(t)` | readcheck | `[{id, text, x0, y0, x1, y1}]`: every on-screen text visible at `t`, with its box in pixels, number badges and labels included. Report an element's **full** text from its first visible frame (a typewriter that reports only the typed letters fails the check). Burned-in captions are left out, or marked `caption: true` |

The viewport is 1920×1080 at device scale 1, or `--size WxH`. `--q 'k=v&…'` reaches the page as `location.search`. A page error, or an HTTP error on a script, module or the page, stops the tool (exit 1). Other missing files (fetch, images, fonts) print `optional file missing: <URL>` and the tool carries on. The tools wait up to 180 s for `window.READY`.

## Render

| Command | What it does |
|---|---|
| `node core/render/readcheck.mjs <demo> [--step 0.04] [--latin-cps 15] [--cjk-cps 4.5] [--pad 1.5] [--min 1.5]` | reading-time check (below) |
| `node core/render/mux.mjs video.mp4 mix.wav out.mp4 [fps=24] [grain=2]` | mux and master (below) |
| `node core/job.mjs <film> <step> <status> [--files=a,b] [--pct=N] [--qa=9/9] [--style=<slug>] [--type=<name>] [--change="…"]` | writes one step of `films/<slug>/job.json`, the run's progress file (below) |

`readcheck.mjs` takes `--size WxH` (default `1920x1080`, even numbers) and `--q 'k=v'`.

**readcheck** asks the page for `window.TEXTS(t)` at every step. Each text must stay fully in frame, unchanged, for at least CJK characters ÷ 4.5 + other non-space characters ÷ 15 + 1.5 s, and never less than `--min`. A new `text` under the same `id` starts a new piece. Subtitles are checked by their `.srt`, not here.



**mux** runs a two-pass `loudnorm` to −14 LUFS / true peak −1.2 dB, adds film grain (`grain` 0 = none) and prints the measured loudness. Silent audio is left at its level with a warning; short audio is padded, long audio cut at the picture's end; missing, damaged or truncated audio is refused. It never leaves a partial file.

**job.json** is the state of one reel run, for an app that shows its progress. It exists only for a film in a `films/` folder, and every write replaces the whole file through a rename, so a reader never sees half of it:

```json
{ "slug": "git-r12", "campaign": "git-r12", "style": "stick-man", "type": "listicle",
  "steps": [ { "name": "script", "status": "done", "files": ["vo/script.json"],
               "started": "2026-10-29T09:00:00.000Z", "ended": "2026-10-29T09:02:10.000Z" },
             { "name": "voice", "status": "running", "started": "2026-10-29T09:02:11.000Z" },
             { "name": "render", "status": "running", "pct": 60, "pid": 4242, "started": "2026-10-29T09:05:00.000Z" } ],
  "outputs": ["git-r12.mp4", "git-r12-cover.png", "CAPTION.md"],
  "qa": "9/9", "change": "hook 2.6 s -> 2.1 s" }
```

`steps` always has the ten steps in this order: `script voice storyboard chapters audio draft render verify review deliver`, each `pending`, `running`, `done`, `failed` or `waiting` (stopped at a human decision). `files` are relative to the film; a step that runs again loses its old ones until it is done. `started` (ISO time) is stamped when a step turns `running`, `ended` when it turns `done` or `failed`; a step that runs again gets a new `started` and loses `ended` (a `pct` update while it runs keeps `started`). `pct` is there only while a step reports it (the draft verify does, in tens). `outputs` are the files of the `draft`, `render` and `deliver` steps once each is done. `campaign` is `campaign:` in the front matter of `workspace/scripts/<slug>.md`, or of the script there whose front matter says `slug: <slug>`, else `null`. `preset` (only when set) is `preset:` from the same front matter, else the last `--preset=` given to `core/job.mjs`: the draft verify then renders at that preset (`core/preset.mjs`; `REEL_PRESET` in the environment overrides it). `qa` is the last verify's passed checks over all. `change` is what the last feedback round changed, in a few words, written with `deliver done --change="…"`. `make.mjs` and the draft verify write their own steps. A step one of them marked `running` carries the tool's `pid`, and turns `failed` when the tool exits with an error. A signal (Ctrl-C, `kill`) stops the tool at once and leaves the step `running`: a reader that finds no process with that `pid` shows the step as failed. The agent's own `running` steps have no `pid`.

## Audio

| Command | What it does |
|---|---|
| `pixi run -e full python core/tts/tts.py lines.json out_dir` | Kokoro, offline (full environment). `lines.json` = `[{id, text, voice?, speed?, lang?}]` (defaults `af_bella`, `0.92`, `en-us`; Chinese: `"lang": "cmn"`, a `zf_*`/`zm_*` voice). Writes `<id>.wav` (24 kHz, trimmed) and `dur.json`. Needs a library path under 160 bytes (espeak-ng); it checks |
| `pixi run python core/tts/tts_zh.py lines.json out_dir [--voice zh-CN-XiaoxiaoNeural] [--rate +0%] [--pitch +0Hz]` | edge-tts (Microsoft), online; same outputs as `tts.py`. Per line: `voice`, `rate`, `pitch`, `say` (what is spoken when it differs from `text`). Caches in `out_dir/.cache/`. Voices: `pixi run python -m edge_tts --list-voices` |
| `pixi run python core/tts/asr_check.py lines.json voices_dir [--lang en\|zh\|auto] [--threshold 0.92] [--model base]` | speech-to-text check of every `<id>.wav`; writes `words.json` (word timestamps). English must match word for word (0–999 count the same as their words); Chinese, Japanese, Korean compare by character similarity ≥ `--threshold`. An `asr` field in a line overrides the expected text (names, decimals, times: write it as Whisper does) |
| `core/audio/sfx.py` | procedural foley and mix helpers: filters, envelopes, `click`, `whoosh`, `thump`, `ding`…, `compress`, `limit`, `add(buf, sound, at, gain, pan)` |
| `core/audio/sampler.py`, `core/audio/pluck.py` | sampled instruments and plucked-string modelling ([`audio/INSTRUMENTS.md`](audio/INSTRUMENTS.md)). A missing library is named in the error with its `pixi run fetch instruments <lib>` command. `credits(names)` writes the CREDITS lines |


## Picture helpers

| File | What it is |
|---|---|
| `core/lib.js` | seeded random `mulberry`, `hash`, `vnoise`, `clamp(x,a,b)`, `lerp(a,b,t)`, `seg(t,a,b)` (0→1 between a and b), easing on 0–1 (`ss(t)`, `eio(t)`, `eo(t)`, `ei(t)`, `back(t,s)`, `spring(t,k,z)`), `monotone`/`track` interpolation, envelope `env` |
| `core/three/post.js` | three.js post: physical depth of field, GTAO, bloom, colour grade, 2× supersampling |
| `core/post/crt.js` | WebGL2 CRT / VHS pass over a 2D canvas |
| `core/fonts/` | Fredoka, Lilita One, IM Fell English, ZCOOL KuaiLe (OFL, [`fonts/OFL.md`](fonts/OFL.md)) as subsets; ZCOOL holds only ≈ 200 characters |
| `core/assets/polyhaven/` | CC0 HDRIs and models (`SOURCES.md`) |

## Environment variables

| Variable | Meaning |
|---|---|
| `PLAYWRIGHT_CHROME` | a Chrome / headless-shell executable instead of Playwright's |
| `STUDIO_ANGLE` | WebGL backend (default `metal` on macOS; `default` passes none) |
| `STUDIO_COLOR=bt709` | `mux.mjs` writes limited-range BT.709 instead of the default full-range output |
| `WHISPER_MODEL` | Whisper model name or local folder for `asr_check.py` (same as `--model`; default `base.en` for English, `base` otherwise; `small` is more accurate for Chinese) |
| `HF_ENDPOINT` | Hugging Face mirror for the Whisper download |

## Exit codes

| Tool | 0 | 1 | 2 |
|---|---|---|---|
| `readcheck.mjs` | all texts long enough | some too short or never fully visible | could not check (no `TEXTS`) |
| `mux.mjs` | film written | any failure | – |
| `job.mjs` | step written (or no `films/` folder: nothing to write) | – | usage, unknown step, status or flag |
| `tts.py` | done | bad input, missing model, path too long | usage |
| `tts_zh.py` | done | bad input | network unreachable |
| `asr_check.py` | all lines pass | mismatches | model failed to load |
