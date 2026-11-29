// The Quầy's stage (styles/stick-man/quay/stage.js) draws only what changed: a figure posed as last time is not posed again,
// and its face is drawn unmeasured (no gate reads it there), the same drawing a measured face gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { mergeLook } = await S_('engine/figure/look.js');
const { POSE, poser } = await S_('quay/stage.js'), { shelves } = await S_('quay/closet.js');
const outfit = id => shelves(CATALOG)[2].groups[0].tiles.find(t => t.id === `outfit:${id}`).patch;
const BARE = { name: 'p', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } };
const counted = S => { const p2 = S.pose2; S.poses = 0; S.pose2 = Q => { S.poses++; return p2(Q); }; return S; };

test('a still figure is posed once; a body number, a hair swap, a new pose or a new figure poses it again', () => {
  const f = createFigure(mergeLook(BARE, outfit('doctor')), CATALOG), pose = poser(), S = counted(f.S);
  pose(S, POSE); pose(S, POSE); pose(S, POSE);
  assert.equal(S.poses, 1, 'the same pose three times');
  f.apply({ body: { skin: [0.5, 0.4, 0.3] } }); const kept = hashFigure(S, f.root).hash; pose(S, POSE);
  assert.equal(S.poses, 1, 'a colour: not posed again');
  S.pose2(POSE); assert.equal(hashFigure(S, f.root).hash, kept, 'and posing it again would have changed nothing');
  const Q = { ...POSE, armR: { raise: 60 } }; pose(S, Q); pose(S, Q); pose(S, POSE);
  assert.equal(S.poses, 4, 'a new pose, then back to the standing one');
  S.pose2(Q); pose(S, POSE); assert.equal(S.poses, 6, 'posed by someone else in between: posed again');
  const b = createFigure(BARE, CATALOG), T = counted(b.S); pose(T, POSE);
  b.apply({ body: { scale: 1.2 } }); pose(T, POSE);
  b.apply({ body: { headScale: 1.3 } }); pose(T, POSE);
  assert.equal(T.poses, 3, 'Cao and Cỡ đầu on the bare figure');
  b.apply({ parts: { hair: { params: { style: 'afro' } } } }); pose(b.S, POSE);
  assert.equal(b.S, T, 'the hair swapped in place');
  assert.equal(T.poses, 4, 'and a hair swap');
  f.apply(outfit('office')); const N = counted(f.S); pose(N, POSE);
  assert.equal(N.poses, 1, 'an outfit: a new figure');
  f.dispose(); b.dispose();
});

// the face canvas's drawing: every call on it and on the canvases it draws from, without the reads back
// (a canvas drawn from one that is being drawn reads as 'self': the face's flat copy holds it)
const drawn = (cv, seen = new Set()) => { if (seen.has(cv)) return 'self'; seen.add(cv);
  try { return JSON.stringify(cv.__log.filter(([k]) => k !== 'getImageData'), (k, v) => (v?.__log ? drawn(v, seen) : ArrayBuffer.isView(v) ? [...v].join() : v)); } finally { seen.delete(cv); } };
// every canvas the face's drawing reads from, emptied before the next face is drawn
const reset = (cv, seen = new Set()) => { if (seen.has(cv)) return; seen.add(cv); for (const [, a] of cv.__log) for (const x of [a].flat()) if (x?.__log) reset(x, seen); cv.__log.length = 0; };
test('an unmeasured face is the measured drawing, with the gate stats left out', () => {
  const f = createFigure(mergeLook(BARE, outfit('office')), CATALOG), S = f.S, cv = S.parts.face.material.map.image;
  S.pose2(POSE);
  for (const cam of [[0.5, -3, 1.6], [2.2, -1.5, 1.4], [-1.8, -2, 2.4]]) {
    reset(cv); S.face({ t: 0, expr: 'neutral', cam }); const measured = drawn(cv), stats = { ...S.faceStats };
    assert.equal(typeof stats.mouth, 'number'); assert.equal(typeof stats.stretch, 'number');
    reset(cv); S.face({ t: 0, expr: 'neutral', cam, measure: false });
    assert.equal(drawn(cv), measured, `the same drawing from ${cam}`);
    assert.equal(S.faceStats.mouth, null); assert.equal(S.faceStats.stretch, null);
    assert.ok(cv.__log.every(([k]) => k !== 'getImageData'), 'nothing read back');
  }
  f.dispose();
});
