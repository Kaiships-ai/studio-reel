import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { add, blockers, board, fan, fanNext, call, claim, done, drift, group, linkSlot, outcome, parse, pgidOf, resetSlot, SLOTS, tail, tookOf, withOut } from '../../tools/run/projob.mjs';
import { noGitEnv } from '../../tools/run/git-env.mjs';

const SHA = 'a'.repeat(40);
const ok = ['--id', 'c3-hairswap-1405', '--kind', 'gpu', '--sha', SHA, '--film', 'hm-ep01', '--', 'node', 'x.mjs', '--out', '{out}'];
const tmp = () => mkdtempSync(join(tmpdir(), 'projob-unit-'));

test('a job is the convention of pro-queue.md, its command kept as argv', () => {
  const job = parse(ok);
  assert.deepEqual({ ...job, by: 'x' }, { id: 'c3-hairswap-1405', kind: 'gpu', sha: SHA, film: 'hm-ep01', timeout: 30, by: 'x', heavy: false, cmd: ['node', 'x.mjs', '--out', '{out}'] });
  assert.equal(parse(ok.map(a => a === 'gpu' ? 'cpu' : a)).timeout, 60, 'each kind has its default timeout');
  assert.equal(parse(['--timeout', '0.5', ...ok]).timeout, 0.5);
});

test('a bad flag or value is refused, naming what is wrong', () => {
  const swap = (k, v) => ok.map((a, i) => ok[i - 1] === k ? v : a);
  for (const [args, why] of [
    [swap('--id', 'C3-Hair'), /--id/], [swap('--id', 'x'.repeat(41)), /--id/], [swap('--kind', 'gpux'), /--kind: one of gpu, cpu, light, exclusive$/m],
    [swap('--kind', 'constructor'), /--kind/], [swap('--sha', 'abc1234'), /--sha/], [swap('--film', '_jobs'), /--film/], [swap('--film', '../x'), /--film/],
    [['--timeout', '601', ...ok], /--timeout/], [['--timeout', 'soon', ...ok], /--timeout/], [ok.slice(0, ok.indexOf('--') + 1), /after --/], [['--heavy', ...swap('--kind', 'light')], /--heavy/],
  ]) assert.throws(() => parse(args), why, args.join(' '));
  assert.throws(() => parse(['--slot', 'gpu-0', ...ok]), /Unknown option '--slot'/, 'an unknown flag is never ignored');
  assert.throws(() => parse(['stray', ...ok]), /Unexpected argument 'stray'/, 'the command goes after --');
});

test('an id is claimed once: films/<film>/jobs/<id> with job.json and out/, never reused', () => {
  const repo = tmp();
  try {
    const job = parse(ok), dir = claim(repo, job);
    assert.equal(dir, join(repo, 'films/hm-ep01/jobs/c3-hairswap-1405'));
    assert.ok(lstatSync(join(repo, 'films/_jobs/c3-hairswap-1405')).isSymbolicLink(), 'the claim is the link in films/_jobs');
    const saved = JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8'));
    assert.equal(saved.out, join(dir, 'out'));
    assert.ok(existsSync(saved.out));
    assert.throws(() => claim(repo, { ...job, film: '_kit' }), /id c3-hairswap-1405 is taken/, 'another film cannot take it either');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('a claim whose folder cannot be made gives the id back', () => {
  const repo = tmp();
  try {
    const job = parse(ok);
    mkdirSync(join(repo, 'films/hm-ep01'), { recursive: true }); writeFileSync(join(repo, 'films/hm-ep01/jobs'), 'a file where the folder goes');
    assert.throws(() => claim(repo, job), /ENOTDIR|EEXIST/);
    assert.deepEqual(readdirSync(join(repo, 'films/_jobs')), [], 'the link is undone');
    rmSync(join(repo, 'films/hm-ep01/jobs'));
    assert.equal(claim(repo, job), join(repo, 'films/hm-ep01/jobs', job.id), 'the same id claims once the folder can be made');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('a refused pueue add gives the id back, one that timed out keeps it', () => {
  const repo = tmp();
  try {
    const job = parse(ok);
    assert.throws(() => add(repo, job, () => { throw new Error('pueue add: daemon down'); }), /daemon down/);
    assert.ok(!existsSync(join(repo, 'films/_jobs', job.id)) && !existsSync(join(repo, 'films/hm-ep01/jobs', job.id)), 'the claim is undone');
    const calls = [];
    add(repo, job, (...a) => calls.push(a.slice(0, 5).join(' ')));
    assert.deepEqual(calls, ['add -g gpu -l c3-hairswap-1405'], 'the same id goes in once pueue answers');
    const late = parse(ok.map(a => a === 'c3-hairswap-1405' ? 'c3-late-1406' : a));
    assert.throws(() => add(repo, late, () => { throw new Error('pueue add: timed out after 30 s'); }), /keeps its claim/);
    assert.ok(existsSync(join(repo, 'films/_jobs', late.id)), 'an add that timed out may be queued: its id stays claimed');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('eight slots, one per worker: gpu 2, cpu 3, light 2, exclusive 1', () => {
  assert.deepEqual(SLOTS, ['gpu-0', 'gpu-1', 'cpu-0', 'cpu-1', 'cpu-2', 'light-0', 'light-1', 'exclusive-0']);
});

test('took is the run time, or - for a task killed before it started', () => {
  assert.equal(tookOf({ enqueued_at: '2026-11-29T10:00:00Z', start: '2026-11-29T10:00:05Z', end: '2026-11-29T10:01:10Z' }), '1m5s');
  assert.equal(tookOf({ enqueued_at: '2026-11-29T10:00:00Z', start: null, end: '2026-11-29T10:01:10Z' }), '-');
});

test('tail reads only the end of a log, so a 3 GB run.log costs nothing', () => {
  const box = tmp(), f = join(box, 'run.log');
  try {
    truncateSync((writeFileSync(f, ''), f), 3e9);
    appendFileSync(f, 'one\ntwo\nlast line\n');
    assert.equal(tail(f, 1), 'last line');
    assert.equal(tail(f, 2), 'two\nlast line');
    assert.equal(tail(join(box, 'none.log'), 1), '');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('{out} becomes the out folder in every argument, nothing else changes', () => {
  assert.deepEqual(withOut(['--out', '{out}', '--mp4', '{out}/a.mp4', '{outx}', '$JOB_OUT'], '/o'), ['--out', '/o', '--mp4', '/o/a.mp4', '{outx}', '$JOB_OUT']);
});

const task = (id, group, state) => ({ id, group, label: `j${id}`, status: { [state]: { enqueued_at: '2026-11-29T10:00:00+07:00', start: '2026-11-29T10:00:01+07:00' } } });
const st = (tasks, paused = []) => ({ tasks: Object.fromEntries(tasks.map(t => [t.id, t])), groups: Object.fromEntries(['gpu', 'cpu', 'light', 'exclusive', 'ctl'].map(g => [g, { status: paused.includes(g) ? 'Paused' : 'Running', parallel_tasks: g === 'exclusive' ? 1 : 2 }])) });

test('an exclusive job waits while a gpu job runs, a gpu job waits while an exclusive job runs, light never waits', () => {
  const running = (id, group) => task(id, group, 'Running'), none = () => false, all = () => true;
  const gpu = running(1, 'gpu'), ex = running(2, 'exclusive');
  assert.deepEqual(blockers(ex, st([gpu, ex]), all), ['j1'], 'exclusive waits on the gpu job that started');
  assert.deepEqual(blockers(gpu, st([gpu, ex]), all), ['j2'], 'gpu waits on the exclusive job that started');
  assert.deepEqual(blockers(ex, st([running(3, 'cpu'), ex]), all), ['j3'], 'a cpu job counts too');
  assert.deepEqual(blockers(gpu, st([gpu, running(4, 'gpu')]), all), [], 'gpu beside gpu is fine');
  assert.deepEqual(blockers(running(5, 'light'), st([gpu, ex]), all), [], 'light is never gated by blockers (a light job never waits)');
  assert.deepEqual(blockers(ex, st([task(1, 'gpu', 'Queued'), task(3, 'gpu', 'Done'), ex]), all), [], 'only a running job blocks');
  // two runners that start together: the lower task id goes first, the other waits, never both and never neither
  const a = running(7, 'exclusive'), b = running(8, 'gpu');
  assert.deepEqual(blockers(a, st([a, b]), none), [], 'the lower id does not wait on one that has not started');
  assert.deepEqual(blockers(b, st([a, b]), none), ['j7'], 'the higher id waits');
  assert.deepEqual(blockers(a, st([a, b]), t => t.id === 8), ['j8'], 'the lower id waits on one that already started');
});

test('status warns when pueue runs a group at another limit than GROUPS, or lacks it', () => {
  assert.equal(drift(st([])), 'WARNING: pueue runs cpu 2 at a time, GROUPS in projob.mjs says 3: run node tools/run/projob.mjs setup\n');
  assert.equal(drift({ groups: { gpu: { parallel_tasks: 2 }, cpu: { parallel_tasks: 3 } } }), 'WARNING: pueue has no group light, GROUPS in projob.mjs says 2: run node tools/run/projob.mjs setup\nWARNING: pueue has no group exclusive, GROUPS in projob.mjs says 1: run node tools/run/projob.mjs setup\n');
  assert.equal(drift({ groups: { gpu: { parallel_tasks: 2 }, cpu: { parallel_tasks: 3 }, light: { parallel_tasks: 2 }, exclusive: { parallel_tasks: 1 } } }), '');
});

test('add runs only from the checkout\'s own tools/run, never from a slot or another copy', () => {
  const box = tmp();
  try {
    const r = spawnSync(process.execPath, [join(ROOT, 'tools/run/projob.mjs'), 'add', ...ok], { encoding: 'utf8', env: { ...noGitEnv(), PRO_CHECKOUT: box } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /projob: run .*tools\/run\/projob\.mjs add, not .*: the task runs the projob\.mjs that filed it/);
    assert.ok(!existsSync(join(box, 'films')), 'nothing was claimed');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a finished task leaves DONE or FAILED with its exit or how it ended', () => {
  const done = r => ({ status: { Done: { result: r } } });
  assert.deepEqual(outcome(done('Success')), { file: 'DONE', text: 'exit 0' });
  assert.deepEqual(outcome(done({ Failed: 3 })), { file: 'FAILED', text: 'exit 3' });
  assert.deepEqual(outcome(done('Killed')), { file: 'FAILED', text: 'Killed' });
  assert.deepEqual(outcome(done({ FailedToSpawn: 'no such file' })), { file: 'FAILED', text: 'FailedToSpawn no such file' });
});

test('the board is the daemon\'s state: running, queue, finished; other groups left out', () => {
  const now = Date.parse('2026-11-29T10:05:01+07:00'), end = (t, result) => ({ ...t, status: { Done: { ...t.status.Done, end: '2026-11-29T10:00:01+07:00', result } } });
  const lines = board(st([task(1, 'gpu', 'Running'), task(2, 'gpu', 'Queued'), task(3, 'cpu', 'Queued'), task(4, 'gpu', 'Queued'), end(task(5, 'cpu', 'Done'), { Failed: 3 }), end(task(6, 'gpu', 'Done'), 'Killed'), task(7, 'ctl', 'Running')], ['light']),
    { j1: { slot: 'gpu-0', last: 'hair 4/11', logAge: '3s' } }, now).split('\n');
  assert.equal(lines[0], 'groups  gpu 1/2 · cpu 0/2 · light 0/2 paused · exclusive 0/1');
  assert.ok(lines.includes('  j1  gpu  gpu-0  5m0s  log 3s ago  hair 4/11'), lines.join('\n'));
  assert.deepEqual(lines.filter(l => /^ {2}\d\./.test(l)), ['  1. j2  gpu', '  1. j3  cpu', '  2. j4  gpu'], 'each group\'s queue in order');
  assert.ok(lines.includes('  j5  cpu  FAILED exit 3  5m0s ago'));
  assert.ok(lines.includes('  j6  gpu  FAILED Killed  5m0s ago'));
  assert.ok(!lines.some(l => l.includes('j7')), 'a task outside gpu, cpu and light is not a job');
});

test('a stashed or locked task, or one in any other state, shows under a heading of its own', () => {
  const lines = board(st([task(1, 'gpu', 'Stashed'), task(2, 'cpu', 'Locked'), task(3, 'light', 'Stashed'), task(4, 'gpu', 'Weird')]), {}).split('\n');
  for (const want of ['STASHED 2', '  j1  gpu', '  j3  light', 'LOCKED 1', '  j2  cpu', 'WEIRD 1', '  j4  gpu']) assert.ok(lines.includes(want), `${want}\n${lines.join('\n')}`);
});

test('a slot reset leaves the sha and the links again, the model files too, nothing from the last job', async () => {
  const box = tmp(), repo = join(box, 'repo'), slot = join(box, 'gpu-0'), env = noGitEnv();
  const git = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  try {
    mkdirSync(repo);
    git(repo, 'init', '-q'); writeFileSync(join(repo, '.gitignore'), '*.log\n'); writeFileSync(join(repo, 'a.txt'), 'one'); git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'one');
    const first = git(repo, 'rev-parse', 'HEAD');
    writeFileSync(join(repo, 'a.txt'), 'two'); git(repo, 'commit', '-qam', 'two');
    const second = git(repo, 'rev-parse', 'HEAD');
    git(repo, 'worktree', 'add', '-q', '--detach', slot, first);
    for (const k of ['films', 'node_modules', '.pixi']) { mkdirSync(join(repo, k)); writeFileSync(join(repo, k, 'keep'), k); symlinkSync(join(repo, k), join(slot, k)); }
    const ks = ['core/tts/kokoro-v1.0.onnx', 'core/tts/voices-v1.0.bin'];
    mkdirSync(join(repo, 'core/tts'), { recursive: true }); mkdirSync(join(slot, 'core/tts'), { recursive: true });
    for (const k of ks) { writeFileSync(join(repo, k), k); symlinkSync(join(repo, k), join(slot, k)); }
    writeFileSync(join(slot, 'a.txt'), 'edited'); writeFileSync(join(slot, 'junk.txt'), 'x'); writeFileSync(join(slot, 'render.log'), 'ignored');
    mkdirSync(join(slot, 'out/deep'), { recursive: true }); writeFileSync(join(git(slot, 'rev-parse', '--absolute-git-dir'), 'index.lock'), '');
    await resetSlot(slot, second);
    linkSlot(repo, slot);
    assert.equal(git(slot, 'rev-parse', 'HEAD'), second);
    assert.equal(readFileSync(join(slot, 'a.txt'), 'utf8'), 'two');
    assert.deepEqual(['junk.txt', 'render.log', 'out'].filter(f => existsSync(join(slot, f))), [], 'untracked and ignored files are gone');
    assert.ok(['films', 'node_modules', '.pixi'].every(k => readlinkSync(join(slot, k)) === join(repo, k) && readFileSync(join(repo, k, 'keep'), 'utf8') === k), 'the links are back, and what they point at is untouched');
    assert.ok(ks.every(k => readlinkSync(join(slot, k)) === join(repo, k) && readFileSync(join(repo, k), 'utf8') === k), 'the model links are back, the models untouched');
    assert.deepEqual(git(slot, 'status', '--porcelain', '--ignored').split('\n').sort(), ['?? .pixi', '?? core/', '?? films', '?? node_modules'], 'nothing else is in the slot');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a git call that hangs fails the reset with a timeout, and git never prompts', async () => {
  const box = tmp(), bin = join(box, 'bin'), seen = join(box, 'prompt');
  try {
    mkdirSync(bin); mkdirSync(join(box, 'slot'));
    writeFileSync(join(bin, 'git'), `#!/bin/sh\necho "$GIT_TERMINAL_PROMPT" > '${seen}'\nexec sleep 5\n`); chmodSync(join(bin, 'git'), 0o755);
    const t0 = Date.now();
    await assert.rejects(resetSlot(join(box, 'slot'), SHA, { ...noGitEnv(), PATH: `${bin}${delimiter}${process.env.PATH}` }, { git: 1500, fetch: 1500 }), /git rev-parse --absolute-git-dir: timed out after 1.5 s/);
    assert.ok(Date.now() - t0 < 4500, 'it did not wait for git');
    assert.equal(readFileSync(seen, 'utf8').trim(), '0');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a slot gets its films, node_modules and .pixi links back, whatever stood in their place', () => {
  const box = tmp(), repo = join(box, 'repo'), slot = join(box, 'gpu-0');
  try {
    for (const k of ['films', 'node_modules', '.pixi']) mkdirSync(join(repo, k), { recursive: true });
    mkdirSync(join(slot, '.pixi/envs'), { recursive: true }); symlinkSync(join(box, 'elsewhere'), join(slot, 'node_modules'));
    linkSlot(repo, slot);
    for (const k of ['films', 'node_modules', '.pixi']) assert.equal(readlinkSync(join(slot, k)), join(repo, k), k);
    linkSlot(repo, slot);
    assert.equal(readlinkSync(join(slot, 'films')), join(repo, 'films'), 'a second run changes nothing');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a slot gets the git-ignored Kokoro model files linked in, so oneline\'s offline voice runs in a job', () => {
  const box = tmp(), repo = join(box, 'repo'), slot = join(box, 'light-0'), ks = ['core/tts/kokoro-v1.0.onnx', 'core/tts/voices-v1.0.bin'];
  try {
    mkdirSync(join(repo, 'core/tts'), { recursive: true }); mkdirSync(join(slot, 'core/tts'), { recursive: true });
    for (const k of ks) writeFileSync(join(repo, k), k);
    linkSlot(repo, slot);
    for (const k of ks) assert.equal(readlinkSync(join(slot, k)), join(repo, k), k);
    const bare = join(box, 'bare'); mkdirSync(bare);
    assert.deepEqual(linkSlot(join(box, 'norepo'), bare), ['.env', ...ks], 'a host with no model and no .env reports all three');
    assert.ok(ks.every(k => !existsSync(join(bare, k))));
    mkdirSync(join(box, 'nodir')); assert.deepEqual(linkSlot(repo, join(box, 'nodir')), ['.env'], 'a slot with no core/tts gets it made');
    assert.ok(ks.every(k => readlinkSync(join(box, 'nodir', k)) === join(repo, k)));
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a slot gets the checkout\'s git-ignored .env linked in, so a job\'s voice has its keys', () => {
  const box = tmp(), repo = join(box, 'repo'), slot = join(box, 'cpu-0');
  try {
    mkdirSync(repo); mkdirSync(slot); writeFileSync(join(repo, '.env'), 'K=v\n'); writeFileSync(join(slot, '.env'), 'stale');
    assert.ok(!linkSlot(repo, slot).includes('.env'));
    assert.equal(readlinkSync(join(slot, '.env')), join(repo, '.env'));
    assert.equal(readFileSync(join(repo, '.env'), 'utf8'), 'K=v\n', 'the checkout\'s .env is untouched');
    rmSync(join(repo, '.env'));
    assert.ok(linkSlot(repo, slot).includes('.env'), 'a checkout with no .env is reported');
    assert.ok(!existsSync(join(slot, '.env')));
  } finally { rmSync(box, { recursive: true, force: true }); }
});

const ended = (id, group, label, path, result = 'Success') => JSON.stringify({ tasks: { [id]: { id, group, label, path, status: { Done: { result, start: '2026-11-29T10:00:00Z', end: '2026-11-29T10:00:05Z' } } } } });

test('done writes DONE or FAILED from the daemon\'s result, and only for a job of ours', () => {
  const repo = tmp();
  try {
    const job = parse(ok), dir = claim(repo, job);
    done('4', () => ended(4, 'gpu', job.id, repo), join(repo, 'no-hook'));
    assert.equal(readFileSync(join(dir, 'DONE'), 'utf8'), 'exit 0 · 5s\n');
    for (const [id, g, label] of [[5, 'ctl', job.id], [6, 'gpu', undefined], [7, 'gpu', 'not-a-job']]) done(String(id), () => ended(id, g, label, repo), join(repo, 'no-hook'));
    assert.deepEqual(readdirSync(dir).sort(), ['DONE', 'job.json', 'out']);
    done('8', () => ended(8, 'gpu', job.id, repo, { Failed: 2 }), join(repo, 'no-hook'));
    assert.deepEqual(readdirSync(dir).sort(), ['FAILED', 'job.json', 'out'], 'a restarted job keeps one end file, the last');
    done('9', () => ended(9, 'gpu', job.id, repo), join(repo, 'no-hook'));
    assert.deepEqual(readdirSync(dir).sort(), ['DONE', 'job.json', 'out']);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('a pueue call that hangs fails after its timeout, naming the call', () => {
  const box = tmp(), path = process.env.PATH;
  try {
    writeFileSync(join(box, 'pueue'), '#!/bin/sh\nexec sleep 5\n'); chmodSync(join(box, 'pueue'), 0o755);
    process.env.PATH = `${box}${delimiter}${path}`;
    const t0 = Date.now();
    assert.throws(() => call('pueue', ['status', '--json'], { timeout: 1000 }), /pueue status --json: timed out after 1 s/);
    assert.ok(Date.now() - t0 < 4000, 'it did not wait for pueue');
  } finally { process.env.PATH = path; rmSync(box, { recursive: true, force: true }); }
});

test('ps that gives no answer leaves the job\'s process group unknown, never empty', () => {
  const box = tmp(), path = process.env.PATH;
  try {
    const pg = pgidOf(process.pid);
    assert.ok(pg > 0 && Array.isArray(group(pg)) && !group(pg).includes(process.pid), 'the real ps lists the group, less this process');
    writeFileSync(join(box, 'ps'), '#!/bin/sh\n/bin/ps "$@"\nexit 1\n'); chmodSync(join(box, 'ps'), 0o755);
    process.env.PATH = `${box}${delimiter}${path}`;
    assert.equal(group(pg), null);
  } finally { process.env.PATH = path; rmSync(box, { recursive: true, force: true }); }
});

test('a job stopped by a SIGTERM exits 143, also when the SIGTERM comes after the command ended 0; control: unstopped, 0', async () => {
  const box = tmp(), repo = join(box, 'repo'), slots = join(box, 'slots'), env = noGitEnv();
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, env, encoding: 'utf8' }).stdout.trim();
  try {
    mkdirSync(repo); git('init', '-q'); writeFileSync(join(repo, 'README'), 'x'); git('add', '.'); git('commit', '-qm', 'x');
    const sha = git('rev-parse', 'HEAD');
    const run = (worker, script) => {
      git('worktree', 'add', '-q', '--detach', join(slots, `light-${worker}`), sha);
      const job = parse(['--id', `late-${worker}`, '--kind', 'light', '--sha', sha, '--film', '_kit', '--', 'sh', '-c', script]);
      claim(repo, job);
      const p = spawn(process.execPath, [join(ROOT, 'tools/run/projob.mjs'), 'exec', job.id], { detached: true, stdio: 'ignore',
        env: { ...env, PRO_CHECKOUT: repo, PRO_WORKTREES: slots, PUEUE_GROUP: 'light', PUEUE_WORKER_ID: String(worker) } });
      return new Promise(r => p.on('exit', code => r(code)));
    };
    const [late, plain] = await Promise.all([run(0, "trap '' TERM; R=$PPID; (sleep 1; kill -TERM $R; sleep 1) & exit 0"), run(1, "trap '' TERM; (sleep 1) & exit 0")]);
    assert.equal(late, 143, 'the SIGTERM came while the runner waited on what the command left behind');
    assert.equal(plain, 0);
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a SIGTERM during the slot reset kills its git and ends the job 143; a worker with no slot is refused', async () => {
  const box = tmp(), repo = join(box, 'repo'), slots = join(box, 'slots'), bin = join(box, 'bin'), pidFile = join(box, 'git.pid'), env = noGitEnv();
  const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, env, encoding: 'utf8' }).stdout.trim();
  const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
  try {
    mkdirSync(repo); mkdirSync(bin); git('init', '-q'); writeFileSync(join(repo, 'README'), 'x'); git('add', '.'); git('commit', '-qm', 'x');
    git('worktree', 'add', '-q', '--detach', join(slots, 'light-0'), 'HEAD');
    writeFileSync(join(bin, 'git'), `#!/bin/sh\nif [ "$1" = fetch ]; then echo $$ > '${pidFile}'; exec sleep 30; fi\nexec '${realGit}' "$@"\n`); chmodSync(join(bin, 'git'), 0o755);
    const run = (id, worker) => {
      claim(repo, parse(['--id', id, '--kind', 'light', '--sha', 'b'.repeat(40), '--film', '_kit', '--', 'true']));
      const p = spawn(process.execPath, [join(ROOT, 'tools/run/projob.mjs'), 'exec', id], { detached: true, stdio: 'ignore',
        env: { ...env, PATH: `${bin}${delimiter}${process.env.PATH}`, PRO_CHECKOUT: repo, PRO_WORKTREES: slots, PUEUE_GROUP: 'light', PUEUE_WORKER_ID: String(worker) } });
      return { p, code: new Promise(r => p.on('exit', code => r(code))) };
    };
    const log = id => readFileSync(join(repo, 'films/_kit/jobs', id, 'run.log'), 'utf8');
    const stray = run('no-slot', 7);
    assert.equal(await stray.code, 1);
    assert.match(log('no-slot'), /worker light-7 has no slot \(GROUPS gives gpu-0 .* exclusive-0\): pueue's limits differ/);
    const job = run('mid-fetch', 0);
    for (let i = 0; i < 100 && !existsSync(pidFile); i++) await new Promise(r => setTimeout(r, 50));
    const fetchPid = Number(readFileSync(pidFile, 'utf8'));
    assert.ok(alive(fetchPid), 'the fake fetch is running');
    const t0 = Date.now();
    job.p.kill('SIGTERM');
    assert.equal(await job.code, 143, log('mid-fetch'));
    assert.ok(Date.now() - t0 < 10000, 'the stop did not wait for the SIGKILL 15 s later');
    assert.ok(!alive(fetchPid), 'the git fetch is dead');
    assert.match(log('mid-fetch'), /SIGTERM: SIGTERM to the job's process group[\s\S]*stopped during the slot reset: git fetch -q origin b{40}/);
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('the fan: on when a gpu/cpu job starts beside another or --heavy, off when both groups are empty, never twice in a row', () => {
  for (const [args, want] of [
    [{ event: 'start', running: 1, heavy: false }, 'none'], [{ event: 'start', running: 2, heavy: false }, 'on'], [{ event: 'start', running: 1, heavy: true }, 'on'],
    [{ event: 'start', running: 3, heavy: true, last: 'on' }, 'none'], [{ event: 'start', running: 2, last: 'off' }, 'on'],
    [{ event: 'end', running: 0, last: 'on' }, 'off'], [{ event: 'end', running: 0 }, 'off'], [{ event: 'end', running: 0, last: 'off' }, 'none'], [{ event: 'end', running: 1, last: 'on' }, 'none'],
  ]) assert.equal(fanNext(args), want, JSON.stringify(args));
});

test('the fan hook: missing does nothing; a call is one board line; the same state is not called again; a failing hook logs fan_error', () => {
  const repo = tmp(), hook = join(repo, 'fan'), calls = join(repo, 'calls'), file = join(repo, 'films/_jobs/board.jsonl');
  const st = n => () => JSON.stringify({ tasks: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { id: i, group: 'gpu', status: 'Running' }])), groups: {} });
  try {
    mkdirSync(join(repo, 'films/_jobs'), { recursive: true });
    assert.equal(fan(repo, 'start', { heavy: true, hook, run: st(1) }), 'none', 'no hook file: nothing');
    assert.ok(!existsSync(file));
    writeFileSync(hook, `#!/bin/sh\necho "$1" >> ${calls}\n`); chmodSync(hook, 0o755);
    assert.equal(fan(repo, 'start', { job: 'a', reason: 'r', hook, run: st(2) }), 'on');
    assert.equal(fan(repo, 'start', { job: 'b', hook, run: st(3) }), 'none');
    assert.equal(fan(repo, 'end', { job: 'b', reason: 'r', hook, run: st(0) }), 'off');
    assert.equal(readFileSync(calls, 'utf8'), 'on\noff\n');
    const lines = readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.deepEqual(lines.map(l => [Object.keys(l).join(), l.event, l.job]), [['ts,who,event,job,reason', 'fan_on', 'a'], ['ts,who,event,job,reason', 'fan_off', 'b']]);
    writeFileSync(hook, '#!/bin/sh\nexit 1\n');
    assert.equal(fan(repo, 'start', { job: 'c', heavy: true, hook, run: st(1) }), 'error');
    assert.match(readFileSync(file, 'utf8').trim().split('\n').pop(), /"event":"fan_error".*exit 1/);
    writeFileSync(hook, `#!/bin/sh\necho "$1" >> ${calls}\n`);
    assert.equal(fan(repo, 'end', { job: 'c', hook, run: st(0) }), 'off', 'after a fan_error the state is unknown: off is sent again');
    writeFileSync(hook, `#!/bin/sh\necho "$1" >> ${calls}\n`);
    assert.equal(fan(repo, 'start', { job: 'd', heavy: true, hook, run: st(1) }), 'on');
    const queued = paused => () => JSON.stringify({ tasks: { 0: { id: 0, group: 'cpu', status: 'Queued' } }, groups: { cpu: { status: paused ? 'Paused' : 'Running' } } });
    assert.equal(fan(repo, 'end', { job: 'd', hook, run: queued(false) }), 'none', 'a waiting cpu job keeps the fan on');
    assert.equal(fan(repo, 'end', { job: 'd', hook, run: queued(true) }), 'off', 'a job waiting in a paused group does not');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
