---
extends: feature, bug-fix, opening-a-pr
when: Changing the Kaiships Studio tooling, skills, styles or release in this repo. Not for making one film: that is /make-reel-stick-man.
---

# Studio-reel way of work

Kai's rules for changing this repo. Kai judges what he can see, so every change that reaches a user ends in a proof he can watch.

## Risk tiers

Every change gets one tier before work starts. The report names it.

| Tier | Entry | Gate before merge | Who merges |
| --- | --- | --- | --- |
| docs | Docs, tests, the verify skill; nothing a buyer's run does changes | `checks` green | Kai (pstack: the agent stops at merge-ready) |
| small | Under about 1000 lines and 10 files, no external surface | `checks` green, plus `journeys.mjs --only=<the features it touches>` | Kai, then the agent runs the smoke below |
| complex | Any external surface, or above the small size | One independent reviewer and a proof page | Kai, after the proof page |

An external surface is any of these: what ships in the zip (`kit.manifest`, `release/`, `kit/`), a process being started or killed, a write outside the film's folder, or an outbound write such as Polar or a release.

### Review rounds

`node tools/run/reviewtier.mjs` gives the review tier from the diff; `checks` prints it on every PR and fails when the PR body declares a lower one (`Review tier: <docs|small|guard>`). Every PR gets one round at most; the builder fixes its findings, then Kai merges (Kai 05/12, 06/12 "2. ok").

| Review tier | What the PR touches | Independent review rounds |
| --- | --- | --- |
| docs | Only notes nobody executes: `docs/`, READMEs, the verify feature map, `AGENT_LEARNING.md` | None: CI only |
| small | Anything else under 1000 lines and 10 files | One |
| guard | Code that decides a pass (gates, stations, judges, limits, goldens), CI, hooks and the merge path, what ships (kit, core, release, the manifest, an engine), what agents execute (skills, playbooks, `CLAUDE.md`, `AGENTS.md`), or over 1000 lines or 10 files | One, plus the tier's proof |

Replayed on PRs #240-#265 (`test/unit/reviewtier.test.mjs`): one round loses the real defects later rounds found on 10 of the 26; Kai chose speed over them (05/12).

Smoke after a merge, on `main` in a worktree: `node .claude/skills/verify/journeys.mjs --only=<the journeys the PR touches>`; a PR that touches none skips it. A red smoke points at the last merge: fix or revert it before the next one.

A PR that passed alone can still break `main` next to another (17/11: 4 PRs, then 6 failing tests, [#138](https://github.com/Kaiships-ai/studio-reel/issues/138); 02/12: #254 after #257, two voice-run tests). Until a merge queue guards `main`, before each merge run `gh pr update-branch <pr>` when CI ran against an older `main`, and merge only after `ciwait.mjs` says GREEN on that new head. With the merge queue on, enqueue instead: it tests each PR on top of `main` and the PRs ahead of it (`merge_group` in `checks.yml` and `install.yml`).

### Waiting on CI

Only the orchestrator waits on a PR's CI, once, with `node tools/run/ciwait.mjs <pr>` run in the background (its exit wakes the session). Builders commit and stop: a hook blocks `git push` and `ciwait` in subagents. It stops with one reason: GREEN, RED (the first failed required check, with its link), NEVER_STARTED (a required check nothing will run, or no workflow at all), CONFLICT, CLOSED, GH_ERROR or TIMEOUT (25 min from the first call for that head). Never write an `until`/`sleep`/`pgrep` loop or a bare `gh pr checks --watch`.

## Who does what

- One builder and one independent reviewer per complex change, no more agents. Reviewers and fan-out readers run Sonnet at medium effort.
- A fresh worktree per task, never Kai's main checkout. Link the setup from it rather than installing again: `ln -s ../studio-reel/node_modules node_modules; ln -s ../studio-reel/.pixi .pixi`. Remove both links, then the worktree, when the branch is pushed.
- Never run `pixi run` in such a worktree: the linked `.pixi` is the main checkout's. Use `node kit/studio.mjs`.

## Kai's Mac must not get hot

- One heavy run at a time on Kai's Mac. One `journeys.mjs` at a time: it takes a machine lock and refuses a second run. It uses every core.
- Mac Pro jobs: `tools/run/projob.mjs add` on pueue (`docs/pro-queue.md`); group limits: STANDARD.md §PM (Queue and machines).
- Run only what the change touches, with `--only`. Never rerun a green journey when only an unrelated file changed.
- `--full`, `--any` and the zip install are slow and hot: run them only when Kai asks or when a change is about that path. The install matrix belongs to CI (`test-all-os` label or a `v*` tag).
- Before a heavy run, check the load with `uptime`. Say what is running and for how long when it will take over a minute.

## Proof

- Proof goes the user's path: the commands a user types, the real page. A `skip:` is not a pass; say it.
- A complex change ends with a proof page (`.claude/skills/verify/SKILL.md`, Proof page), published as a private artifact and linked on the PR. A video that shows an error or a blank frame is a failed proof.
- Before reporting a PR as waiting on CI, the orchestrator runs `ciwait.mjs`: a job that never started (billing, a path filter) looks the same as a slow one, and it names which.
- A change to core, the engine, the tools or `kit/` updates its file in `.claude/skills/verify/features/`. `check-coverage.mjs` fails the PR otherwise.
