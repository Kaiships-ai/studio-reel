# Kaiships Studio (dev)

This repo makes stick-man story reels: three.js stick figures, vertical 1080x1920.

- A reel request goes to `/make-reel-stick-man` (`.claude/skills/make-reel-stick-man/SKILL.md`).
- The live kit is `styles/stick-man/`; what buyers get is `packs/stick-man/` (built by `release/stickpack.mjs`).
- A film lives in `films/<name>/` (ignored by git); never edit `core/`, `kit/` or `styles/` for one film.
- Dev rules and the checks to run before a push: `.claude/CLAUDE.md`.
