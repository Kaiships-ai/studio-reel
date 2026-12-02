// The probes of PR #253's three independent reviews (p1q/core/PR2/REVIEW*.md), kept as tests. Review 3 (on fff1dfa2)
// closed NOT CLEAN; each of its findings is a case here that fails on fff1dfa2 and passes on the evidence-bound station 5
// (Part C). Rounds 1-2 were fixed inside #253 and live in stick-stations-accept / stick-stations-order (named below).
// Only public calls (accept, readGltf, needsOf, resolve, loadPantry, passed, the CLIs), so the file runs on either code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
const { accept: acceptAt, readGltf } = await import('../../styles/stick-man/stations/accept.mjs');
const { needsOf, resolve } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { ROOT } = await import('../../styles/stick-man/stations/lib.mjs');
const { box, setup, sha } = await import('./stick-stations-fixture.mjs');
const ST = path.join(ROOT, 'styles/stick-man/stations');
const accept = (sf, o) => { const d = path.dirname(path.dirname(sf)); return acceptAt(sf, { dailies: path.join(d, 'dailies'), store: path.join(d, 'accepted'), ...o }); };
const R = (S, o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, ...o });
const check = (V, name) => V.checks.find(c => c.name === name)?.state;
const accepted = async S => (await loadPantry({ added: S.pantry })).filter(r => r.id.startsWith('accepted/'));
let PANTRY; const pantry = async () => (PANTRY ??= await loadPantry());

// review 1 (d5bbca56) and review 2 (111aff7a): fixed in #253, their probes are these tests
//   stick-stations-order: "a person is one the film declares" (R1.1 kingdom guardrail), "an empty storyboard is UNMEASURED" (R1.5),
//     "a pantry object is the need only when its name says the same thing" (R2.1), "the bible's era" (R2.2), "cast and lights" (R2.6)
//   stick-stations-accept: "a near licence row is not the asset's" (R1.2), "pantry only grows" (R1.3, R2.4c), "each limit is
//     held at its edge" (R1.4), "licence: ..." (R2.3), "pantry: a row counts only through ..." (R2.4a), "an incomplete sheet" (R2.5)

test('R3.1 a longer need is never folded into a shorter one (plumed hat -> hat, cup holder -> cup)', () => {
  const N = needsOf({ id: 'S1', set: 'street', props: ['cup', 'cup holder', 'cup rack', 'wall clock', 'clock tower'], light: '', cast: ['clerk (hat)', 'queen (plumed hat)'] }, { shots: {} });
  const names = cat => N.filter(n => n.cat === cat).map(n => n.name);
  for (const p of ['cup', 'cup holder', 'cup rack', 'wall clock', 'clock tower']) assert.ok(names('prop').includes(p), `${p} is its own need: ${names('prop')}`);
  for (const w of ['hat', 'plumed hat']) assert.ok(names('wardrobe').includes(w), `${w} is its own need: ${names('wardrobe')}`);
});

test('R3.2 a plain cap or hat is not a police, pilot or scrub cap', async () => {
  const P = await pantry();
  for (const name of ['cap', 'hat']) {
    const r = resolve({ cat: 'wardrobe', name, detail: [] }, P, 'modern', '');
    assert.notEqual(r.status, 'have', `'${name}' read as ${r.via}`);
  }
  assert.equal((r => r.via || r.check || [])(resolve({ cat: 'wardrobe', name: 'police cap', detail: [] }, P, 'modern', '')).includes('wardrobe/hat-police'), true, 'the control: a police cap is the police cap');
});

test('R3.3 a pantry row keeps what it is when its live spec sheet is deleted or rewritten', async () => {
  const S = setup(); assert.equal((await R(S)).state, 'PASS');
  const before = (await accepted(S)).map(r => [r.id, r.name]);
  assert.equal(before.length, 1);
  const sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); fs.writeFileSync(S.sf, JSON.stringify({ ...sp, name: 'dragon head', era: 'any' }));
  assert.deepEqual((await accepted(S)).map(r => [r.id, r.name]), before, 'a rewritten sheet changes no row');
  fs.rmSync(S.sf);
  assert.deepEqual((await accepted(S)).map(r => [r.id, r.name]), before, 'a deleted sheet drops no row');
});

test('R3.4 a row is not "have" once its asset file is deleted or swapped', async () => {
  for (const harm of ['swapped', 'deleted']) {
    const S = setup(); assert.equal((await R(S)).state, 'PASS');
    const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], f = path.resolve(ROOT, row.file);
    if (harm === 'swapped') box(f, 2.0); else fs.rmSync(f);
    assert.deepEqual(await accepted(S), [], `the asset ${harm} still counts`);
  }
});

test('R3.5 a licence by flag alone never passes, nor "own" by flag for a file inside the film', async () => {
  const S = setup(); fs.rmSync(path.join(S.d, 'cc0/LICENSES.json'));
  assert.notEqual(check(await R(S, { licence: 'CC0 1.0' }), 'licence'), 'PASS', 'CC0 by flag');
  const mine = path.join(S.d, 'goblet-own.gltf'); box(mine, 0.2);
  assert.notEqual(check(await R(S, { asset: mine, licence: 'own' }), 'licence'), 'PASS', "'own' by flag");
  assert.equal(fs.existsSync(S.pantry), false);
});

test('R3.6 triangles by primitive mode, and a missing external buffer is a broken asset, not a tiny one', async () => {
  const S = setup(), J = JSON.parse(fs.readFileSync(S.asset, 'utf8'));
  J.meshes[0].primitives[0].mode = 5; J.accessors[1].count = 10; fs.writeFileSync(S.asset, JSON.stringify(J));
  assert.equal(readGltf(S.asset).tris, 8, 'a strip of 10 indices is 8 triangles');
  J.meshes[0].primitives[0].mode = 1; fs.writeFileSync(S.asset, JSON.stringify(J));
  assert.equal(readGltf(S.asset).tris, 0, 'lines are no triangles');
  const T = setup(), K = JSON.parse(fs.readFileSync(T.asset, 'utf8')); K.buffers[0].uri = 'gone.bin'; fs.writeFileSync(T.asset, JSON.stringify(K));
  T.lic([{ id: 'goblet', sha256: sha(T.asset), licence: 'CC0 1.0' }]);
  assert.notEqual((await R(T)).state, 'PASS', 'the .bin it names is not there');
});

test('R3.7 fits rows are the asset\'s own, never a namesake\'s in the kit', async () => {
  const S = setup(), sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); sp.acceptance.fits = { need: 'hand rows' }; fs.writeFileSync(S.sf, JSON.stringify(sp));
  const balloon = path.join(S.d, 'cc0/goblet/balloon.gltf'); box(balloon, 0.21);
  S.lic([{ id: 'balloon', sha256: sha(balloon), licence: 'CC0 1.0' }]);
  assert.notEqual(check(await R(S, { asset: balloon }), 'fits'), 'PASS', "the kit's hand|balloon rows measured another file");
});

test('R3.8 right-object reads need distinct judges, each on this frame', async () => {
  const S = setup();
  assert.notEqual(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { judge: 'same' }) }), 'object'), 'PASS', 'one judge three times');
  assert.notEqual(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { frameSha256: 'f'.repeat(64) }) }), 'object'), 'PASS', 'reads of another frame');
  assert.notEqual(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { frameSha256: undefined, refSha256: undefined }) }), 'object'), 'PASS', 'reads that name no frame');
});

test('R3 minor: a style frame that is not a picture, and a modern hand prop in a period film', async () => {
  const S = setup(); fs.writeFileSync(S.frame, 'frame');
  assert.notEqual(check(await R(S), 'styleFrame'), 'PASS', 'a text file is not a style frame');
  const r = resolve({ cat: 'handprop', name: 'balloon', detail: [] }, await pantry(), 'period', '');
  assert.notEqual(r.status, 'have', 'a balloon (hand|balloon passes) is no medieval hand prop');
});

test('R3 malformed input is UNMEASURED (exit 2): an empty storyboard file, no bible, a {} sheet', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stations-probe-'));
  const run = (tool, ...a) => spawnSync('node', [path.join(ST, tool), ...a], { encoding: 'utf8', timeout: 60000 }).status;
  fs.mkdirSync(path.join(d, 'bible')); fs.writeFileSync(path.join(d, 'bible/WORLD.md'), '## One era\n\nLate-medieval.\n');
  fs.writeFileSync(path.join(d, 'storyboard.json'), '');
  assert.equal(run('breakdown.mjs', d), 2, 'an empty storyboard file');
  fs.writeFileSync(path.join(d, 'storyboard.json'), JSON.stringify({ shots: [{ id: 'S1', set: 'hall', props: ['cup'], cast: [] }] })); fs.rmSync(path.join(d, 'bible'), { recursive: true });
  assert.equal(run('breakdown.mjs', d), 2, 'no WORLD.md');
  fs.mkdirSync(path.join(d, 'specs')); fs.writeFileSync(path.join(d, 'specs/M01.json'), '{}');
  assert.equal(run('accept.mjs', path.join(d, 'specs/M01.json')), 2, 'a {} sheet');
});
