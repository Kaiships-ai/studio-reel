---
name: verify
description: Prove a change to the stick-man reel tooling (the kit, core/, the stick-man pack) works, fast. Runs the verify journeys (the setup doctor, and the stick-man sample rendered from a zip built from this worktree) and points to the stick-man feature files, each with the command that proves it. Use after editing the kit, core/, the engine or the pack, or before handing a change over.
---

# verify (studio-reel)

The user's product is a stick-man MP4 made from `films/<name>/reel.js`. Run everything from the library root, and
only inside your own worktree, never against Kai's main checkout.

## Every feature in one run

```sh
node .claude/skills/verify/journeys.mjs [run-id] [--only=setup,stick-sample]
```

- `setup`: `kit/studio.mjs doctor` is all ✓.
- `stick-sample`: builds the zip from this worktree (`release/build.mjs --worktree`), unzips it into a folder with a
  space in its path, then runs step 2 of `START-stick-man.md` there: the sample film, and 2 s of it rendered small
  with its voice, checked with ffprobe for a video and an audio stream.

Each step prints `ok:` or `FAIL:`; exit 1 when any failed. One run at a time: a second run exits 2 while the first
is alive. The evidence goes to `films/verify-evidence/<run-id>/` (`transcript.txt`, `summary.json`,
`stick-sample.mp4`), and in a worktree also to `~/.claude/orchestrate/proof/evidence/<branch>/<run-id>/`.

The buyer's whole path (install, doctor, install again, the same 2 s render) runs in CI from the zip:
`test/clean-install.mjs`, see `features/setup.md`.

## Stick-man features

[`features/README.md`](features/README.md) lists each stick-man feature with the command that proves it (render
tiers, gates, sound, stations). A render for review is medium; 1080x1920 only when the user says "full".

A proof is the real page drawn by the real engine: never stub the engine, and never loosen a threshold to make a
film pass. A video that shows an error or a blank frame is a failed proof, not a rough take.

## Proof page

A PR that changes what a user gets ends with one page Kai opens to decide it. Fill
`~/.claude/orchestrate/proof/<pr>/proof.json` and put the media beside it:

```json
{ "pr": 24, "title": "...", "risk": "low|medium|high", "prUrl": "https://github.com/...",
  "youWillSee": ["one thing Kai sees, in his words"], "video": "flow.mp4",
  "states": [{ "name": "Default", "prototype": null, "before": "before.jpg", "after": "after.jpg" }],
  "numbers": [{ "label": "Draft, 5 s reel", "source": "measured", "expected": 7, "app": 7.1, "tolerancePct": 30 }],
  "checks": [{ "label": "journeys: 33 ok, 0 failed", "ok": true }], "cost": "...", "undo": "Revert the PR" }
```

`node .claude/skills/verify/proof-page.mjs ~/.claude/orchestrate/proof/<pr>` fails on a missing file, shrinks the
video (sound kept) and writes `index.html` and `comment.md`. `states` is for a change to a screen: one with no
`prototype` adds a failing check; a change with no screen leaves it empty. Publish `index.html` as a private artifact
with its media, put the URL in `comment.md`, then `gh pr comment <pr> --body-file comment.md`. Kai merges after that.

## Cleanup

`journeys.mjs` deletes its unzipped kit at the end and keeps the evidence. Delete only films you created for a test.
