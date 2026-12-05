# Setup

A buyer unzips the product and follows `START-stick-man.md`: pixi installs node, python and ffmpeg from
`pixi.lock`, then `pixi run studio install` adds the drawing packages and the headless browser inside the folder. Nothing system-wide, no admin (except the Linux browser libraries). Owner: `kit/studio.mjs`,
tools resolved by `kit/env.mjs`.

## Sub-features

- `setup.install`: npm ci (only when `node_modules/` is missing or `package-lock.json` changed), Playwright headless shell and a WebGL probe; records `pixi.lock`'s hash in
  `.pixi/studio-installed`.
- `setup.idempotent`: a second `install` skips npm; the browser step runs again (a few seconds).
- `setup.doctor`: read-only ✓/✗ with one `fix:` line per ✗.
- `setup.linux-deps`: Linux only, the browser's system libraries (sudo).
- `setup.zip`: the same path from an unzipped release in a folder that is not a git checkout (the old installer
  cloned another repo there).
- `setup.render`: in that unzipped folder, `test/clean-install.mjs` makes the stick-man sample
  (`styles/stick-man/tools/pack/new.mjs --sample`) and renders 2 s of it at 540x960 with its voice, checked with
  ffprobe (60 video frames and an audio stream). The verify journey `stick-sample` does the same locally.

## How to get to it (user POV)

- `START-stick-man.md` in the zip, or directly `pixi run studio install` / `pixi run studio doctor`.

## Driving it

Preconditions: `pixi` installed (`~/.pixi/bin/pixi`), internet for a first install.

- Install: `pixi run studio install` → ✓ for tools, drawing packages, `browser  GPU: …`, then `Ready.`; run it again →
  `drawing packages  already installed`, and the browser line again.
- Check: `pixi run studio doctor` → every line ✓ (seven in this repo: python, ffmpeg, ffprobe, folder path, drawing packages, browser, setup finished) and `All good.`, exit 0.
- Regression, no install: `node --test test/unit/env.test.mjs` (`kit/env.mjs` per OS: tool paths, one `fix:` per
  missing tool, a changed `pixi.lock` reported as stale).
- As a buyer, on a built zip (slow, minutes): `node release/build.mjs`, unzip
  `dist/kaiships-studio-stick-*.zip` into a folder whose name has a space, then
  `node test/clean-install.mjs "<that folder>/kaiships-studio"` → `✓ films/stick-sample/out/ci.mp4: …` and `✓ clean install passed`. CI runs the same script
  on Linux, Windows (pwsh and Git Bash) and macOS (`.github/workflows/install.yml`).

## Gotchas

- `install --force` reruns every step, including npm ci (which replaces `node_modules/`).
- A changed `pixi.lock` makes `doctor` say "the tool versions changed"; that is normal after an update: rerun install.
- On a machine with no GPU the browser line says `software`: it works, slower. CI runners always look like this.
