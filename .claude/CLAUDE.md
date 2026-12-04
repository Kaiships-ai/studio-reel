# Maintaining Kaiships Studio (dev only, never shipped)

Checks that must pass before a push (their messages say what to fix): `node test/tier.mjs fast` · `node tools/lint/run.mjs` · `node release/build.mjs --dry-run`. `node test/tier.mjs plan --base origin/main` lists the heavy files a branch needs.

Only what no check can catch:
- When Kai corrects a mistake, fix it and add the check that would have caught it (a test, a build check, a manifest entry). Never add prose instead.
- Wait on CI only with `tools/run/ciwait.mjs <pr> --slice 2.5` in the foreground; call it again on PENDING.
- Before a release zip goes to Polar, the `v*` tag's install run is green on all five machines.
- A change to rendering keeps the smoke films exporting (CI has no GPU): rule `render-smoke` in make-reel-stick-man SKILL.md.
- A stick-man pipeline PR carries the `slicegate.mjs` line; reading its verdict is the merger's call.
- Heavy runs: one at a time on Kai's Mac, Mac Pro jobs only through `tools/run/projob.mjs add`; the checkout is not `~/Desktop/kaiships/studio-reel`.

Every other rule lives in the check that enforces it: `test/unit/`, `tools/lint/`, `release/build.mjs`, `kit.manifest`.

Kai's own 3D reels are `/make-reel-3d`, dev only; stick-man story reels are `/make-reel-stick-man` (`.claude/skills/make-reel-stick-man/SKILL.md`), dev only (buyers get `packs/stick-man/`); every other reel request stays on `/make-reel`.
