---
name: pro-queue-model
description: Model check of the Mac Pro job queue's exclusive rule (tools/run/projob.mjs on pueue). Use when a change touches projob.mjs blockers(), exec()'s wait loop, GROUPS, or how jobs are added, paused or started on pueue, or when an exclusive (timing/perf) job's numbers look blurred by a neighbour.
---

# pro-queue-model

## The promise

An `exclusive` job (timing and perf benches) runs alone on the Mac Pro: no `gpu`, `cpu` or other `exclusive` job runs
its command beside it (`docs/pro-queue.md`, "An `exclusive` job runs alone"). The harm when it breaks: a bench's
numbers are blurred by a neighbour and nobody sees it (29/11, stage-ab-3 timed beside a verify job).

Tests check single snapshots (`test/unit/projob.test.mjs`, `blockers`). The danger is the order of steps: several
runner processes poll pueue and read each other's `job.json` at their own pace. This check explores every order.

## Run it

```sh
node --test test/unit/projob-model.test.mjs      # under 1 s, fast tier, runs on every push and in CI
node test/unit/projob-model.mjs 4                # the same sweep for every mix of 1-4 jobs: ~2 min, 4.5 M states
node test/unit/projob-model.mjs 2 --pauses       # with `pueue pause -g` / `pueue start -g`: prints the known finding
```

No tool to install: the checker is plain Node (`test/unit/projob-model.mjs`), and the decision it calls is the real
`blockers` imported from `tools/run/projob.mjs`.

## What is checked

- **ExclusiveAlone**: in no reachable state is an exclusive job in `go` beside another gated job in `go` (a job of a
  paused group counts again once the group is started).
- **AllFinish**: from every reachable state some order of steps still ends with every job done (no two runners waiting
  on each other for ever, the deadlock the task-id tie break in `blockers` exists for).

Bound: every mix of 1-3 jobs of kinds gpu, cpu, exclusive in CI (33,884 states); 1-4 by hand (4,551,789 states, pass
at the sync commit). Group sizes are the real `GROUPS`.

## The model, and the code each step stands for

| Model step | Code |
|---|---|
| `projob add jN`: the task enters pueue Queued, ids in add order | `add()`, `projob.mjs` (`pueue add -g <kind> -l <id>`) |
| `pueue starts …`: one locked pass, every queued task whose group is running and has a free worker starts, in id order | pueue `task_handler.rs` (`spawn_new` under one state lock) |
| a command ends: pueue marks it done and starts what now fits in the same pass | `handle_finished_tasks` then `spawn_new`, same lock |
| `jN reads pueue status` | `exec()`: `const st = daemon()` (one `pueue status --json`) |
| `jN reads jM/job.json`: one file per step, other runners can move in between | `exec()`: the `go` callback, `load(repo, t.label).go` |
| `jN waits` / `sees nothing to wait for` | the real `blockers(me, st, go)` |
| `jN saves go … and starts its command` (state `go`) | `save(dir, { …, go: true })`, then `resetSlot`, `spawn` |
| `pueue pause -g g` / `pueue start -g g` (only with `--pauses`) | an operator on the Pro; pueue then reports the group's running tasks `Paused` and stops their runners |

Left out: light jobs (never gated), timeouts and `projob stop` (a stopped job only leaves), a task pueue reports
Running after its process died (it keeps blocking, which is safe), the fan, slots, and a crash between saving `go` and
the command.

## Reading a result

A failure prints the property, the job mix and the shortest sequence of steps, in the words above. For a picture of
the path, or of how the system moves between states when it passes, use the `/statechart` skill on the printed trace.

- **A real bug**: the trace is a sequence that can happen on the Pro (each step maps to the table). Report it with the
  trace; do not loosen the property.
- **A modelling error**: a step the code cannot take (check it against the table). Fix the model, and add the row.
- `the copy of blockers() decides like the real one` failing means `blockers` changed: update `blockersWith()` in the test
  so the seeded bugs still mutate the real logic.

## Seeded bugs (each must fail; the test file holds them)

- a gpu job that does not wait for a running exclusive job → ExclusiveAlone fails;
- no task-id tie break → AllFinish fails (two runners wait on each other for ever);
- the tie break reversed → fails.

Proven on the real file at the sync commit: changing `projob.mjs` `blockers` to `&& me.group === 'exclusive'` made
`node --test test/unit/projob-model.test.mjs` fail with ExclusiveAlone, `j1 (exclusive) runs beside j2 (gpu)`; the
revert passed again.

## Known finding (not fixed: a product change for Kai)

With pauses, ExclusiveAlone breaks: gpu job j1 and exclusive j2 both start; `pueue pause -g gpu`; j2 reads status
(j1 shows Paused, not Running, so `blockers` skips it); `pueue start -g gpu`; j1 reads j2's `go` (not saved yet) and,
lower id, goes; j2 goes too. Shorter form: a paused gpu job is invisible to an exclusive job, and resumes beside it.
The test `known finding, flip to expect a pass …` keeps this visible; when projob counts `Paused` tasks (or refuses `pause -g` on gated
groups), that test fails and should be flipped to expect a pass.

Also seen: without pauses the `go(t)` clause of `blockers` never changes a decision at bound 3, because pueue starts
tasks in id order in one locked pass. It is what protects the paused/resumed case above.

## Coverage record

- Covers: `tools/run/projob.mjs` `blockers`, `exec()`'s wait loop (`GATED`, the `daemon()` poll, the `go` save),
  `GROUPS`, `add()`; pueue's scheduler behaviour as described in the table.
- Sync commit: `c412e277`. Move it forward only after you have re-read the covered code at the new commit and
  confirmed the table still describes it. A change to the covered code after this commit means the model needs a look:
  `git log c412e277..HEAD -- tools/run/projob.mjs`.
