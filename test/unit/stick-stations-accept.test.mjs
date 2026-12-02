// Station 5, the spec sheet (styles/stick-man/stations/spec.mjs) and the acceptance runner (stations/accept.mjs),
// STANDARD.md §5: a sheet carries refs, a real size, the bible's palette, a kit budget, a licence and a blind target; an
// asset passes only when every check passed, and only then joins the pantry, where the next order sheet finds it.
// Controls that must fail: the asset at 2 m, a CC-BY licence, a checklist question most judges answer no, no reads at all
// (UNMEASURED, never a pass), and a sheet with no size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { validateSpec, sizeOf, BUDGET } = await import('../../styles/stick-man/stations/spec.mjs');
const { accept: acceptAt, readGltf } = await import('../../styles/stick-man/stations/accept.mjs');
const { breakdown } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { loadPantry, pantryGrows, passed } = await import('../../styles/stick-man/stations/pantry.mjs');
const { SIZE_TOL } = await import('../../styles/stick-man/kit/props/sizes.js');
const { ROOT } = await import('../../styles/stick-man/stations/lib.mjs');
const { box, setup, sha, png } = await import('./stick-stations-fixture.mjs');
import { spawnSync } from 'node:child_process';
// every run keeps its evidence in the film's own temp store and reads the film's dailies, never the repo's store
const accept = (sf, o) => { const d = path.dirname(path.dirname(sf)); return acceptAt(sf, { dailies: path.join(d, 'dailies'), store: path.join(d, 'accepted'), ...o }); };

test('spec sheet: refs, real size, palette, budget, licence, blind target', () => {
  const { spec, d } = setup();
  assert.deepEqual(validateSpec(spec, d), []);
  assert.deepEqual(spec.refs, ['refs/S2_m.jpg']);
  assert.deepEqual(spec.size.cm, [14, 25]); assert.equal(spec.size.tol, SIZE_TOL);
  assert.deepEqual(spec.acceptance.height.pass, [+(14 / SIZE_TOL).toFixed(1), +(25 * SIZE_TOL).toFixed(1)]);
  assert.equal(spec.budget.tris, BUDGET.tris); assert.equal(spec.budget.tris, 6000); assert.equal(spec.budget.fileKB, 400);
  assert.deepEqual(spec.licence, ['CC0 1.0', 'own']);
  assert.equal(spec.acceptance.styleFrame.with, 'king');
  assert.equal(spec.style.palette[0].colours[0], '#574235');
  assert.equal(sizeOf('gold dragon head').kind, 'dragon head', 'the longest kind wins');
});

test("spec sheet: a dragon head's size is the kit's own (PROP_HEIGHT), so rick's 99 cm sculpt passes and a x0.3 one fails", async () => {
  const { heightRange } = await import('../../styles/stick-man/kit/props/sizes.js');
  const { sizeCheck } = await import('../../styles/stick-man/stations/judge.mjs');
  const { readBuilt } = await import('../../styles/stick-man/tools/gates/lib/propmeasure.mjs');
  // one source: the sheet's cm is the kit class's metres, for the dragon head and a bare dragon
  for (const name of ['gold dragon head', 'dragon']) assert.deepEqual(sizeOf(name).cm, heightRange('castle/dragon-head').map(m => Math.round(m * 100)), name);
  const spec = { ...structuredClone(setup().spec), name: 'gold dragon head' }, s = sizeOf(spec.name);
  spec.size = s; spec.acceptance.height = { cm: s.cm, pass: [+(s.cm[0] / s.tol).toFixed(1), +(s.cm[1] * s.tol).toFixed(1)], tol: s.tol };
  // the real kit sculpt, measured from its built meshes (z up): ~99 cm
  const m = readBuilt('castle/dragon-head'), size = [m.hi[0] - m.lo[0], m.hi[2] - m.lo[2], m.hi[1] - m.lo[1]];
  assert.ok(size[1] > 0.9 && size[1] < 1.1, `the sculpt is ~99 cm, got ${size[1]}`);
  const at = k => sizeCheck(spec, { size }, k).find(c => c.name === 'height');
  assert.equal(at(1).state, 'PASS', `rick's dragon head at ${at(1).value} cm against ${at(1).want}`);
  assert.equal(at(0.3).state, 'FAIL', `control: the dragon at x0.3 (${at(0.3).value} cm) must fail`);
  assert.equal(at(3).state, 'FAIL', `control: the dragon at x3 (${at(3).value} cm) must fail`);
});

test('spec sheet: control, a sized kind with no size, no refs or a CC-BY licence is incomplete (must fail)', () => {
  const { spec, d } = setup();
  assert.match(validateSpec({ ...spec, size: null }, d).join(), /no real size/);
  assert.match(validateSpec({ ...spec, refs: [] }, d).join(), /no reference frames/);
  assert.match(validateSpec({ ...spec, refs: ['refs/gone.jpg'] }, d).join(), /not found/);
  assert.match(validateSpec({ ...spec, licence: ['CC-BY 4.0'] }, d).join(), /licence/);
});

test('glTF reader: height, triangles and bytes from the file', () => {
  const { asset } = setup(), G = readGltf(asset);
  assert.equal(G.height, 0.2); assert.equal(G.tris, 12); assert.ok(G.bytes > 0);
});

test('acceptance: every check passes -> PASS, and the asset joins the pantry the next order sheet reads', async () => {
  const S = setup(), V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.state, 'PASS', JSON.stringify(V.checks));
  assert.deepEqual(V.checks.map(c => c.name), ['licence', 'height', 'triangles', 'file', 'styleFrame', 'dailies', 'object']);
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8')), id = V.id;
  assert.equal(P.items[0].id, id); assert.match(id, /^accepted\/stations-accept-\w+\/M01-goblet\/goblet\.gltf\/v1$/);
  const rows = await loadPantry({ added: S.pantry });
  assert.ok(rows.some(r => r.id === id && r.words.includes('goblet') && r.era === 'period' && r.accepted));
  // the loop closes: a film asking for a chalice now has one
  fs.mkdirSync(path.join(S.d, 'bible'));
  fs.writeFileSync(path.join(S.d, 'bible/WORLD.md'), '## One place\n\nA kingdom.\n\n## One era\n\nLate-medieval.\n\n## One palette\n\n| Where | Y | Top | Reads |\n|---|---|---|---|\n| Hall (S2) | 1 | #574235 | x |\n');
  fs.writeFileSync(path.join(S.d, 'storyboard.json'), JSON.stringify({ shots: [{ id: 'S2', kind: 'action', set: 'throne', props: ['gold chalice'], light: '', cast: [] }] }));
  const O = await breakdown(S.d, { pantry: rows }), chalice = O.shots[0].needs.find(n => n.name === 'gold chalice');
  // an accepted asset is a candidate like any row (Kai 02/12, option B): HAVE only after this film's shot check
  assert.equal(chalice.status, 'candidate'); assert.ok(chalice.check.includes(id), 'the accepted goblet is to check');
  const { shotRecord } = await import('./stick-stations-shotfix.mjs'), { DIR } = await import('../../styles/stick-man/stations/shotcheck.mjs');
  fs.mkdirSync(path.join(S.d, DIR)); fs.writeFileSync(path.join(S.d, DIR, 'c.json'), JSON.stringify(shotRecord(O.film, chalice, id, undefined, { era: O.era, eraText: O.eraText })));
  const O2 = await breakdown(S.d, { pantry: rows });
  assert.deepEqual(O2.shots[0].needs.find(n => n.name === 'gold chalice').via, [id], 'its shot check passed');
});

test('acceptance: controls fail and never join the pantry', async () => {
  const S = setup();
  box(path.join(S.d, 'cc0/goblet/goblet.gltf'), 2.0);
  let V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.state, 'FAIL'); assert.equal(V.checks.find(c => c.name === 'height').state, 'FAIL', 'a 2 m goblet');
  box(path.join(S.d, 'cc0/goblet/goblet.gltf'), 0.2);
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), licence: 'CC-BY 4.0', pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'FAIL');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads([{ colour: 'no' }, { colour: 'no' }, 'yes']), pantry: S.pantry });
  assert.equal(V.state, 'FAIL', 'two of three judges: the wrong main colour');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads([{ size: 'no' }, { size: 'no' }, { size: 'no' }]), pantry: S.pantry });
  assert.equal(V.state, 'FAIL', 'the size is off');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no reads is never a pass');
  V = await accept(S.sf, { asset: S.asset, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no style frame with the character');
  V = await accept(S.sf, { asset: path.join(S.d, 'missing.glb'), frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.notEqual(V.state, 'PASS');
  assert.equal(fs.existsSync(S.pantry), false, 'nothing failed or unmeasured joined the pantry');
});

test('acceptance: a near licence row is not the asset\'s (review 1: wooden-goblet read goblet\'s CC0 row)', async () => {
  const S = setup(), wood = path.join(S.d, 'cc0/wooden-goblet.gltf'); box(wood, 0.2);
  box(wood, 0.21); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }, { id: 'wooden-goblet', sha256: sha(wood), licence: 'CC-BY 4.0' }]);
  let V = await accept(S.sf, { asset: wood, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'FAIL', 'its own CC-BY row');
  S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  V = await accept(S.sf, { asset: wood, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'UNMEASURED', 'no row of its own');
  fs.rmSync(path.join(S.d, 'cc0/LICENSES.json'));
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no licence at all is never a pass');
  assert.equal(fs.existsSync(S.pantry), false);
});

test('acceptance: each limit is held at its edge (review 1 mutants)', async () => {
  const S = setup(), A = S.spec.acceptance, run = (o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, ...o });
  box(S.asset, A.height.pass[0] / 100 - 0.01);
  assert.equal((await run()).checks.find(c => c.name === 'height').state, 'FAIL', 'under the low bound');
  box(S.asset, 0.2);
  const obj = async r => (await run({ reads: S.reads(r) })).checks.find(c => c.name === 'object').state;
  assert.equal(await obj([{ size: 'no' }, 'yes', 'yes']), 'PASS', 'one "no" in three is no majority');
  assert.equal(await obj([{ size: 'no' }, { size: 'no' }, 'yes']), 'FAIL', 'two "no" in three is');
  assert.equal(await obj([{ era: 'maybe' }, 'yes', 'yes']), 'UNMEASURED', 'an answer is yes, no or unsure');
  const spec = JSON.parse(fs.readFileSync(S.sf, 'utf8')); spec.budget.tris = 11; fs.writeFileSync(S.sf, JSON.stringify(spec));
  assert.equal((await run()).checks.find(c => c.name === 'triangles').state, 'FAIL', '12 triangles over a budget of 11');
});

const R = (S, o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, ...o });
const check = (V, name) => V.checks.find(c => c.name === name)?.state;
const editSpec = (S, f) => { const sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); f(sp); fs.writeFileSync(S.sf, JSON.stringify(sp)); };
const ids = async S => (await loadPantry({ added: S.pantry })).filter(r => r.id.startsWith('accepted/')).map(r => r.id);

test('pantry only grows: a failed re-run, a second asset or a second film never drops a row; one row per asset', async () => {
  const S = setup(), V = await R(S), id = V.id;
  const kept = path.resolve(ROOT, JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0].accepted), at = JSON.parse(fs.readFileSync(kept, 'utf8')).at;
  await new Promise(r => setTimeout(r, 5)); await R(S, { reads: S.reads([{ era: 'unsure' }, 'yes', 'yes']) });
  assert.equal(JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items.length, 1, 'a re-run adds no second row');
  assert.equal(JSON.parse(fs.readFileSync(kept, 'utf8')).at, at, 'the accepted verdict is never rewritten');
  const before = JSON.parse(fs.readFileSync(S.pantry, 'utf8'));
  box(S.asset, 2.0); assert.equal((await R(S)).state, 'FAIL');
  assert.deepEqual(await ids(S), [id], 'a failed re-run keeps the accepted row (its PASS verdict is kept apart)');
  box(S.asset, 0.2);
  const a2 = path.join(S.d, 'cc0/goblet/goblet2.gltf'); box(a2, 0.2);
  box(a2, 0.21); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }, { id: 'goblet2', sha256: sha(a2), licence: 'CC0 1.0' }]);
  await R(S, { asset: a2 });
  assert.equal((await ids(S)).length, 2, 'a second asset for the same sheet is a second row');
  assert.deepEqual(pantryGrows(before, JSON.parse(fs.readFileSync(S.pantry, 'utf8'))), []);
  const T = setup(); await R(T, { pantry: S.pantry, store: S.store });
  assert.equal((await ids(S)).length, 3, "another film's M01-goblet never collides");
  // controls: a removed or changed row fails the grow check
  assert.deepEqual(pantryGrows(before, { items: [] }), [`${id} removed`]);
  assert.deepEqual(pantryGrows(before, { items: [{ ...before.items[0], file: 'x' }] }), [`${id} changed`]);
});

test('pantry: a row counts only through its own PASS verdict, and what it is comes from its spec sheet', async () => {
  const S = setup(); await R(S);
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8')), row = P.items[0];
  assert.ok(passed(row, S.store));
  assert.equal(passed({ ...row, id: 'accepted/x/M09-dragon/goblet.gltf' }, S.store), null, 'a borrowed verdict under another id');
  assert.equal(passed({ ...row, file: 'other.glb' }, S.store), null, 'a verdict for another file');
  assert.equal(passed({ ...row, accepted: 'nowhere.json' }, S.store), null, 'no verdict file');
  const V = JSON.parse(fs.readFileSync(path.resolve(ROOT, row.accepted), 'utf8'));
  const bad = path.join(S.d, 'bad.json'); fs.writeFileSync(bad, JSON.stringify({ ...V, state: 'FAIL' }));
  assert.equal(passed({ ...row, accepted: path.relative(ROOT, bad) }, S.store), null, 'a verdict that is not PASS');
  fs.writeFileSync(S.pantry, JSON.stringify({ items: [{ ...row, name: 'dragon head', words: ['dragon', 'head'], era: 'any' }, row] }));
  const rows = (await loadPantry({ added: S.pantry })).filter(r => r.id === row.id);
  assert.equal(rows.length, 1, 'a duplicate row counts once');
  assert.deepEqual([rows[0].name, rows[0].era, rows[0].words.includes('dragon')], ['gold chalice', 'period', false], 'name, era and words from the sheet');
  // the tree's pantry against the base branch: test/unit/stick-stations-store.test.mjs
});

test('licence: only a row naming the file\'s sha256 counts; a flag against it, two rows that disagree, a folder name or "own" from outside fail or stay unmeasured', async () => {
  let S = setup(); const h = sha(S.asset);
  S.lic([{ id: 'goblet', sha256: h, licence: 'CC-BY 4.0' }]);
  assert.equal(check(await R(S), 'licence'), 'FAIL', 'a CC-BY row');
  assert.equal(check(await R(S, { licence: 'CC0 1.0' }), 'licence'), 'FAIL', 'the flag never overrides the row');
  S.lic([{ id: 'goblet', sha256: h, licence: 'CC0 1.0' }, { id: 'goblet', sha256: h, licence: 'CC-BY 4.0' }]);
  assert.equal(check(await R(S), 'licence'), 'FAIL', 'two rows disagree');
  S.lic([{ id: 'goblet', sha256: h }]);
  assert.equal(check(await R(S), 'licence'), 'UNMEASURED', 'a row with no licence');
  S.lic([{ id: 'goblet', licence: 'CC0 1.0' }]);
  assert.equal(check(await R(S), 'licence'), 'UNMEASURED', 'a row by name, not by the file\'s sha256 (review 3)');
  S = setup(); const sib = path.join(S.d, 'cc0/goblet/wooden-goblet.gltf'); box(sib, 0.21);
  assert.equal(check(await R(S, { asset: sib }), 'licence'), 'UNMEASURED', "the folder's row is not the file's");
  fs.rmSync(path.join(S.d, 'cc0/LICENSES.json'));
  const away = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'not-the-film-')), 'goblet.gltf'); box(away, 0.2);
  fs.writeFileSync(path.join(path.dirname(away), 'LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', sha256: sha(away), licence: 'own' }] }));
  assert.equal(check(await R(S, { asset: away }), 'licence'), 'UNMEASURED', "'own' for a file outside the film");
  const mine = path.join(S.d, 'goblet-own.gltf'); box(mine, 0.22);
  assert.equal(check(await R(S, { asset: mine, licence: 'own' }), 'licence'), 'UNMEASURED', "'own' by the flag alone (review 3)");
  fs.writeFileSync(path.join(S.d, 'LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet-own', sha256: sha(mine), licence: 'own' }] }));
  assert.equal(check(await R(S, { asset: mine }), 'licence'), 'PASS', "'own' recorded by hash for a file the film made");
  assert.equal(check(await R(S, { licence: 'CC0 1.0' }), 'licence'), 'UNMEASURED', 'a flag with no row (review 3)');
});

test('acceptance: an incomplete sheet or one missing its height or budget never passes', async () => {
  let S = setup(); editSpec(S, sp => { sp.size = null; });
  let V = await R(S); assert.equal(V.state, 'FAIL'); assert.equal(check(V, 'spec'), 'FAIL');
  S = setup(); editSpec(S, sp => { sp.acceptance.height = null; });
  V = await R(S); assert.equal(check(V, 'height'), 'UNMEASURED'); assert.notEqual(V.state, 'PASS');
  S = setup(); editSpec(S, sp => { sp.budget = null; });
  V = await R(S); assert.notEqual(V.state, 'PASS'); assert.ok(['budget', 'spec'].some(n => check(V, n)));
  assert.equal(fs.existsSync(S.pantry), false);
});

test('acceptance: height, triangles and file size are held at both edges', async () => {
  const S = setup(), [lo, hi] = S.spec.acceptance.height.pass;
  for (const [h, want] of [[lo / 100, 'PASS'], [lo / 100 - 0.001, 'FAIL'], [hi / 100, 'PASS'], [hi / 100 + 0.001, 'FAIL'], [hi / 100 * 1.1, 'FAIL']]) {
    box(S.asset, h); assert.equal(check(await R(S), 'height'), want, `height ${h}`);
  }
  editSpec(S, sp => { sp.acceptance.height.pass = [25, 30]; });
  box(S.asset, 0.25); assert.equal(check(await R(S), 'height'), 'PASS', 'exactly at the low edge (25 cm)');
  editSpec(S, sp => { sp.acceptance.height.pass = [lo, hi]; });
  box(S.asset, 0.2); const bytes = fs.statSync(S.asset).size;
  editSpec(S, sp => { sp.budget.tris = 12; sp.budget.fileKB = bytes / 1024; });
  let V = await R(S); assert.equal(check(V, 'triangles'), 'PASS'); assert.equal(check(V, 'file'), 'PASS', 'at the limits');
  editSpec(S, sp => { sp.budget.fileKB = bytes / 1024 / 2; });
  assert.equal(check(await R(S), 'file'), 'FAIL', 'twice the file budget');
});

test('right object: each question by majority of distinct judges, unsure is never a pass', async () => {
  const S = setup();
  assert.equal(check(await R(S, { reads: S.reads(['yes', 'yes']) }), 'object'), 'UNMEASURED', 'fewer reads than judges');
  assert.equal(check(await R(S, { reads: S.reads([{ colour: 'unsure' }, { colour: 'unsure' }, 'yes']) }), 'object'), 'UNMEASURED', 'no majority either way');
  assert.equal(check(await R(S, { reads: S.reads([{ colour: 'no' }, { colour: 'unsure' }, 'yes']) }), 'object'), 'UNMEASURED', 'one no, one unsure, one yes');
  assert.equal(check(await R(S, { reads: S.reads([{ colour: 'no' }, { pattern: 'no' }, 'yes']) }), 'object'), 'PASS', 'one no on two different questions is no majority on either');
  assert.equal(check(await R(S, { reads: S.reads([{ era: 'no' }, { era: 'no' }, { era: 'no' }]) }), 'object'), 'FAIL', 'out of its time');
  const V = await R(S, { reads: S.reads([{ object: 'no', pattern: 'no' }, { object: 'no', pattern: 'no' }, 'yes']) }), c = V.checks.find(x => x.name === 'object');
  assert.equal(c.state, 'PASS', 'object and pattern are advisory until they agree with Kai (the hall pendulum)');
  assert.deepEqual(c.value.advisory, ['object', 'pattern'], 'and recorded in the verdict');
  const r = S.reads(['yes', 'yes', 'yes']), J = JSON.parse(fs.readFileSync(r, 'utf8')); delete J.reads[0].answers.era; fs.writeFileSync(r, JSON.stringify(J));
  assert.equal(check(await R(S, { reads: r }), 'object'), 'UNMEASURED', 'a read missing a question is not a read');
});

test('fits rows and look measures: nothing to read is UNMEASURED, a blocked row or a measure over its limit fails', async () => {
  const S = setup(); editSpec(S, sp => { sp.acceptance.fits = { need: 'hand rows' }; sp.acceptance.measures = [{ name: 'm', pass: '<= 5' }]; });
  const mf = v => { const f = path.join(S.d, `m${v}.json`); fs.writeFileSync(f, JSON.stringify({ m: v })); return f; };
  const h = sha(S.asset), row = (n, verdict, s = h) => ({ kind: 'hand', pair: `hand|${n}`, verdict, sha256: s });
  const compat = [row('lantern', 'blocked'), row('balloon', 'pass'), row('cup', 'pass'), row('cup', 'blocked'), row('tin', 'pass', 'f'.repeat(64))];
  assert.equal(check(await R(S, { fitsName: 'nosuchprop', measures: mf(5), compat }), 'fits'), 'UNMEASURED');
  assert.equal(check(await R(S, { fitsName: 'lantern', measures: mf(5), compat }), 'fits'), 'FAIL', 'hand|lantern is blocked');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(5), compat }), 'fits'), 'PASS');
  assert.equal(check(await R(S, { fitsName: 'cup', measures: mf(5), compat }), 'fits'), 'FAIL', 'one blocked row of two (every, not some)');
  assert.equal(check(await R(S, { fitsName: 'tin', measures: mf(5), compat }), 'fits'), 'UNMEASURED', 'rows measured on another file');
  assert.equal(check(await R(S, { fitsName: 'lantern', measures: mf(5) }), 'fits'), 'UNMEASURED', "the kit's hand|lantern rows are not this file's");
  assert.equal(check(await R(S, { fitsName: 'balloon', compat }), 'm'), 'UNMEASURED', 'no measures file');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(6), compat }), 'm'), 'FAIL');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(5), compat }), 'm'), 'PASS');
});

// review 1 of #265: the picture a read names, the colour box, the width and the advisory look, each through accept
test('right object reads may name a dailies still; a picture neither the frame nor a still is never counted', async () => {
  const S = setup(), still = path.join(S.dailies, 'still-0.png'), o = { dailies: S.dailies, store: S.store };
  const V = await R(S, { ...o, reads: S.reads(['yes', 'yes', 'yes'], { frameSha256: sha(still) }) });
  assert.equal(check(V, 'object'), 'PASS', 'reads of the dailies still');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0];
  assert.ok(passed(row, S.store), 'and the kept row counts from them');
  const T = setup(), other = path.join(T.d, 'other.png'); png(other, 72, 128, 33);
  assert.equal(check(await R(T, { dailies: T.dailies, reads: T.reads(['yes', 'yes', 'yes'], { frameSha256: sha(other) }) }), 'object'), 'UNMEASURED', 'a picture accept was not given');
});

const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
test('colour box: the dailies against the reference, and a sheet with a box needs the colour row', { skip: !ffmpeg && 'no ffmpeg' }, async () => {
  const S = setup(), make = (f, c) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${c}:s=96x128`, '-frames:v', '1', f]);
  make(S.ref, '0x1a2a8a'); editSpec(S, sp => { sp.acceptance.object.colourBox = [0, 0, 60, 60]; });
  const still = path.join(S.dailies, 'still-0.png'), run = () => R(S, { dailies: S.dailies, store: S.store, reads: S.reads(['yes', 'yes', 'yes'], { refSha256: sha(S.ref) }) });
  make(still, '0xc89020'); assert.equal(check(await run(), 'colour'), 'FAIL', 'a gold asset for a blue box');
  make(still, '0x2030a0'); const V = await run(); assert.equal(check(V, 'colour'), 'PASS'); assert.equal(V.state, 'PASS');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted), K = JSON.parse(fs.readFileSync(vf, 'utf8'));
  K.checks = K.checks.filter(c => c.name !== 'colour'); fs.writeFileSync(vf, JSON.stringify(K));
  assert.equal(passed({ ...row, sha256: sha(vf) }, S.store), null, 'a kept verdict without the colour row its sheet asks for');
});

test('review 3 of #265: evidence is words, and a sheet without the right-object check is not a sheet', async () => {
  const S = setup();
  for (const e of [{}, 123456789, [1, 2, 3, 4, 5], '........', '12345678 90']) {
    const ev = Object.fromEntries(['object', 'colour', 'pattern', 'size', 'era'].map(q => [q, e]));
    assert.equal(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { evidence: ev }) }), 'object'), 'UNMEASURED', JSON.stringify(e)); }
  const sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); sp.acceptance.object.refs = [];
  assert.ok(validateSpec(sp).some(b => /right-object/.test(b)), 'no references to judge against');
  delete sp.acceptance.object; assert.ok(validateSpec(sp).some(b => /right-object/.test(b)), 'no right-object block');
});

test('review 2 of #265: a reads file is data: malformed is no reads, a read without evidence is no read', async () => {
  const S = setup(), f = path.join(S.d, 'r.json');
  for (const bad of ['{"reads":[null,1]}', '{"reads":{"a":1}}', 'not json']) { fs.writeFileSync(f, bad); const V = await R(S, { reads: f });
    assert.equal(check(V, 'object'), 'UNMEASURED', bad); assert.ok(Array.isArray(V.reads)); }
  assert.equal(check(await R(S, { reads: path.join(S.d, 'missing.json') }), 'object'), 'UNMEASURED', 'a missing file');
  assert.equal(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { evidence: undefined }) }), 'object'), 'UNMEASURED', 'answers with no evidence');
  assert.equal(check(await R(S, { reads: S.reads(['yes', 'yes', 'yes'], { evidence: { object: 'x' } }) }), 'object'), 'UNMEASURED', 'evidence for one question only');
});

test('width: a flat piece at half its width fails, though its thickness passes', async () => {
  const S = setup(); editSpec(S, sp => { sp.acceptance.height = { pass: [0.8, 3.8] }; sp.acceptance.width = { pass: [144, 500] }; });
  box(S.asset, 0.02, 1.2); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  let V = await R(S); assert.equal(check(V, 'height'), 'PASS'); assert.equal(check(V, 'width'), 'PASS', '240 cm');
  box(S.asset, 0.02, 0.6); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  V = await R(S); assert.equal(check(V, 'height'), 'PASS'); assert.equal(check(V, 'width'), 'FAIL', '120 cm: the rug at half size');
  box(S.asset, 0.02, 2.6); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  assert.equal(check(await R(S), 'width'), 'FAIL', '520 cm: the rug at over twice its size');
  box(S.asset, 0.02, 1.2, 0.3); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  assert.equal(check(await R(S), 'width'), 'FAIL', '240 x 60 cm: the narrower side is the width');
});

test('fits the look is advisory: a malformed look file or one anchor never crashes or decides the verdict', async () => {
  const S = setup(), f = path.join(S.d, 'look.json'); fs.writeFileSync(f, JSON.stringify({ vsPass: 'abc', vsWorse: {} }));
  const V = await R(S, { look: f }); assert.equal(V.state, 'PASS'); assert.equal(V.advisory.look.state, 'UNMEASURED');
  fs.writeFileSync(f, JSON.stringify({ vsPass: [{ vote: 'anchor' }, { vote: 'anchor' }], vsWorse: [{ vote: 'anchor' }] }));
  const W = await R(S, { look: f }); assert.equal(W.state, 'PASS', 'a look FAIL never fails the verdict'); assert.equal(W.advisory.look.state, 'FAIL');
  fs.writeFileSync(f, 'not json'); assert.equal((await R(S, { look: f })).state, 'PASS');
  assert.equal((await R(S, { judge: 0, lookAnchors: [S.frame] })).state, 'PASS', 'one anchor is ignored');
});
