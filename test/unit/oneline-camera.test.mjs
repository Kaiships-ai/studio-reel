import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm, readFormat } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { coverKeys, coverFlight, cameraFaults, fit, paced, hookEnd, cutRate, COVER, FLY, FRONT, FIT } from '../../styles/stick-man/tools/run/oneline-camera.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';
import { LANE } from '../../styles/stick-man/tools/run/oneline-staging.mjs';
import { run, env } from '../../kit/env.mjs';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const T = env().tools, noFfmpeg = !(T?.ffmpeg && T?.ffprobe) && 'needs ffmpeg (pixi run studio install)';
const LAYERS = readRecipe('ricksclips').recipe.layers;
const wordOf = (l, n) => l.text.split(' ')[n].replace(/[^A-Za-z']/g, '');
const charged = () => { const S = bulls(), l = S.lines[4]; l.stage = [{ who: 'bull', verb: 'charge', target: 'lead', word: wordOf(l, 1) }]; S.lines[0].stage = [{ who: 'lead', verb: 'wave', target: 'left', word: wordOf(S.lines[0], 1) }]; return S; };
const built = S => buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS, { captions: 'word' });

test('the ricksclips recipe flies the coverage camera and the format captions one word at a time', () => {
  assert.ok(LAYERS.includes('cover'));
  assert.equal(readFormat('ricksclips').format.caption_mode, 'word');
  assert.deepEqual(built(charged()).data[0].captions, { mode: 'word' });
});

test('fit: every point inside the frame, the camera on the front side, never further back than FIT.back (the lens widens)', () => {
  const c = fit([[0, -0.6], [2.2, 1.0]], COVER.act);
  assert.ok(c.pos[1] <= -0.6 - FRONT.min && c.aim[1] > c.pos[1]);
  const w = fit([[-6, 0], [6, 0]], COVER.act);
  assert.ok(w.aim[1] - w.pos[1] <= FIT.back + 1e-9 && w.lens < COVER.act.lens);
});

test('a charge is covered low and head-on, from beyond its target; a held-prop swing goes close, then pulls back and up', () => {
  const D = { frames: [0, 100], anim: { you: [{ f: 0, pos: [0, -0.6] }] }, make: { creature_bull: { species: 'bull', keys: [{ f: 10, p: [2, 1], stop: true }, { f: 30, p: [-0.6, -0.5], stop: true }] } } };
  const k = coverKeys(D, { line: 'L01', id: 'creature_bull', who: 'bull', verb: 'charge', target: 'lead', f: 14, span: [10, 30], pts: [[2, 1], [-0.6, -0.5]] });
  assert.ok(k.length === 3 && k.every(q => q.pos[2] === COVER.charge.z), 'low, a key at its start, middle and end');
  assert.ok(k.every(q => q.pos[0] < q.aim[0]), 'beyond the target, the bull coming at the camera');
  assert.ok(k[0].pos[0] < -0.6 + 1e-9 || k[0].pos[0] < k[0].aim[0] - COVER.charge.head + 1e-6);
  const p = coverKeys(D, { line: 'L01', id: 'you', who: 'lead', verb: 'wave', target: 'left', hold: 'tablecloth', f: 40, span: [30, 50] });
  assert.equal(p[1].f - p[0].f, COVER.pull.after);
  assert.ok(Math.abs(p[1].pos[2] - p[0].pos[2] - COVER.pull.up) < 1e-6 && p[1].pos[1] < p[0].pos[1]);
});

test('paced: no two keys closer than FLY.gap, none reached faster than FLY.vmax', () => {
  const P = paced([{ f: 0, pos: [0, 0, 1] }, { f: 2, pos: [0, 0.1, 1] }, { f: 10, pos: [10, 0, 1] }], 200);
  for (let i = 1; i < P.length; i++) { assert.ok(P[i].f - P[i - 1].f >= FLY.gap); assert.ok(Math.hypot(...P[i].pos.map((v, j) => v - P[i - 1].pos[j])) / (P[i].f - P[i - 1].f) <= FLY.vmax + 1e-9); }
});

test('the hook: the film opens on its first line\'s action; place changes are plain cuts, no whip', () => {
  const S = charged(), B = built(S), D = B.data[0], [f0] = D.frames;
  const row = B.staging.find(r => r.line === 'L01'), k = coverKeys(D, row)[0];
  assert.deepEqual(D.direct.find(e => e.at.f === f0).cam.pos, k.pos);
  assert.ok(B.data.slice(1).every(d => d.show[0].dissolve === 0 && !d.show[0].whip));
});

test('a built film has no camera fault; a jump, a camera in a person, a flipped side and an actor out of frame each fail', () => {
  const S = charged(), B = built(S);
  assert.deepEqual(cameraFaults(B.data, B.staging).faults, []);
  const D = B.data.find(d => d.make.creature_bull), row = B.staging.find(r => r.verb === 'charge'), at = f => D.direct.find(e => e.at.f === f);
  const bad = mut => { const X = structuredClone(B.data); mut(X.find(d => d.name === D.name)); return cameraFaults(X, B.staging).faults.map(f => f.kind); };
  assert.ok(bad(X => { X.direct.find(e => e.at.f === row.f + 2).cam.pos[0] += 3; }).includes('jump'));
  assert.ok(bad(X => { const p = X.anim.you[0].pos; X.direct.find(e => e.at.f === row.f + 3).cam.pos = [p[0], p[1], 1.2]; }).includes('inside'));
  assert.ok(bad(X => { const e = X.direct.find(q => q.at.f === row.f); e.cam.aim = [e.cam.pos[0] + 5, e.cam.pos[1], e.cam.aim[2]]; }).includes('actor'));
  const L = B.staging.find(r => r.target === 'left'), A0 = B.data.find(d => L.f >= d.frames[0] && L.f <= d.frames[1]);
  const X = structuredClone(B.data), e = X[B.data.indexOf(A0)].direct.find(q => q.at.f === L.f); e.cam.pos = [e.cam.aim[0], e.cam.aim[1] + 4, e.cam.pos[2]];
  assert.ok(cameraFaults(X, B.staging).faults.some(f => f.kind === 'flipped'));
  assert.ok(at(row.f));
});

test('the crowd reveal cranes over the hats (hatTop + clear) and sees every watcher round its word', () => {
  const D = { frames: [0, 200], anim: { you: [{ f: 0, pos: [0, -0.6] }], p1: [{ f: 0, pos: [0.75, 0.3] }], x1w1: [{ f: 0, pos: [-1, 2.8] }], x1w2: [{ f: 0, pos: [1, 2.8] }] },
    cast: { x1w1: { at: [-1, 2.8] }, x1w2: { at: [1, 2.8] } }, make: {} };
  const r = { line: 'L01', id: 'crowd', who: 'crowd', verb: 'freeze', word: 'stops', f: 100, span: [96, 130] }, k = coverKeys(D, r);
  assert.equal(k[0].pos[2], COVER.crowd.hatTop + COVER.crowd.clear);
  D.direct = coverFlight(D, [r], { base: Array.from({ length: 201 }, (_, f) => ({ at: { f }, cam: { pos: [0, -4, 1.4], aim: [0, 0, 1.1], lens: 28 } })) });
  D.name = 'a';
  assert.deepEqual(cameraFaults([D], [r]).faults, []);
});

test('hookEnd: line 1\'s first sentence on the real take, against the format\'s hook seconds', () => {
  const F = readFormat('ricksclips').format, w = (t1, word) => ({ line: 'L01', word, t0: t1 - 0.2, t1 });
  assert.deepEqual(hookEnd([w(1, 'He'), w(4.5, 'tablecloth.'), w(7, 'Then')], 'L01', F.hook_seconds_max), { end_s: 4.5, max_s: F.hook_seconds_max, ok: true });
  assert.equal(hookEnd([w(1, 'He'), w(6, 'tablecloth.')], 'L01', F.hook_seconds_max).ok, false);
});

test('cutRate: a hard cut at a place change is planned, one inside a place fails; over rick\'s bound a minute is flagged', { skip: noFfmpeg }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cutrate-')), mp4 = path.join(dir, 'c.mp4');
  const seg = c => ['-f', 'lavfi', '-i', `color=c=${c}:s=96x160:d=2:r=30`];
  const r = run('ffmpeg', ['-v', 'error', '-y', ...seg('red'), ...seg('blue'), ...seg('green'), '-filter_complex', 'concat=n=3:v=1', '-pix_fmt', 'yuv420p', mp4], { capture: true });
  assert.equal(r.status, 0, r.stderr);
  const all = cutRate(mp4, [2]);
  assert.deepEqual([all.cuts.length, all.unplanned.length, all.ok], [2, 1, false]);
  assert.equal(all.rick, all.cuts.length <= all.max);
  const planned = cutRate(mp4, [2, 4]);
  assert.ok(planned.ok && !planned.unplanned.length);
  assert.equal(planned.max, 1);
  assert.equal(planned.rick, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an act with no staged action and no base pose keeps its base list', () => {
  const D = { frames: [0, 30], anim: {}, make: {} };
  assert.deepEqual(coverFlight(D, [], { base: [] }), []);
});

test('overlapping actions: the stronger one (a run over a held-prop swing) holds the camera through its window', () => {
  const D = { frames: [0, 120], anim: { you: [{ f: 0, pos: [0, -0.6] }] }, make: { creature_bull: { species: 'bull', keys: [{ f: 40, p: [2, 1], stop: true }, { f: 70, p: [-2, 1], stop: true }] } } };
  const swing = { line: 'L01', id: 'you', who: 'lead', verb: 'wave', target: 'left', hold: 'tablecloth', f: 44, span: [34, 68] };
  const run = { line: 'L01', id: 'creature_bull', who: 'bull', verb: 'run', target: 'left', f: 50, span: [46, 70], pts: [[2, 1], [-2, 1]] };
  const base = Array.from({ length: 121 }, (_, f) => ({ at: { f }, cam: { pos: [0, -4, 1.4], aim: [0, 0, 1.1], lens: 28 } }));
  const R = coverKeys(D, run), out = coverFlight(D, [swing, run], { base }), at = f => out.find(e => e.at.f === f).cam;
  for (const k of R) assert.ok(Math.hypot(...at(k.f).pos.map((v, i) => v - k.pos[i])) < 1e-6, `the run's key at f${k.f} is flown`);
  assert.ok(at(R[0].f).pos[2] === COVER.run.z);
  const lead = [0, -0.6], bull = [2, 1], c = at(R[0].f).pos, u = (lead[1] - c[1]) / (bull[1] - c[1]);
  assert.ok(Math.abs(c[0] + (bull[0] - c[0]) * u - lead[0]) > 0.5, 'the lead is not between the camera and the running bull');
});

test('LANE: a run or a charge ends in front of the people, and nobody stands between the lens and the mover; an onlooker put on the sight line fails', () => {
  const S = charged(); S.lines[5].stage = [{ who: 'bull', verb: 'run', target: 'left', word: wordOf(S.lines[5], 1) }];
  const B = built(S), rows = B.staging.filter(r => r.id === 'creature_bull' && (r.verb === 'run' || r.verb === 'charge'));
  assert.ok(rows.length >= 2);
  for (const r of rows) { const D = B.data.find(d => r.f >= d.frames[0] && r.f <= d.frames[1]), people = ['you', 'p1'].map(id => D.anim[id]?.[0]?.pos).filter(Boolean);
    assert.ok(people.every(p => r.pts[1][1] <= p[1] - LANE.front + 1e-9), `${r.line} ${r.verb} ends in the lane`); }
  assert.deepEqual(cameraFaults(B.data, B.staging).faults.filter(f => f.kind === 'lane'), []);
  const r = rows.at(-1), i = B.data.findIndex(d => r.f >= d.frames[0] && r.f <= d.frames[1]), X = structuredClone(B.data), D = X[i], f = r.span[1];
  const c = D.direct.find(e => e.at.f === f).cam.pos, m = r.pts[1];
  D.anim.p1 = [{ f: 0, pos: [(c[0] + m[0]) / 2, (c[1] + m[1]) / 2] }];
  assert.ok(cameraFaults(X, B.staging).faults.some(q => q.kind === 'lane'));
});
