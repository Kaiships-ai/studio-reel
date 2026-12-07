import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { yawTo, bullAt, hideOps, hidden } from '../../styles/stick-man/studio/people.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5800 + (process.pid % 500), name = `_peopletest-${process.pid}`, film = `films/${name}`;
let srv;
const post = (url, o) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method: 'POST', path: url, headers: { 'content-type': 'application/json' } }, res => { let s = ''; res.on('data', d => s += d); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(s) })); });
  r.on('error', no); r.end(JSON.stringify(o));
});

before(async () => {
  mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(path.join(ROOT, film, 'film.json'), JSON.stringify({ acts: [{ frames: [0, 99], people: { cast: { you: { spec: 'X', at: [0, 0], yaw: 0 } } }, beats: [{ line: 'L01', on: 'a', who: 'you', expr: 'calm' }] }] }));
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, film), { recursive: true, force: true }); });

test('the beats of an act are written whole, the cast key facing and the new position are kept', async () => {
  const hide = [{ line: 'L01', on: 'a', who: 'you', expr: 'calm' }, { do: 'set', who: 'you', key: 'show', f: 10, to: 0, dur: 0, studio: 'hide-moment' }, { do: 'set', who: 'you', key: 'show', f: 40, to: 1, dur: 0, studio: 'hide-moment' }];
  const r = await post('/api/people', { film, ops: [{ act: 0, path: ['people', 'cast', 'you'], value: { spec: 'X', at: [1.5, -2], yaw: 90, facing: 'bull' } }, { act: 0, path: ['beats'], value: hide }] });
  assert.equal(r.status, 200);
  const A = JSON.parse(readFileSync(path.join(ROOT, film, 'film.json'), 'utf8')).acts[0];
  assert.deepEqual(A.people.cast.you.at, [1.5, -2]);
  assert.equal(A.people.cast.you.facing, 'bull');
  assert.deepEqual(A.beats, hide);
});

test('beats must be a whole list, other act keys stay closed', async () => {
  assert.equal((await post('/api/people', { film, ops: [{ act: 0, path: ['beats'], value: null }] })).status, 400);
  assert.equal((await post('/api/people', { film, ops: [{ act: 0, path: ['frames'], value: [0, 1] }] })).status, 400);
});

test('turning toward a point: yaw 0 faces -Y, positive turns toward +X', () => {
  assert.equal(yawTo([0, 0], [0, -5]), 0);
  assert.equal(yawTo([0, 0], [5, 0]), 90);
  assert.equal(yawTo([0, 0], [0, 5]), 180);
});

test('the bull is the last keyed point at or before the frame, the gate when the act has none', () => {
  const A = { people: { make: { b: { kind: 'herobull', keys: [{ f: 10, p: [1, 2] }, { f: 50, p: [3, 4] }] } } } };
  assert.deepEqual(bullAt(A, 5), [1, 2]);
  assert.deepEqual(bullAt(A, 60), [3, 4]);
  assert.deepEqual(bullAt({ people: {} }, 60), [4, 4.94]);
});

const hideCtx = () => ({ FJ: { acts: [
  { frames: [0, 99], people: { cast: { you: {} } }, beats: [{ who: 'you', expr: 'calm' }] },
  { frames: [100, 199], people: { cast: { you: {} } }, beats: [] },
  { frames: [200, 299], people: { cast: { other: {} } }, beats: [] }] }, moment: () => ({ f0: 40, f1: 70 }) });

test('hide in this moment: hidden from its first frame, shown again at the next moment, only where the person plays', () => {
  const ctx = hideCtx(), ops = hideOps(ctx, 'you', 'moment');
  assert.deepEqual(ops.map(o => o.a), [0]);
  assert.deepEqual(ops[0].beats.slice(1).map(b => [b.f, b.to]), [[40, 0], [70, 1]]);
  assert.equal(ops[0].beats[0].expr, 'calm');
});

test('hide the whole film: one hiding beat at the first frame of every act the person is in; asking again removes them', () => {
  const ctx = hideCtx(), ops = hideOps(ctx, 'you', 'film');
  assert.deepEqual(ops.map(o => [o.a, o.beats.at(-1).f, o.beats.at(-1).to]), [[0, 0, 0], [1, 100, 0]]);
  ops.forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
  assert.equal(hidden(ctx, 'you'), 'film');
  assert.deepEqual(hideOps(ctx, 'you', null).map(o => o.beats.length), [1, 0]);
});

test('hide then un-hide, moment or whole film, leaves every act beat list exactly as it was', () => {
  for (const scope of ['moment', 'film']) {
    const ctx = hideCtx(), before = structuredClone(ctx.FJ.acts.map(a => a.beats));
    hideOps(ctx, 'you', scope).forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
    assert.equal(hidden(ctx, 'you'), scope);
    hideOps(ctx, 'you', null).forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
    assert.deepEqual(ctx.FJ.acts.map(a => a.beats), before, scope);
  }
});

test('un-hiding one moment keeps the hiding of the next moment', () => {
  const ctx = hideCtx(), next = { f0: 70, f1: 99 };
  hideOps(ctx, 'you', 'moment').forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
  ctx.moment = () => next;
  hideOps(ctx, 'you', 'moment').forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
  ctx.moment = () => ({ f0: 40, f1: 70 });
  hideOps(ctx, 'you', null).forEach(o => { ctx.FJ.acts[o.a].beats = o.beats; });
  assert.deepEqual(ctx.FJ.acts[0].beats.map(b => [b.f, b.to]).filter(([f]) => f !== undefined), [[70, 0], [99, 1]]);
});
