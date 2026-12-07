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
| docs | Docs, tests, the verify skill; nothing a buyer's run does changes | `gate (v2)` green | Kai (pstack: the agent stops at merge-ready) |
| small | Under about 1000 lines and 10 files, no external surface | `gate (v2)` green, plus `journeys.mjs --only=<the features it touches>` | Kai, then the agent runs the smoke below |
| complex | Any external surface, or above the small size | One independent reviewer and a proof page | Kai, after the proof page |

An external surface is any of these: what ships in the zip (`kit.manifest`, `release/`, `kit/`), a process being started or killed, a write outside the film's folder, or an outbound write such as Polar or a release.

### One independent review per PR

Every PR gets one independent review (`/code-review`) and no more: the builder fixes its findings, then Kai merges (Kai 05/12, 06/12). No second or third round, no replay on old PRs. The reviewer is never the builder and sees only the diff and the PR body. The orchestrator may rerun the reviewer's exact failing case after a fix. A docs-only PR needs CI alone.

Every PR body follows `.github/PULL_REQUEST_TEMPLATE.md`, which overrides the pstack `worker.md` PR headings (Why / What changed / Scope ...) in this repo: the problem, `## What changes` with a main and this PR table, `## Live evidence` for a change under `styles/stick-man/`, `kit/` or `core/` (`node tools/run/prmedia.mjs <main.png> <pr.png>` prints the table), `Not covered:` and `## Tests`. `tools/run/prbody.mjs` reads the live body in the `checks` job and names every missing part; editing the body reruns it.

Smoke after a merge, on `main` in a worktree: `node .claude/skills/verify/journeys.mjs --only=<the journeys the PR touches>`; a PR that touches none skips it. A red smoke points at the last merge: fix or revert it before the next one.

A PR that passed alone can still break `main` next to another. The merge queue guards it: it tests each PR on top of `main` and the PRs ahead of it (`merge_group` in `checks.yml`), and there the heavy files run on eight legs, which a PR run never does. A PR run is the `checks` job and `gate (v2)`, about two minutes; `gate (v2)` is the only check `main` requires, and it writes the one sticky CI comment on the PR (what failed, the command that reruns it, the slowest files). Enqueue a PR after `ciwait.mjs` says GREEN.

### Waiting on CI

Only the orchestrator waits on a PR's CI, once, with `node tools/run/ciwait.mjs <pr>` run in the background (its exit wakes the session). Builders commit and stop: a hook blocks `git push` and `ciwait` in subagents. It stops with one reason: GREEN, RED (the failed required check, with its link), NEVER_STARTED (a required check nothing will run, or no workflow at all), CONFLICT, CLOSED, GH_ERROR or TIMEOUT (25 min from the first call for that head). Never write an `until`/`sleep`/`pgrep` loop or a bare `gh pr checks --watch`.

## Who does what

- One builder and one independent reviewer per complex change, no more agents. Reviewers and fan-out readers run Sonnet at medium effort.
- A fresh worktree per task, never Kai's main checkout. Link the setup from it rather than installing again: `ln -s ../studio-reel/node_modules node_modules; ln -s ../studio-reel/.pixi .pixi`. Remove both links, then the worktree, when the branch is pushed.
- Never run `pixi run` in such a worktree: the linked `.pixi` is the main checkout's. Use `node kit/studio.mjs`.

## Kai's Mac must not get hot

- One heavy run at a time on Kai's Mac. One `journeys.mjs` at a time: it takes a machine lock and refuses a second run. It uses every core.
- Mac Pro jobs: `tools/run/projob.mjs add` on pueue (`docs/pro-queue.md`); group limits: STANDARD.md §PM (Queue and machines).
- Run only what the change touches, with `--only`. Never rerun a green journey when only an unrelated file changed.
- `--full`, `--any` and the zip install are slow and hot: run them only when Kai asks or when a change is about that path. The install matrix belongs to CI (a `v*` tag, or Actions > install > Run workflow).
- Before a heavy run, check the load with `uptime`. Say what is running and for how long when it will take over a minute.

## Proof

- Proof goes the user's path: the commands a user types, the real page. A `skip:` is not a pass; say it.
- A complex change ends with a proof page (`.claude/skills/verify/SKILL.md`, Proof page), published as a private artifact and linked on the PR. A video that shows an error or a blank frame is a failed proof.
- Before reporting a PR as waiting on CI, the orchestrator runs `ciwait.mjs`: a job that never started (billing, a path filter) looks the same as a slow one, and it names which.
- A change to core, the engine, the tools or `kit/` updates its file in `.claude/skills/verify/features/`. `check-coverage.mjs` fails the PR otherwise.
