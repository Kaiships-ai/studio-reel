# Mac Pro jobs on pueue

The Mac Pro runs jobs in parallel where the machine allows it. [pueue](https://github.com/Nukesor/pueue) is the queue: its daemon `pueued` keeps the queue, the parallel limit of each group, a process group per task and the state of every task. `tools/run/projob.mjs` files a job, readies a slot for it and reads the daemon's state. It does not supervise processes.

## Groups

| Group | Parallel | Default timeout | For |
|---|---|---|---|
| `gpu` | 2 | 30 min | 720p render, lookbench, hairswap |
| `cpu` | 3 | 60 min | `fits.mjs --hair`, heavy tests, ffmpeg, TTS |
| `light` | 2 | 5 min | doctor, git, fast tests |
| `exclusive` | 1 | 45 min | baseline capture, timing bench, pixel-compare sheets |
| `ctl` | 1 | | `projob.mjs settle` only, never a job |

The limits come from `GROUPS` in `projob.mjs`, measured on 29/11: two hairswaps at once take 10.55 s against 10.13 s alone, and three `stick-hair-body` runs take 210 s against 196 s alone.

An exclusive job runs alone. The `exclusive` group stays paused, and only `settle` starts its tasks, one at a time. `settle` first pauses `gpu`, `cpu` and `light` (running jobs finish, no new ones start), then starts the oldest exclusive task on a fresh read that shows nothing else running. When no exclusive task is left, it starts the other groups again. `settle` runs as a task in `ctl`, which runs one task at a time, so no two plans act on the same read. The daemon's callback queues a `settle` after every job ends, even when writing its end file fails. A `settle` that fails waits 2 s and queues the next one. Every `pueue` call has a 30 s timeout.

## Jobs

```sh
node tools/run/projob.mjs add --id c3-hairswap-1405 --kind gpu --sha <40-hex sha on origin> --film hm-ep01 [--timeout 20] [--by c3-lead] \
  -- node styles/stick-man/tools/run/lookbench.mjs hairswap --out {out}
```

- The id is `<stage>-<task>-<HHMM>`: lowercase `[a-z0-9-]`, at most 40 characters. The link `films/_jobs/<id>` claims it, so an id is never used twice.
- The job's folder is `~/studio-reel-pro/films/<film>/jobs/<id>/`. It holds `job.json` (what was asked, and the slot), `run.log`, `out/` and, at the end, `DONE` or `FAILED` with the exit and the time taken. The callback writes the end file from the daemon's result, so a killed job gets one too.
- `{out}` in any argument becomes the out folder. The job also gets `JOB_OUT` and `JOB_ID`.
- A job runs in the slot `~/studio-reel-pro-jobs/<group>-<n>`, where `n` is the worker number pueue gives the task. There are seven slots: `gpu-0` `gpu-1`, `cpu-0` to `cpu-2`, `light-0` `light-1`. An exclusive job runs only while the other groups are idle, so it borrows `gpu-1` instead of having its own slot. Before it starts, the slot is reset: `git reset --hard`, `git clean -fdx` except the `films`, `node_modules` and `.pixi` links, a fetch if the sha is missing, then `git checkout --detach <sha>`, and the three links are made again if one is missing or points elsewhere. Each git call has a timeout (5 min for the fetch, 1 min for the rest) and never prompts; a reset that fails or times out ends the job `FAILED exit 1`, and `run.log` names the git call.
- A timeout, or a SIGTERM to the runner, sends SIGTERM to the task's process group at once, then SIGKILL 15 s later. The runner exits only once the group is empty: when the command ends and leaves processes behind (a background child, one that ignores SIGTERM), they get SIGTERM, and SIGKILL if any is left 15 s later. `run.log` says how many got SIGKILL. `pueue kill -s SIGTERM <task>` stops a job the same way. A bare `pueue kill` sends SIGKILL, which gives the job no time to close its browser.
- Run `add` from `~/studio-reel-pro`, never from a slot: the task runs the `projob.mjs` that filed it.

`node tools/run/projob.mjs status` prints the groups, the running jobs (slot, age, log age, last log line), the queue (what each job waits for) and the last 10 finished jobs. It is read from `pueue status --json`. It shows `CONFLICT` if an exclusive job ever runs beside another one.

## Messages

When `films/_jobs/notify.json` exists, it is the command (an argv array of strings) that sends each message. `{text}` in it becomes the message. A `notify.json` that does not parse is logged (in `run.log`, or the daemon's log for the callback) and ignored; it never stops a job or its end file:

```
[job] <id> · <kind> · <slot> · BẮT ĐẦU
[job] <id> · <kind> · <slot> · XONG <took> · <out>
[job] <id> · <kind> · <slot> · LỖI exit <n>   (and the last 10 log lines)
[job] <id> · <kind> · <slot> · KẸT <min>m     (no new log line for 10 min)
```

## Set up the Pro (once)

```sh
brew install pueue
mkdir -p ~/Library/Application\ Support/pueue
cat > ~/Library/Application\ Support/pueue/pueue.yml <<EOF
daemon:
  callback: "PATH=$(dirname "$(command -v pueue)"):\$PATH $(command -v node) $HOME/studio-reel-pro/tools/run/projob.mjs done {{ id }}"
EOF
brew services start pueue            # pueued starts now and at every login
cd ~/studio-reel-pro && git pull --ff-only
node tools/run/projob.mjs setup      # the groups, the exclusive pause and the 7 slots (about 400 MB each)
node tools/run/projob.mjs status
```

`setup` makes `films` in the checkout first, so every slot gets its link. It is safe to run again. It sets the limits again, adds a missing group or slot and prints a `WARNING` when the callback is missing. Once the new slots exist, it removes the old slots `~/studio-reel-pro-slots/s1` to `s3` with `git worktree remove` (after unlinking their `films`, `node_modules` and `.pixi` links). A slot with other changes is kept and named in a `WARNING`. A failed `git worktree add` stops `setup` with git's message. Smoke test:

```sh
node tools/run/projob.mjs add --id pro-smoke-$(date +%H%M) --kind light --sha $(git rev-parse HEAD) --film _kit -- node tools/run/preflight.mjs --pro
node tools/run/projob.mjs status     # FINISHED shows the job DONE; its run.log is in films/_kit/jobs/<id>/
```

## Not covered

- A process that leaves the task's process group (its own session, as a detached Chromium is) outlives `pueue kill`. SIGTERM gives the job's own cleanup a chance to stop it first.
- If `pueued` itself is killed with SIGKILL, its tasks keep running, and after a restart the daemon lists them as `Killed`. launchd restarts the daemon. Check `ps` before you trust the board after a daemon crash.
- pueue stores each task's environment in its state file (`~/Library/Application Support/pueue/state.json`), as the client had it when the task was added.
- `light` jobs wait while an exclusive job runs, because exclusive means alone on the machine.
- There is no 30-minute summary message and no claude.ai status page yet. `status` is the board.
