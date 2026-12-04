import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm, standOf, STAND } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { stageFaults, stagePrompt, ANIMALS, PERCH, KNOCK_REACT, perchOf, landAfter } from '../../styles/stick-man/tools/run/oneline-staging.mjs';
import { emanataFaults, KNOCK_GAZE } from '../../styles/stick-man/tools/run/oneline-emanata.mjs';
import { cameraFaults, COVER } from '../../styles/stick-man/tools/run/oneline-camera.mjs';
import { dressFaults } from '../../styles/stick-man/tools/run/oneline-dress.mjs';
import { knockAt, KNOCK } from '../../styles/stick-man/kit/fx/knock-path.js';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cats = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/cats/cats-staged.json'), 'utf8'));
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers;
const build = (S = cats()) => { const words = wordsOf(S); return { S, words, B: buildFilm(S, words, 'cats', 30, LAYERS, { captions: 'word' }) }; };
const wordF = (words, line, w) => Math.round(words.find(x => x.line === line && x.word.replace(/[^A-Za-z]/g, '') === w).t0 * 30);
const kitchen = B => B.data.find(d => d.name === 'kitchen');

test('a named cat is cast: the staging catalog lists it with what it can do, and only an animal sits or swipes', () => {
  const S = cats(), l = S.lines[0];
  assert.match(stagePrompt(S), /"cat":"a cat: walk, run, sit, swipe"/);
  assert.deepEqual(stageFaults(S), []);
  for (const [s, re] of [[{ who: 'lead', verb: 'swipe', word: 'shoved' }, /only an animal can swipe/], [{ who: 'bull', verb: 'sit', word: 'shoved' }, /a bull can walk, run, charge, not sit/], [{ who: 'cat', verb: 'charge', word: 'shoved' }, /a cat can walk, run, sit, swipe, not charge/]])
    assert.match(stageFaults({ ...S, lines: [{ ...l, stage: [s] }] }).join('\n'), re);
});

test('the toon cat is cat-sized against the figures, with legs, a tail, and pupils that move toward what it looks at', async () => {
  const THREE = await import('three'), { toonCat } = await import('../../styles/stick-man/kit/cast/animals.js');
  const R = toonCat(); R.tail.parent.remove(R.tail); const size = new THREE.Box3().setFromObject(R.root).getSize(new THREE.Vector3());
  assert.equal(R.legs.length, 4); assert.ok(R.tail && R.update && R.look);
  assert.ok(Math.abs(size.z - ANIMALS.cat.len) < 0.12, `length ${size.z.toFixed(2)} m against ${ANIMALS.cat.len}`);
  assert.ok(Math.abs(size.y - ANIMALS.cat.h) < 0.12, `height ${size.y.toFixed(2)} m against ${ANIMALS.cat.h}`);
  assert.ok(size.y < 1.75 * 0.4, 'a cat stands under 0.4 of a figure');
  const p0 = R.eyes.map(e => e.pupil.position.clone());
  R.look(new THREE.Vector3(3, 0.3, 1));
  assert.ok(R.eyes.every((e, i) => e.pupil.position.x > p0[i].x), 'pupils move toward a target on the cat\'s +x side');
});

test('a small hero stands on the place\'s own table (one table, one mug), and that stand passes the dressing gate; a crate in a home fails it', () => {
  const { S, B } = build(), K = kitchen(B), heroes = K.setOpts.heroes.map(h => h[0]);
  assert.equal(standOf(S.places[0].what), 'kitchen-home/table');
  assert.equal(standOf('a quiet beach'), STAND);
  assert.deepEqual(heroes.sort(), ['kitchen-home/table', 'office/mug']);
  const mug = K.setOpts.heroes.find(h => h[0] === 'office/mug');
  assert.equal(mug[3], 0.75, 'the mug is on the table top');
  assert.deepEqual(dressFaults(B.data, S), []);
  const bad = B.data.map(d => d.name === 'kitchen' ? { ...d, setOpts: { ...d.setOpts, heroes: [...d.setOpts.heroes, [STAND, 0, 0, 0, 0]] } } : d);
  assert.match(dressFaults(bad, S).join('\n'), /misc\/crate does not belong/);
});

test('the cat walks in along the table from the line start, sits beside the mug and swipes it off on its word; the mug falls with gravity to the floor', () => {
  const { words, B } = build(), K = kitchen(B), cat = K.make.creature_cat, f = wordF(words, 'L01', 'shoved');
  const sw = B.staging.find(r => r.line === 'L01' && r.verb === 'swipe'), walk = B.staging.find(r => r.line === 'L01' && r.auto);
  assert.equal(sw.f, f); assert.equal(cat.swipe[0].f, f);
  assert.equal(walk.span[0], K.frames[0], 'it enters as the line starts');
  assert.ok(walk.span[1] <= f - PERCH.arrive_f, 'it is seated before the swipe');
  assert.ok(cat.sit[0][0] > walk.span[1] && cat.sit[0][0] < f, 'it sits once it arrives');
  assert.equal(cat.lift[0].z, 0.75);
  const mug = K.setOpts.heroes.find(h => h[0] === 'office/mug'), Kn = mug[5].knock;
  assert.deepEqual(Kn, sw.knock);
  const P = perchOf(mug.slice(1, 3), 0.75, { at: [-1.87, -0.34], w: 1.932, d: 1.027, h: 0.75 }, [0, -0.6]);
  assert.deepEqual(cat.keys.at(-1).p, P.spot);
  assert.deepEqual(knockAt(Kn, f).p, Kn.at);
  const land = f + landAfter(Kn.edge, 0.75);
  assert.equal(sw.land, land);
  const down = knockAt(Kn, land + 1);
  assert.ok(down.landed && down.p[2] < KNOCK.hop + 1e-6 && down.tilt === Math.PI / 2, 'on the floor, on its side');
  const mid = knockAt(Kn, Math.round((f + land) / 2) + 2);
  assert.ok(mid.p[2] > 0 && mid.p[2] < 0.75 && !mid.landed, 'in the air between');
});

test('the cat\'s pupils look the lead in the eye, follow the falling mug, then go back to him; a puff lands with the mug; the lead flinches on the crash', () => {
  const S = cats(); S.lines[0].stage.push({ who: 'lead', verb: 'flinch', word: 'shoved' });
  const { words, B } = build(S), K = kitchen(B), g = K.make.creature_cat.gaze, f = wordF(words, 'L01', 'shoved'), sw = B.staging.find(r => r.verb === 'swipe' && r.line === 'L01');
  const at = q => g.filter(k => k.f <= q).at(-1);
  assert.deepEqual(at(f - 1).at, [0, -0.6, 1.55]);
  assert.ok(at(f + 2).knock, 'the eyes follow the knocked mug');
  assert.deepEqual(at(sw.land + KNOCK_GAZE.back_f).at, [0, -0.6, 1.55]);
  assert.ok(K.beats.some(b => b.do === 'fire' && b.f === sw.land && K.make[b.who]?.kind === 'smoke'), 'a crash puff on the landing frame');
  assert.equal(B.staging.find(r => r.verb === 'flinch' && r.line === 'L01').f, sw.land, `the flinch (${KNOCK_REACT.verbs.join('/')}) waits for the crash`);
  assert.deepEqual(emanataFaults(B.data, B.emanata, B.staging), []);
  assert.ok(!B.emanata.some(r => r.source === 'cat' && ['passed_by', 'scare'].includes(r.rule)), 'a cat on a table scares nobody');
});

test('the camera pushes in on the cat and the mug for the knock and pulls back after the landing; a frame that cuts the lead fails', () => {
  const { words, B } = build(), K = kitchen(B), f = wordF(words, 'L01', 'shoved'), cam = new Map(K.direct.map(e => [e.at.f, e.cam]));
  assert.ok(Math.abs(cam.get(f).lens - COVER.knock.lens) < 1.5, `lens ${cam.get(f).lens}`);
  assert.ok(Math.abs(cam.get(f).aim[2] - COVER.knock.aimZ) < 0.05);
  assert.deepEqual(cameraFaults(B.data, B.staging).faults, []);
  const cut = B.data.map(d => d.name !== 'kitchen' ? d : { ...d, direct: d.direct.map(e => e.at.f === f ? { ...e, cam: { pos: [-0.4, -3.0, 1.0], aim: [-0.75, -0.65, 0.8], lens: 32 } } : e) });
  assert.match(cameraFaults(cut, B.staging).faults.map(q => q.what).join('\n'), /the lead is cut by the frame edge/);
});

test('a cat that walked in on the floor jumps up onto the desk to knock the book off', () => {
  const { words, B } = build(), D = B.data.find(d => d.name === 'study'), cat = D.make.creature_cat, f = wordF(words, 'L05', 'pushed');
  assert.equal(cat.lift[0].z, 0); assert.ok(cat.lift.at(-1).z > 0.6 && cat.lift.at(-1).f < f, 'up on the desk before the push');
  assert.ok(D.setOpts.heroes.filter(h => h[0] === 'office/desk').length === 1, 'the desk the line names is the stand');
});

test('a knock\'s view promises the knocked object instead of the lead: the figure gate skips only that view, and a view without the lead anywhere else still fails', async () => {
  const { measure } = await import('../../styles/stick-man/tools/gates/pictures.mjs');
  const cam = t => ({ pos: [t, -3.5, 1.2], target: [t, 0, 1.0], fov: 40 });
  const row = (f, lead) => ({ f, px: [270, 480], camera: cam(f < 30 ? 0 : 5), actors: { you: { pos: lead ? [0, -0.6, 0] : [0, -0.6, 0] } } });
  const rowAt = Object.fromEntries(Array.from({ length: 60 }, (_, f) => [f, row(f, true)]));
  const p = { line: 'L01', kind: 'figure', frames: [0, 60] };
  assert.equal(measure(p, rowAt, {}), 0, 'the lead out of the second view fails');
  assert.ok(measure({ ...p, skip: [[30, 59]] }, rowAt, {}) > 0.06, 'the knock view is skipped');
  assert.equal(measure({ ...p, skip: [[50, 59]] }, rowAt, {}), 0, 'a skip that covers too little of the view does not hide it');
  assert.equal(measure({ ...p, skip: [[0, 59]] }, rowAt, {}), 0, 'a skip over every view measures them all');
  const { B } = build(), fig = B.storyboard.lines.find(l => l.id === 'L01').must_show.find(m => m.kind === 'figure'), sw = B.staging.find(r => r.line === 'L01' && r.knock);
  assert.deepEqual(fig.skip, [[sw.f - COVER.knock.lead, sw.land]]);
  assert.ok(B.storyboard.lines.find(l => l.id === 'L01').must_show.some(m => m.kind === 'prop' && m.name === 'office/mug' && m.frames[1] === sw.f));
});

test('a cat that knocked the hero stays seated on its table for the rest of the act, and the lead turns toward it', () => {
  const { B } = build(), K = kitchen(B), sw = B.staging.find(r => r.line === 'L01' && r.knock);
  const later = B.staging.filter(r => r.who === 'cat' && r.verb === 'sit' && r.auto && r.world === 'kitchen');
  assert.ok(later.some(r => r.line === 'L02') && later.every(r => r.pts[0] === sw.pts[0]));
  assert.ok(!B.storyboard.lines.filter(l => K.lines.includes(l.id)).some(l => l.must_show.some(m => m.kind === 'prop' && m.name === 'office/mug' && m.frames[0] > sw.f)), 'the mug on the floor is no promise after its knock');
  assert.ok(K.make.creature_cat.sit.at(-1)[1] >= K.frames[1] - 1, 'seated to the act\'s end');
  assert.equal(K.anim.you.find(k => k.f === K.frames[0]).yaw, -PERCH.lead_yaw, 'the cat is on his left: he turns left');
});

test('a home with no cat also puts its small hero on its own furniture, so the dressing gate passes (a crate in a home fails it)', () => {
  const S = cats(); for (const l of S.lines) l.stage = (l.stage || []).filter(q => q.who !== 'cat');
  const { B } = build(S);
  assert.ok(kitchen(B).setOpts.heroes.some(h => h[0] === 'kitchen-home/table'));
  assert.deepEqual(dressFaults(B.data, S), []);
});

test('a plan placed by world with no day or night builds its story reel: oneline builds the story reel and the film with the same layers', () => {
  const S = cats(); for (const l of S.lines) delete l.time; const words = wordsOf(S);
  assert.throws(() => buildFilm(structuredClone(S), words, 'cats'), /reading 'lines'/, 'control: the bare street build acts by day and night');
  assert.ok(buildFilm(structuredClone(S), words, 'cats', 30, LAYERS, { captions: 'word' }).files['reel.js']);
  const calls = [...fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8').matchAll(/buildFilm\(([^)]*)\)/g)].map(m => m[1]);
  assert.equal(calls.length, 1); assert.match(calls[0], /^plan, words, slug, 30, TPL, /);
});
