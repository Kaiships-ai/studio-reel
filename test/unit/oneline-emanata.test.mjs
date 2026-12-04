import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { actEmanata, addEmanata, coverFaults, emanataFaults, RULES, DUST, CROWD_STAGGER_F, FACE_LEAD_F, SWEAT_AFTER_F, SCARE_LEAD_F } from '../../styles/stick-man/tools/run/oneline-emanata.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';
import { MAKE } from '../../styles/stick-man/engine/verbs_fx.js';
import '../../styles/stick-man/kit/fx/speedlines.js';
import { gazeAt } from '../../styles/stick-man/kit/fx/creature.js';
import { toonBull } from '../../styles/stick-man/kit/cast/animals.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers;
const staged = () => {
  const S = bulls(), [l4, l5] = [S.lines[3], S.lines[4]];
  l4.stage = [{ who: 'lead', verb: 'wave', target: 'left', word: 'swinging', with: 'hero', hands: 2 }];
  l5.stage = [{ who: 'bull', verb: 'walk', target: 'other', word: 'walks' }, { who: 'bull', verb: 'charge', target: 'lead', word: 'charges' }];
  return S;
};
const build = (S, layers = LAYERS) => buildFilm(structuredClone(S), wordsOf(S), 'b', 30, layers);
const cams = (n, z = 1.4) => Array.from({ length: n }, (_, f) => ({ at: { f }, cam: { pos: [0, -5, z], aim: [0, 0, z < 1 ? 1 : 1.2], lens: 28 } }));

test('the bull walks past the farmer and charges the lead: "?" as it passes him, "!" and a gape before it charges, dust where it starts, passes and stops, speed lines on the charge, the lead who leads it grins and shows no fear', () => {
  const B = build(staged()), rows = B.emanata, A = B.data.find(d => d.lines.includes('L05'));
  const by = rule => rows.filter(r => r.rule === rule);
  assert.deepEqual(by('passed_by').map(r => r.mark ?? r.expr).sort(), ['e_confused', 'question']);
  assert.ok(by('scare').some(r => r.who === 'p1' && r.mark === 'exclaim') && by('scare').some(r => r.who === 'p1' && r.expr === 'e_shock'));
  const charge = A.make.creature_bull.charge[0], ex = by('scare').find(r => r.mark).f, sweat = by('scare_pass').find(r => r.mark).f;
  assert.equal(ex, charge[0] - SCARE_LEAD_F + FACE_LEAD_F, 'the "!" leads the charge as the paw does, its face FACE_LEAD_F before it');
  assert.ok(sweat - ex >= SWEAT_AFTER_F, 'the sweat after the "!", never on top of it');
  for (const rule of ['dust_paw', 'dust_launch']) assert.equal(by(rule).length, 1, rule);
  assert.ok(by('dust_paw')[0].f < by('dust_launch')[0].f);
  const puffs = Object.entries(A.make).filter(([, m]) => m.kind === 'smoke' && m.color === DUST.color);
  assert.ok(puffs.length >= 2 && puffs.every(([id]) => A.beats.some(b => b.who === id && b.do === 'fire')), 'every puff is fired');
  assert.ok(Object.values(A.make).some(m => m.kind === 'speedlines' && m.from === charge[0]));
  assert.match(B.files['reel.js'] + (B.files['reel2.js'] || ''), /kit\/fx\/speedlines\.js/);
  assert.ok(by('master').some(r => r.who === 'you' && r.expr === 'e_proud'));
  assert.ok(!A.beats.some(b => b.who === 'you' && (b.mark?.[0] === 'exclaim' || b.mark?.[0] === 'sweat')), 'the lead keeps a calm head');
  assert.ok(A.make.creature_bull.gaze.length >= 2, 'the bull\'s eyes follow each target');
  assert.deepEqual(emanataFaults(B.data, rows, B.staging), []);
  for (const r of rows) assert.ok(RULES[r.rule].verbs.includes(r.verb), `${r.rule} from ${r.verb}`);
});

test('the gate: an effect on a line with no verb its rule names, a fear mark on the lead who leads the animal, a puff in front of a face each fail', () => {
  const B = build(staged()), rows = B.emanata;
  const stray = [...rows, { rule: 'dust_skid', line: 'L03', verb: 'charge', who: 'x', f: 400 }];
  assert.match(JSON.stringify(emanataFaults(B.data, stray, B.staging)), /dust_skid on L03 with no staged charge\/run/);
  const wrongVerb = [...rows, { rule: 'scare', line: 'L04', verb: 'wave', who: 'p1', f: 500 }];
  assert.match(JSON.stringify(emanataFaults(B.data, wrongVerb, B.staging)), /scare on L04/);
  const A = B.data.findIndex(d => d.lines.includes('L05')), feared = structuredClone(B.data);
  feared[A].beats.push({ line: 'L05', on: 'charges', who: 'you', mark: ['sweat', 40], markFace: 10 });
  assert.match(JSON.stringify(emanataFaults(feared, rows, B.staging)), /the lead leads the animal .* but shows sweat/);
  const other = rows.find(r => r.rule === 'dust_launch');
  assert.match(JSON.stringify(emanataFaults(B.data, [...rows, { ...other, source: 'cow' }], B.staging)), /dust_launch on L05/, 'an effect from a mover the line does not stage fails');
  const early = { fps: 30, frames: [100, 300], lines: ['L1'], direct: [], make: {}, cast: {}, anim: { you: [{ f: 100, pos: [0, -0.6] }] },
    beats: [{ line: 'L1', on: 'x', who: 'you', mark: ['sweat', 40] }] };
  const wave = [{ line: 'L1', who: 'lead', id: 'you', verb: 'wave', f: 102, span: [100, 130] }, { line: 'L1', who: 'bull', id: 'creature_bull', verb: 'run', target: 'left', f: 110, span: [110, 140] }];
  const E = actEmanata(early, wave);
  assert.ok(E.beats.every(b => b.f >= 100), 'a beat never lands before its act');
  assert.match(JSON.stringify(emanataFaults([early], E.rows, wave)), /but shows sweat/, 'a wave in the act\'s first frames still makes the lead the one who leads');
  const D = { fps: 30, frames: [0, 60], direct: cams(61, 0.3), anim: { you: [{ f: 0, pos: [0, 0] }] }, cast: {},
    make: { puff: { ...DUST, at: [0, -4.2, 0.05], size: 0.35 } }, beats: [{ f: 10, who: 'puff', do: 'fire' }] };
  assert.equal(coverFaults(D)[0]?.face, 'you', 'a puff between the lens and the face covers it');
  assert.deepEqual(coverFaults({ ...D, make: { puff: { ...D.make.puff, at: [1.5, 1, 0.05] } } }), [], 'control: beside and behind, it does not');
});

test('a puff that would cover a face is left out of the film and logged', () => {
  const D = { fps: 30, frames: [0, 80], direct: cams(81, 0.3), cast: {}, make: {}, beats: [],
    anim: { you: [{ f: 0, pos: [0, 0] }], p1: [{ f: 0, pos: [3, 3] }], p2: [{ f: 0, clip: 'Move_Run_Fwd_Loop', pos: [0, -4.2], to: [3, -4.2] }] } };
  const rows = [{ line: 'L1', who: 'other', verb: 'run', id: 'p2', f: 2, span: [0, 30] }];
  const E = addEmanata(D, rows);
  assert.ok(E.rows.some(r => r.dropped === 'covers a face'), JSON.stringify(E.rows));
  assert.deepEqual(coverFaults(E.data), []);
  assert.ok(Object.keys(E.data.make).every(id => !E.rows.some(r => r.who === id && r.dropped)));
});

test('the room goes still: the crowd gapes one face after the other, the other person gets "!", a gape and sweat; a flinch gets "!" and sweat on its word', () => {
  const D = { fps: 30, frames: [0, 200], direct: cams(201), cast: {}, make: {}, beats: [],
    anim: { you: [{ f: 0, pos: [0, -0.6] }], p1: [{ f: 0, pos: [0.75, 0.3] }], x1w1: [{ f: 0, pos: [0, 3] }], x1w2: [{ f: 0, pos: [1, 3] }], x1k1: [{ f: 0, pos: [2, 3] }] } };
  const E = actEmanata(D, [{ line: 'L1', who: 'crowd', id: 'crowd', verb: 'freeze', f: 100, span: [100, 130] }, { line: 'L1', who: 'lead', id: 'you', verb: 'flinch', f: 160, span: [156, 186] }]);
  const crowd = E.rows.filter(r => r.rule === 'freeze_crowd').map(r => r.f);
  assert.deepEqual(crowd, [0, 1, 2].map(k => 100 - FACE_LEAD_F + k * CROWD_STAGGER_F));
  assert.deepEqual(E.rows.filter(r => r.rule === 'freeze_other').map(r => r.expr ?? r.mark), ['e_shock', 'exclaim', 'sweat']);
  assert.deepEqual(E.rows.filter(r => r.rule === 'startle').map(r => [r.who, r.expr ?? r.mark]), [['you', 'e_shock'], ['you', 'exclaim'], ['you', 'sweat']]);
  assert.equal(E.master, null);
  const bare = { ...D, make: { creature_bull: { kind: 'creature', species: 'bull' } } };
  assert.doesNotThrow(() => actEmanata(bare, [{ line: 'L1', who: 'bull', id: 'creature_bull', verb: 'charge', f: 40, span: [40, 60] }]), 'a creature with no path gets no effect, never a crash');
});

test('without the emanata layer the staged film is as before, and a film with no staged move imports no speed lines', () => {
  const off = LAYERS.filter(x => x !== 'emanata'), a = build(staged(), off), b = build(staged());
  assert.equal(a.emanata, undefined);
  assert.doesNotMatch(a.files['reel.js'] + (a.files['reel2.js'] || ''), /speedlines|dust_L/);
  assert.notDeepEqual(a.files, b.files, 'control: the layer changes the staged film');
  assert.deepEqual(build(bulls()).files, build(bulls(), off).files, 'no staged line: nothing added');
});

test('speed lines show only over their speed, behind the mover; the bull\'s pupils turn to what it looks at', () => {
  const group = new THREE.Group(), keys = [{ f: 0, p: [0, 0] }, { f: 30, p: [6, 0], stop: true }], slow = [{ f: 0, p: [0, 0] }, { f: 30, p: [1, 0], stop: true }];
  const fast = MAKE.speedlines({}, { keys, from: 0, to: 30, min: 3, full: 5, back: 1 }, { group, fps: 30 }), crawl = MAKE.speedlines({}, { keys: slow, from: 0, to: 30, min: 3, full: 5 }, { group, fps: 30 });
  fast.apply(null, 10); crawl.apply(null, 10);
  assert.equal(fast.obj.visible, true); assert.equal(crawl.obj.visible, false);
  assert.ok(fast.obj.children.every(s => s.position.x < 2), 'the streaks trail behind a bull running +x');
  fast.apply(null, 40); assert.equal(fast.obj.visible, false, 'none after its window');
  assert.deepEqual(gazeAt([{ f: 10, at: [1, 2, 1] }, { f: 20, at: [3, 4, 1] }], 15), [1, 2, 1]);
  assert.equal(gazeAt([{ f: 10, at: [1, 2, 1] }], 5), null);
  const R = toonBull(), pupils = R.eyes.map(e => e.pupil);
  assert.equal(pupils.length, 2);
  const x0 = pupils.map(o => o.position.x);
  R.look(new THREE.Vector3(10, 1, 0));
  assert.ok(pupils.every((o, i) => o.position.x > x0[i]), 'both pupils move toward a target on the bull\'s left (+x)');
});
