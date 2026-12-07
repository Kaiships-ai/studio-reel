import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { proSteps, stepSeconds, workersOf, makeStatus, STEP_ORDER } from '../../styles/stick-man/tools/run/studiomake.mjs';

test('proSteps reads the STEP lines of run.log, shifted by the clock skew, and ignores other lines', () => {
  const log = ['[projob 2026-12-07T10:00:00Z] job', 'STEP picked 1000', 'frame 60', 'STEP checkout 4500', 'STEP bogus 9', 'STEP render 9000'].join('\n');
  assert.deepEqual(proSteps(log, -200), { picked: 800, checkout: 4300, render: 8800 });
  assert.deepEqual(proSteps(''), {});
});

test('stepSeconds gives each step its own seconds in the fixed order, skipping steps not reached', () => {
  const steps = { pack: 1500, send: 3500, queued: 4000, build: 100000, fetch: 130000 };
  assert.deepEqual(stepSeconds(1000, steps), { pack: 0.5, send: 2, queued: 0.5, build: 96, fetch: 30 });
  assert.deepEqual(stepSeconds(1000, {}), {});
  assert.deepEqual(STEP_ORDER.slice(0, 3), ['pack', 'send', 'queued']);
});

test('workersOf takes STUDIO_WORKERS from 1 to 6, else 3', () => {
  assert.equal(workersOf({}), 3);
  assert.equal(workersOf({ STUDIO_WORKERS: '1' }), 1);
  assert.equal(workersOf({ STUDIO_WORKERS: '6' }), 6);
  for (const bad of ['0', '7', 'x', '2.5']) assert.equal(workersOf({ STUDIO_WORKERS: bad }), 3, bad);
});

test('makeStatus carries steps_s and the Pro stats of a finished make', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'make-'));
  const dir = path.join(root, 'films', '_make', 'make-1'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ id: 'make-1', state: 'done', pct: 100, started: 0, ended: 60000, size: '720p', range: [0, 9],
    steps: { pack: 2000, queued: 5000, render: 50000, fetch: 59000 }, proStats: 'workers 3' }));
  const s = makeStatus({ root, id: 'make-1' });
  assert.deepEqual(s.steps_s, { pack: 2, queued: 3, render: 45, fetch: 9 });
  assert.equal(s.proStats, 'workers 3');
  fs.rmSync(root, { recursive: true, force: true });
});
