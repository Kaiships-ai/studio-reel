import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { cameraLabel, wordsLabel, peopleLabel, worldLabel } from '../../styles/stick-man/tools/run/studiolabel.mjs';
import { writeText, history, restore } from '../../styles/stick-man/tools/run/studiolive.mjs';
import { human } from '../../styles/stick-man/studio/names.js';

const F = { acts: [{ frames: [0, 90], camera: { direct: [] } }, { frames: [90, 300], people: { cast: { x1w1: { spec: 'PANTRY_X1W1' } } }, camera: { direct: [{ why: 'shot 34', at: { f: 120 }, cam: {} }] } }] };

test('every kind of edit reads as tab, what changed and when, never the same line', () => {
  const rows = [
    cameraLabel(F, 1, 'shot 34', { size: 'close', move: 'push_in' }),
    wordsLabel(F, { size: 'L' }, {}),
    peopleLabel(F, [{ act: 1, path: ['people', 'cast', 'x1w1', 'costume'], value: ['sweater:sand'] }]),
    peopleLabel(F, [{ act: 1, path: ['things', 'cloth_you'], value: null }]),
    worldLabel(F, { act: 1, kind: 'light', preset: 'sunset' }),
    worldLabel(F, { act: 1, kind: 'place', place: { id: 'arena' } }),
    worldLabel(F, { act: 1, kind: 'fxAdd', fx: 'dust', f: 150 }),
  ];
  assert.deepEqual(rows.map(r => r.split(' · ')[0]), ['Camera', 'Words', 'People', 'Things', 'Light', 'Place', 'Effects']);
  assert.equal(new Set(rows).size, rows.length);
  assert.match(rows[0], /size close, move push in · 0:04$/);
  assert.match(rows[2], /Extra 1\.1 outfit is now Sweater sand · act 2 · 0:03$/);
  for (const r of rows) assert.doesNotMatch(r, /PANTRY|[a-z]_[a-z]/);
});

test('human names read as words, not codes', () => {
  assert.equal(human('PANTRY_X1W1'), 'Extra 1.1');
  assert.equal(human('cloth_you'), 'Cloth you');
  assert.equal(human('Gest_PointSeated'), 'Point seated');
  assert.equal(human('ENGINEER'), 'Engineer');
  assert.equal(human('bulls/tablecloth'), 'Tablecloth');
});

test('Go back here restores the film exactly as it was right after that edit, byte for byte', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'studiohist-')), D = path.join(root, 'films/x');
  try {
    mkdirSync(D, { recursive: true });
    const v = [1, 2, 3].map(n => `{"a":${n},\n  "z": [ 1,2 ],"b":   {"n":${n}}}\n`);
    writeFileSync(path.join(D, 'film.json'), v[0]);
    const ids = [];
    for (const [i, what] of ['first', 'second'].entries()) { writeText(root, 'films/x', v[i + 1], what); ids.push(history(root, 'films/x')[0].id); }
    restore(root, 'films/x', history(root, 'films/x')[1].id);
    assert.equal(readFileSync(path.join(D, 'film.json'), 'utf8'), v[1]);
    const h = history(root, 'films/x');
    assert.match(h[0].what, /^Back to: first/);
    restore(root, 'films/x', h[1].id);
    assert.equal(readFileSync(path.join(D, 'film.json'), 'utf8'), v[2]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
