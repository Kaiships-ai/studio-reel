import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { STAGES, onelineOf, progress, reader, serve, snapshot } from '../../tools/run/projob-web.mjs';

const NOW = Date.parse('2026-12-03T10:00:00Z');
const task = (id, label, group, status) => ({ id, label, group, path: '/repo', status });
const ST = {
  groups: { gpu: { status: 'Running', parallel_tasks: 2 }, cpu: { status: 'Running', parallel_tasks: 3 }, light: { status: 'Paused', parallel_tasks: 2 }, exclusive: { status: 'Running', parallel_tasks: 1 }, default: { status: 'Running', parallel_tasks: 1 } },
  tasks: {
    1: task(1, 'r-gpu', 'gpu', { Running: { enqueued_at: '2026-12-03T09:00:00Z', start: '2026-12-03T09:50:00Z' } }),
    2: task(2, 'r-late', 'cpu', { Running: { enqueued_at: '2026-12-03T08:00:00Z', start: '2026-12-03T08:00:00Z' } }),
    3: task(3, 'q-1', 'gpu', { Queued: { enqueued_at: '2026-12-03T09:59:00Z' } }),
    4: task(4, 'd-ok', 'light', { Done: { enqueued_at: '2026-12-03T09:00:00Z', start: '2026-12-03T09:00:00Z', end: '2026-12-03T09:01:30Z', result: 'Success' } }),
    5: task(5, 'd-bad', 'gpu', { Done: { enqueued_at: '2026-12-03T09:00:00Z', start: '2026-12-03T09:00:00Z', end: '2026-12-03T09:05:00Z', result: { Failed: 2 } } }),
    6: task(6, 'not-ours', 'default', { Running: { enqueued_at: '2026-12-03T09:00:00Z', start: '2026-12-03T09:00:00Z' } }),
    7: task(7, 'locked', 'cpu', 'Locked'),
  },
};
const tmp = () => mkdtempSync(join(tmpdir(), 'projob-web-unit-'));
function jobAt(repo, id, film, extra = {}, log = '') {
  const dir = join(repo, 'films', film, 'jobs', id);
  mkdirSync(dir, { recursive: true }); mkdirSync(join(repo, 'films/_jobs'), { recursive: true });
  symlinkSync(join('..', film, 'jobs', id), join(repo, 'films/_jobs', id));
  writeFileSync(join(dir, 'job.json'), JSON.stringify({ id, kind: 'gpu', film, timeout: 30, by: 'c3-lead', cmd: ['node', 'secret.mjs', '--key', 'k'], out: join(dir, 'out'), ...extra }));
  if (log) writeFileSync(join(dir, 'run.log'), log);
}

test('a row per job: groups, state, elapsed against its timeout, over time, the end of a finished one', () => {
  const info = { 'r-gpu': { job: { by: 'c3-lead', timeout: 30 }, slot: 'gpu-1', last: 'frame 120/400' }, 'r-late': { job: { timeout: 60 }, slot: 'cpu-0' } };
  const s = snapshot(ST, t => info[t.label] || {}, NOW);
  assert.deepEqual(s.groups.map(g => [g.name, g.busy, g.parallel, g.paused]), [['gpu', 1, 2, false], ['cpu', 1, 3, false], ['light', 0, 2, true], ['exclusive', 0, 1, false]], 'only projob groups, busy slots each');
  assert.deepEqual(s.running.map(r => [r.id, r.slot, r.by, r.state, r.elapsed, r.timeout, r.last]), [['r-gpu', 'gpu-1', 'c3-lead', 'running', 600, 1800, 'frame 120/400'], ['r-late', 'cpu-0', null, 'over time', 7200, 3600, '']]);
  assert.deepEqual(s.queued.map(r => [r.id, r.state, r.place, r.elapsed]), [['q-1', 'queued', 1, 60]]);
  assert.deepEqual(s.other.map(r => [r.id, r.state]), [['locked', 'locked']]);
  assert.deepEqual(s.finished.map(r => [r.id, r.state, r.result, r.elapsed]), [['d-bad', 'FAILED', 'exit 2', 300], ['d-ok', 'DONE', 'exit 0', 90]], 'newest end first');
  const empty = snapshot({ groups: ST.groups, tasks: {} }, () => ({}), NOW);
  assert.deepEqual([empty.running, empty.queued, empty.finished], [[], [], []]);
});

test('progress: the stage running now out of the stages oneline will run', () => {
  assert.equal(progress(null), null);
  assert.deepEqual(progress({ stages: { film: 0, script: 3 } }), { stage: 'voice', done: 2, total: 11, failed: false }, 'no stations: 11 stages');
  assert.deepEqual(progress({ stages: { film: 0, script: 3, voice: 1, storyreel: 9, stations: 500 } }), { stage: 'build', done: 5, total: 12, failed: false });
  assert.deepEqual(progress({ stages: { film: 0, script: 3, voice: 1 }, failed: { stage: 'voice' } }), { stage: 'voice', done: 3, total: 11, failed: true });
  const all = Object.fromEntries(STAGES.filter(s => !['rows', 'render', 'stations'].includes(s)).map(s => [s, 1]));
  assert.deepEqual(progress({ stages: { ...all, 'rows+render': 40 }, outputs: {} }), { stage: null, done: 11, total: 11, failed: false }, 'rows+render counts as both');
  assert.deepEqual(progress({ stages: { film: 0, script: 3 }, stopped: 'script (asked)' }), { stage: null, done: 11, total: 11, failed: false });
});

test('the stage list is oneline.mjs\'s own, in its order', () => {
  const src = readFileSync(join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8');
  const at = STAGES.map(s => src.search(new RegExp(`(stage|takeVoice|storyReel)\\('${s}'|stages\\.${s}\\b`)));
  assert.ok(at.every(i => i >= 0), `every stage is in oneline.mjs: ${STAGES.filter((_, i) => at[i] < 0)}`);
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'and in the order it runs them');
});

test('the oneline.json of a run: the film its run.log names, never one from an earlier run', () => {
  const repo = tmp();
  try {
    jobAt(repo, 'gd3-bulls-0103', 'gd3', {}, '[oneline] film ...\n[oneline] story reel FAIL: films/gd3-bulls-b/review/animatic_v001.mp4\n');
    mkdirSync(join(repo, 'films/gd3-bulls-b')); mkdirSync(join(repo, 'films/gd3'), { recursive: true });
    writeFileSync(join(repo, 'films/gd3-bulls-b/oneline.json'), JSON.stringify({ started: '2026-12-03T09:50:10Z', stages: { film: 0 } }));
    writeFileSync(join(repo, 'films/gd3/oneline.json'), JSON.stringify({ started: '2026-12-03T09:50:10Z', stages: {} }));
    const job = { id: 'gd3-bulls-0103', film: 'gd3' };
    assert.deepEqual(onelineOf(repo, job, '2026-12-03T09:50:00Z').stages, { film: 0 }, 'the film run.log names first');
    assert.equal(onelineOf(repo, job, '2026-12-03T11:00:00Z'), null, 'one started before the task is an earlier run');
    writeFileSync(join(repo, 'films/gd3-bulls-b/oneline.json'), '{"half');
    assert.deepEqual(onelineOf(repo, job, '2026-12-03T09:50:00Z').stages, {}, 'a half-written one is skipped, the job\'s own film is next');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('the server sends rows over SSE and never a job\'s command, out folder or log beyond its last line', async () => {
  const repo = tmp();
  jobAt(repo, 'r-gpu', 'hm', {}, 'line one\nline two\n');
  const s = serve({ hosts: ['127.0.0.1'], port: 0, repo, pueue: async () => ST, every: 50 });
  try {
    const [url] = await s.listening;
    const body = await new Promise((ok, no) => get(url + 'events', res => {
      assert.equal(res.headers['content-type'], 'text/event-stream');
      let buf = ''; res.on('data', d => { buf += d; if (/^data: .*\n\n/m.test(buf)) { res.destroy(); ok(buf); } });
    }).on('error', no));
    const data = JSON.parse(body.match(/^data: (.*)$/m)[1]), r = data.running.find(x => x.id === 'r-gpu');
    assert.deepEqual([r.by, r.last, r.timeout], ['c3-lead', 'line two', 1800]);
    assert.doesNotMatch(body, /secret\.mjs|"cmd"|"out"|line one/);
    const page = await new Promise(ok => get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => ok([res.statusCode, b])); }));
    assert.equal(page[0], 200); assert.match(page[1], /không có job/); assert.match(page[1], /mất kết nối/);
    const miss = await new Promise(ok => get(url + 'films/hm/jobs/r-gpu/job.json', res => { res.resume(); ok(res.statusCode); }));
    assert.equal(miss, 404, 'no path reaches a file');
  } finally { s.close(); rmSync(repo, { recursive: true, force: true }); }
});

test('a finished job\'s folder is read once', () => {
  const repo = tmp();
  try {
    jobAt(repo, 'd-ok', 'hm', {}, 'end\n');
    const read = reader(repo), t = ST.tasks[4];
    assert.equal(read(t).last, 'end');
    writeFileSync(join(repo, 'films/hm/jobs/d-ok/run.log'), 'changed\n');
    assert.equal(read(t).last, 'end');
    assert.deepEqual(read({ ...t, label: undefined }), {}, 'a task with no label has no folder');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});

test('one pueue call in flight however many requests come at once, and no tick starts over a running one', async () => {
  let inFlight = 0, most = 0, calls = 0;
  const pueue = async () => { calls++; most = Math.max(most, ++inFlight); await new Promise(r => setTimeout(r, 300)); inFlight--; return ST; };
  const s = serve({ hosts: ['127.0.0.1'], port: 0, repo: tmpdir(), pueue, every: 20 });
  try {
    const [url] = await s.listening;
    const one = () => new Promise((ok, no) => get(url + 'state', res => { let b = ''; res.on('data', d => b += d); res.on('end', () => ok(JSON.parse(b))); }).on('error', no));
    const answers = await Promise.all(Array.from({ length: 50 }, one));
    assert.ok(answers.every(a => a.running?.length === 3 || a.running?.length === 2), 'every request gets the rows');
    assert.equal(most, 1, `${most} pueue calls at once`);
    const stream = get(url + 'events', res => res.resume());
    await new Promise(r => setTimeout(r, 1000));
    stream.destroy();
    assert.equal(most, 1, `the 20 ms ticks overlapped a 300 ms pueue call: ${most} at once`);
    assert.ok(calls <= 6, `${calls} calls: ticks waited on the one in flight`);
  } finally { s.close(); }
});

test('a job.json with odd fields breaks only its own row', () => {
  const repo = tmp();
  try {
    jobAt(repo, 'r-gpu', 'hm', { id: undefined, film: 7, by: 42, timeout: '30' }, 'ok\n');
    const s = snapshot(ST, reader(repo), NOW), r = s.running.find(x => x.id === 'r-gpu');
    assert.deepEqual([r.by, r.timeout, r.state], ['42', 1800, 'running']);
    assert.equal(s.finished.length, 2, 'the other rows still come');
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
