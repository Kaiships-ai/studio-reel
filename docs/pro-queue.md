# Mac Pro jobs on pueue

The Mac Pro runs jobs in parallel where the machine allows it. [pueue](https://github.com/Nukesor/pueue) is the queue: its daemon `pueued` keeps the queue, the parallel limit of each group, a process group per task and the state of every task. `tools/run/projob.mjs` files a job, readies a slot for it and reads the daemon's state. It does not supervise processes.

## Groups

| Group | Parallel | Default timeout | For |
|---|---|---|---|
| `gpu` | 2 | 30 min | 720p render, lookbench, hairswap |
| `cpu` | 3 | 60 min | `fits.mjs --hair`, heavy tests, ffmpeg, TTS |
| `light` | 2 | 5 min | doctor, git, fast tests |
| `exclusive` | 1 | 45 min | timing and perf benches (`perf-outfit`), anything whose numbers a neighbour would blur |

The limits come from `GROUPS` in `projob.mjs`, measured on 29/11: two hairswaps at once take 10.55 s against 10.13 s alone, and three `stick-hair-body` runs take 210 s against 196 s alone.

An `exclusive` job runs alone: it starts only when no `gpu`, `cpu` or other `exclusive` job runs, and no `gpu` or `cpu` job starts while it runs (`run.log` says `waits for <ids>`). Two runners that start together go in task-id order. The wait counts toward its timeout. On 29/11 stage-ab-3 timed beside a verify job and its numbers were noisy: a timing or perf job is `--kind exclusive`. Sheet captures, baselines and compares run as `gpu`: on 29/11 the PSNR between two captures run in parallel equaled the PSNR between two captures run alone, so a parallel run does not change the pixels. A timing bench still compares trunk and head interleaved inside one job, and runs `exclusive`. Every `pueue` call has a 30 s timeout.

## Jobs

```sh
node tools/run/projob.mjs add --id c3-hairswap-1405 --kind gpu --sha <40-hex sha on origin> --film hm-ep01 [--timeout 20] [--by c3-lead] [--heavy] \
  -- node styles/stick-man/tools/run/lookbench.mjs hairswap --out {out}
```

- The id is `<stage>-<task>-<HHMM>`: lowercase `[a-z0-9-]`, at most 40 characters. The link `films/_jobs/<id>` claims it, so an id is never used twice.
- The fan: when a `gpu` or `cpu` job starts and two or more of them run, or it was added with `--heavy`, projob runs `~/.projob/fan on`; when a `gpu` or `cpu` task ends and none of them runs or is queued (a paused task, or one queued in a paused group, does not count), `~/.projob/fan off`. It never runs the hook twice for the same state (the last `fan_on`/`fan_off` line of `films/_jobs/board.jsonl` is the state), does nothing when the hook is missing, sends the hook again after a `fan_error` or when the board has no fan line yet, runs each step as its own detached `projob.mjs fan` process (after the end file is written), and appends `{ts, who: "projob", event: "fan_on"|"fan_off"|"fan_error", job, reason}` to that board per call (`fan_error` when the hook exits non-zero).
- The job's folder is `~/studio-reel-pro/films/<film>/jobs/<id>/`. It holds `job.json` (what was asked, and the slot), `run.log`, `out/` and, at the end, `DONE` or `FAILED` with the exit and the time taken. The callback writes the end file from the daemon's result, so a killed job gets one too.
- `{out}` in any argument becomes the out folder. The job also gets `JOB_OUT` and `JOB_ID`.
- A job runs in the slot `~/studio-reel-pro-jobs/<group>-<n>`, where `n` is the worker number pueue gives the task, so two running jobs never share a slot. There are eight slots: `gpu-0` `gpu-1`, `cpu-0` to `cpu-2`, `light-0` `light-1`, `exclusive-0`. Before it starts, the slot is reset: a fetch if the sha is missing, `git reset --hard`, `git clean -ffdx` (it removes the `films`, `node_modules` and `.pixi` links too, never what they point at), `git checkout --detach <sha>`, and then the links to the checkout's `films`, `node_modules`, `.pixi` and `.env` (the voice keys, git-ignored) and to the two Kokoro model files in `core/tts/` (git-ignored, so a slot has none: oneline's offline voice fails in a job without them) are made again. Each git call has a timeout (5 min for the fetch, 1 min for the rest), runs without any of the caller's `GIT_*` variables (only `GIT_SSH`, `GIT_SSH_COMMAND` and `GIT_ASKPASS` stay), and never prompts; a reset that fails or times out ends the job `FAILED exit 1`, and `run.log` names the git call. A worker number with no slot (pueue's limits differ from `GROUPS`) ends the job `FAILED exit 1` before the reset.
- `--timeout` covers the whole job, the slot reset included: the clock starts when the task starts. A timeout, or a SIGTERM to the runner, sends SIGTERM to the task's process group at once, then SIGKILL 15 s later. The runner exits only once the group is empty: when the command ends and leaves processes behind (a background child, one that ignores SIGTERM), they get SIGTERM, and SIGKILL if any is left 15 s later. `run.log` says how many got SIGKILL. A stop during the slot reset reaches its git call the same way. If `ps` gives no answer, the signals go to the whole process group, the runner included, so a SIGKILL then ends the job `FAILED Killed`; `run.log` says so. A task whose process group `ps` cannot name at the start does not start (`FAILED exit 1`). A job that a timeout or a SIGTERM stopped ends `FAILED exit 143`, whatever the command's own exit, 0 included, also when the SIGTERM comes as the command ends or during the slot reset. `pueue kill -s SIGTERM <task>` stops a job the same way. A bare `pueue kill` sends SIGKILL, which gives the job no time to close its browser.
- Run `add` as `~/studio-reel-pro/tools/run/projob.mjs`: the task runs the `projob.mjs` that filed it, so `add` refuses any other copy (a slot's is reset under its job). If `pueue add` times out, the task may be queued anyway, so the id stays claimed: check `status` before you file the job again under a new id.
- Every slot links the checkout's `node_modules` and `.pixi`. An install (`npm i`, `pixi install`, a Playwright browser) changes them under every running job, so run it in `~/studio-reel-pro` by hand while `status` shows `RUNNING 0`, never as a job.
- Finished tasks stay in the daemon's state, with their environment. `pueue clean` drops them once their end files are written.

`node tools/run/projob.mjs status` prints the groups, the running jobs (slot, age, log age, last log line), the queue of each group in order, any task in another state (stashed, locked) under a heading of its own, and the last 10 finished jobs. It is read from `pueue status --json`, and starts with a `WARNING` when a group's limit in pueue differs from `GROUPS` (run `setup`).

## Live board in a browser

`tools/run/projob-web.mjs` serves the same board as a page that updates every second (Server-Sent Events, no libraries): busy slots per group on top, then a row per job (task, id, group, slot, `--by`, state, elapsed / timeout, the oneline stage it is in with a bar, the last line of `run.log`), the queue and the last 10 finished. A running job past its timeout shows `over time`. It is its own file, not a `projob.mjs` subcommand, because pueued runs `projob.mjs` for every task: a server that stays up should not change with it. It only reads (`pueue status --json`, `job.json`, the last line of `run.log`, the film's `oneline.json`: the film `run.log` names, else the job's film, only one started after the task did) and sends no command, out folder or other log line. It binds the named addresses only, never `0.0.0.0`:

```sh
node tools/run/projob-web.mjs --host 127.0.0.1,192.168.0.102 --port 8790   # http://192.168.0.102:8790/
```

On the Pro it runs from its own worktree `~/studio-reel-pro-web` (detached at a commit of `main`, never a slot) as the launchd user agent `local.projob-web` (`~/Library/LaunchAgents/local.projob-web.plist`, `KeepAlive`, log in `~/Library/Logs/projob-web.log`). Stop it with `launchctl bootout gui/$(id -u)/local.projob-web`, start it again with `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.projob-web.plist`; after a merge, `git -C ~/studio-reel-pro-web checkout --detach origin/main` (after a fetch) and `launchctl kickstart -k gui/$(id -u)/local.projob-web`.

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
node tools/run/projob.mjs setup      # the groups and the 7 slots (about 400 MB each)
node tools/run/projob.mjs status
```

`setup` is safe to run again. It sets the limits again, adds a missing group or slot, starts each group (a group left paused would never run a job) and prints a `WARNING` when the callback is missing. A failed `git worktree add` stops `setup` with git's message. It does not touch other worktrees: `git worktree list` shows any old ones, such as `~/studio-reel-pro-slots/s1` to `s3`, to remove by hand. Smoke test:

```sh
node tools/run/projob.mjs add --id pro-smoke-$(date +%H%M) --kind light --sha $(git rev-parse HEAD) --film _kit -- node tools/run/preflight.mjs --pro
node tools/run/projob.mjs status     # FINISHED shows the job DONE; its run.log is in films/_kit/jobs/<id>/
```

## Not covered

- A process that leaves the task's process group (its own session, as a detached Chromium is) outlives `pueue kill`. SIGTERM gives the job's own cleanup a chance to stop it first.
- If `pueued` itself is killed with SIGKILL, its tasks keep running, and after a restart the daemon lists them as `Killed`. launchd restarts the daemon. Check `ps` before you trust the board after a daemon crash.
- pueue stores each task's environment in its state file (`~/Library/Application Support/pueue/state.json`), as the client had it when the task was added.
- No message goes out when a job starts, ends or stalls. `status` and the live board are the board, and the end file is the signal.

