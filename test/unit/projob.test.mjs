import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, truncateSync, appendFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { add, board, claim, cleanEnv, done, exclusivePlan, linkSlot, outcome, parse, pueueRun, resetSlot, settle, SLOTS, slotOf, tail, tookOf, withOut } from '../../tools/run/projob.mjs';

const SHA = 'a'.repeat(40);
const ok = ['--id', 'c3-hairswap-1405', '--kind', 'gpu', '--sha', SHA, '--film', 'hm-ep01', '--', 'node', 'x.mjs', '--out', '{out}'];
const fixture = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/projob-status.json'), 'utf8'));
const tmp = () => mkdtempSync(join(tmpdir(), 'projob-unit-'));

test('a job is the convention of pro-queue.md, its command kept as argv', () => {
  const job = parse(ok);
  assert.deepEqual({ ...job, by: 'x' }, { id: 'c3-hairswap-1405', kind: 'gpu', sha: SHA, film: 'hm-ep01', timeout: 30, by: 'x', cmd: ['node', 'x.mjs', '--out', '{out}'] });
  assert.equal(parse(ok.map(a => a === 'gpu' ? 'cpu' : a)).timeout, 60, 'each kind has its default timeout');
  assert.equal(parse(['--timeout', '0.5', ...ok]).timeout, 0.5);
});

test('a bad flag or value is refused, naming what is wrong', () => {
  const swap = (k, v) => ok.map((a, i) => ok[i - 1] === k ? v : a);
  for (const [args, why] of [
    [swap('--id', 'C3-Hair'), /--id/], [swap('--id', 'x'.repeat(41)), /--id/], [swap('--kind', 'gpux'), /--kind: one of gpu, cpu, light, exclusive/],
    [swap('--kind', 'constructor'), /--kind/], [swap('--sha', 'abc1234'), /--sha/], [swap('--film', '_jobs'), /--film/], [swap('--film', '../x'), /--film/],
    [['--timeout', '601', ...ok], /--timeout/], [['--timeout', 'soon', ...ok], /--timeout/], [ok.slice(0, ok.indexOf('--') + 1), /after --/],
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

test('a failed pueue add leaves no group paused and gives the id back; an exclusive job is queued before the pauses', () => {
  const repo = tmp();
  try {
    const job = parse(ok.map(a => a === 'gpu' ? 'exclusive' : a)), calls = [];
    const refuse = (...a) => { calls.push(a.slice(0, 2).join(' ')); if (a[0] === 'add') throw new Error('pueue add: daemon down'); };
    assert.throws(() => add(repo, job, refuse), /daemon down/);
    assert.deepEqual(calls, ['add -g'], 'nothing was paused');
    assert.ok(!existsSync(join(repo, 'films/_jobs', job.id)) && !existsSync(join(repo, 'films/hm-ep01/jobs', job.id)), 'the claim is undone');
    const order = [];
    add(repo, job, (...a) => order.push(a.slice(0, 3).join(' ')));
    assert.deepEqual(order, ['add -g exclusive', 'pause -w -g', 'pause -w -g', 'pause -w -g', 'add -g ctl'], 'the same id goes in once pueue answers');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('seven slots: gpu 2, cpu 3, light 2, and an exclusive job borrows gpu-1', () => {
  assert.deepEqual(SLOTS, ['gpu-0', 'gpu-1', 'cpu-0', 'cpu-1', 'cpu-2', 'light-0', 'light-1']);
  assert.equal(slotOf('exclusive', '0'), 'gpu-1');
  assert.equal(slotOf('cpu', '2'), 'cpu-2');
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
const st = (tasks, paused = []) => ({ tasks: Object.fromEntries(tasks.map(t => [t.id, t])), groups: Object.fromEntries(['gpu', 'cpu', 'light', 'exclusive', 'ctl'].map(g => [g, { status: paused.includes(g) ? 'Paused' : 'Running', parallel_tasks: 1 }])) });

test('an exclusive job starts only alone, and only on a read taken after the other groups are paused', () => {
  assert.deepEqual(exclusivePlan(st([task(1, 'gpu', 'Running')], ['exclusive'])), [], 'at rest nothing changes');
  assert.deepEqual(exclusivePlan(st([])), [['pause', '-w', '-g', 'exclusive']], 'the exclusive group is kept paused');
  assert.deepEqual(exclusivePlan(fixture), [['pause', '-w', '-g', 'gpu'], ['pause', '-w', '-g', 'cpu'], ['pause', '-w', '-g', 'light']], 'the real daemon state just after an exclusive add');
  const paused = ['gpu', 'cpu', 'light', 'exclusive'];
  assert.deepEqual(exclusivePlan(st([task(4, 'gpu', 'Running'), task(7, 'exclusive', 'Queued')], paused)), [], 'it waits while a gpu job still runs');
  assert.deepEqual(exclusivePlan(st([task(4, 'gpu', 'Paused'), task(7, 'exclusive', 'Queued')], paused)), [], 'a paused task still holds its slot');
  assert.deepEqual(exclusivePlan(st([task(8, 'exclusive', 'Queued'), task(7, 'exclusive', 'Queued'), task(9, 'gpu', 'Queued')], paused)), [['start', '7']], 'the oldest one, alone');
  assert.deepEqual(exclusivePlan(st([task(7, 'exclusive', 'Queued')], ['exclusive', 'cpu', 'light'])), [['pause', '-w', '-g', 'gpu']], 'never a start in the same plan as a pause');
  assert.deepEqual(exclusivePlan(st([task(7, 'exclusive', 'Running'), task(8, 'exclusive', 'Queued')], paused)), [], 'one exclusive job at a time');
  assert.deepEqual(exclusivePlan(st([task(9, 'gpu', 'Queued')], paused)), [['start', '-g', 'gpu'], ['start', '-g', 'cpu'], ['start', '-g', 'light']], 'the others go on once no exclusive job is left');
});

test('a finished task leaves DONE or FAILED with its exit or how it ended', () => {
  const done = r => ({ status: { Done: { result: r } } });
  assert.deepEqual(outcome(done('Success')), { file: 'DONE', text: 'exit 0' });
  assert.deepEqual(outcome(done({ Failed: 3 })), { file: 'FAILED', text: 'exit 3' });
  assert.deepEqual(outcome(done('Killed')), { file: 'FAILED', text: 'Killed' });
  assert.deepEqual(outcome(done({ FailedToSpawn: 'no such file' })), { file: 'FAILED', text: 'FailedToSpawn no such file' });
});

test('the board is the daemon\'s state: running, queue with what each waits for, finished, ctl left out', () => {
  const now = Date.parse('2026-11-29T02:30:38.555465+07:00');
  const lines = board(fixture, { 'c4-hairswap-1405': { slot: 'gpu-0', last: 'hair 4/11', logAge: '3s' } }, now).split('\n');
  assert.equal(lines[0], 'groups  gpu 2/2 · cpu 0/3 · light 0/2 · exclusive 0/1 paused');
  assert.ok(lines.includes('  c4-hairswap-1405  gpu  gpu-0  5m0s  log 3s ago  hair 4/11'), lines.join('\n'));
  assert.ok(lines.includes('  1. c5-render-1407  gpu  waits for a free gpu slot'));
  assert.ok(lines.includes('  1. c5-baseline-1410  exclusive  waits for the others to finish (2 running)'));
  assert.ok(lines.includes('  c3-fits-0900  cpu  FAILED exit 3  5m0s ago'));
  assert.ok(lines.includes('  c3-killed-0902  gpu  FAILED Killed  5m0s ago'));
  assert.ok(!lines.some(l => /#3\b/.test(l)), 'the ctl task is not a job');
  assert.ok(!lines.some(l => l.startsWith('CONFLICT')));
  const clash = structuredClone(fixture); clash.tasks[7].status = { Running: { start: '2026-11-29T02:25:39+07:00' } };
  assert.ok(board(clash, {}, now).includes('CONFLICT: an exclusive job runs beside other jobs'), 'an overlap is shown, never hidden');
});

test('a slot reset leaves the sha and the three links, nothing from the last job', () => {
  const box = tmp(), repo = join(box, 'repo'), slot = join(box, 'gpu-0'), env = cleanEnv();
  const git = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  try {
    mkdirSync(repo);
    git(repo, 'init', '-q'); writeFileSync(join(repo, '.gitignore'), '*.log\n'); writeFileSync(join(repo, 'a.txt'), 'one'); git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'one');
    const first = git(repo, 'rev-parse', 'HEAD');
    writeFileSync(join(repo, 'a.txt'), 'two'); git(repo, 'commit', '-qam', 'two');
    const second = git(repo, 'rev-parse', 'HEAD');
    git(repo, 'worktree', 'add', '-q', '--detach', slot, first);
    for (const k of ['films', 'node_modules', '.pixi']) { mkdirSync(join(box, `real-${k}`)); symlinkSync(join(box, `real-${k}`), join(slot, k)); }
    writeFileSync(join(slot, 'a.txt'), 'edited'); writeFileSync(join(slot, 'junk.txt'), 'x'); writeFileSync(join(slot, 'render.log'), 'ignored');
    mkdirSync(join(slot, 'out/deep'), { recursive: true }); writeFileSync(join(git(slot, 'rev-parse', '--absolute-git-dir'), 'index.lock'), '');
    resetSlot(slot, second);
    assert.equal(git(slot, 'rev-parse', 'HEAD'), second);
    assert.equal(readFileSync(join(slot, 'a.txt'), 'utf8'), 'two');
    assert.deepEqual(['junk.txt', 'render.log', 'out'].filter(f => existsSync(join(slot, f))), [], 'untracked and ignored files are gone');
    assert.ok(['films', 'node_modules', '.pixi'].every(k => lstatSync(join(slot, k)).isSymbolicLink()), 'the links stay');
    assert.equal(git(slot, 'status', '--porcelain', '--ignored'), '?? .pixi\n?? films\n?? node_modules', 'nothing else is in the slot');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a git call that hangs fails the reset with a timeout, and git never prompts', () => {
  const box = tmp(), bin = join(box, 'bin'), seen = join(box, 'prompt');
  try {
    mkdirSync(bin); mkdirSync(join(box, 'slot'));
    writeFileSync(join(bin, 'git'), `#!/bin/sh\necho "$GIT_TERMINAL_PROMPT" > '${seen}'\nexec sleep 5\n`); chmodSync(join(bin, 'git'), 0o755);
    const t0 = Date.now();
    assert.throws(() => resetSlot(join(box, 'slot'), SHA, { ...cleanEnv(), PATH: `${bin}${delimiter}${process.env.PATH}` }, { git: 1500, fetch: 1500 }), /git rev-parse --absolute-git-dir: timed out after 1.5 s/);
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

const ended = (id, group, label) => JSON.stringify({ tasks: { [id]: { id, group, label, status: { Done: { result: 'Success', start: '2026-11-29T10:00:00Z', end: '2026-11-29T10:00:05Z' } } } } });
const fake = (status, calls) => (...a) => { calls.push(a.slice(0, 3).join(' ')); return a[0] === 'status' ? status : ''; };

test('done always queues a settle: a broken job.json or notify.json never leaves the exclusive pauses for good', () => {
  const repo = tmp();
  try {
    const job = parse(ok), dir = claim(repo, job);
    writeFileSync(join(repo, 'films/_jobs/notify.json'), '{not json');
    const calls = [];
    done(repo, '4', fake(ended(4, 'gpu', job.id), calls));
    assert.equal(readFileSync(join(dir, 'DONE'), 'utf8'), 'exit 0 · 5s\n', 'a bad notify.json is ignored');
    assert.deepEqual(calls, ['status --json', 'add -g ctl']);
    writeFileSync(join(dir, 'job.json'), '{');
    const after = [];
    assert.throws(() => done(repo, '4', fake(ended(4, 'gpu', job.id), after)), /JSON/);
    assert.deepEqual(after, ['status --json', 'add -g ctl'], 'done threw, the settle still went in');
    const ctl = [];
    done(repo, '5', fake(ended(5, 'ctl'), ctl));
    assert.deepEqual(ctl, ['status --json'], 'a ctl task queues no settle, or settles would chain for ever');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('a settle that fails queues the next one after a short wait', () => {
  const calls = [], waits = [];
  const run = (...a) => { calls.push(a.slice(0, 3).join(' ')); if (a[0] === 'status') return JSON.stringify(st([])); if (a[0] === 'pause') throw new Error('pueue pause: daemon busy'); return ''; };
  assert.throws(() => settle(run, ms => waits.push(ms)), /daemon busy/);
  assert.deepEqual(calls, ['clean -g ctl', 'status --json', 'pause -w -g', 'add -g ctl']);
  assert.deepEqual(waits, [2000]);
});

test('a pueue call that hangs fails after its timeout, naming the call', () => {
  const box = tmp(), path = process.env.PATH;
  try {
    writeFileSync(join(box, 'pueue'), '#!/bin/sh\nexec sleep 5\n'); chmodSync(join(box, 'pueue'), 0o755);
    process.env.PATH = `${box}${delimiter}${path}`;
    const t0 = Date.now();
    assert.throws(() => pueueRun(['status', '--json'], 1000), /pueue status --json: timed out after 1 s/);
    assert.ok(Date.now() - t0 < 4000, 'it did not wait for pueue');
  } finally { process.env.PATH = path; rmSync(box, { recursive: true, force: true }); }
});
