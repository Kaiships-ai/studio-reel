// Station 5, the spec sheet (styles/stick-man/stations/spec.mjs) and the acceptance runner (stations/accept.mjs),
// STANDARD.md §5: a sheet carries refs, a real size, the bible's palette, a kit budget, a licence and a blind target; an
// asset passes only when every check passed, and only then joins the pantry, where the next order sheet finds it.
// Controls that must fail: the asset at 2 m, a CC-BY licence, a blind read under the floor, no blind reads at all
// (UNMEASURED, never a pass), and a sheet with no size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { specOf, validateSpec, sizeOf, BUDGET } = await import('../../styles/stick-man/stations/spec.mjs');
const { accept, readGltf } = await import('../../styles/stick-man/stations/accept.mjs');
const { breakdown } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { loadPantry, acceptedId, pantryGrows, passed } = await import('../../styles/stick-man/stations/pantry.mjs');
const { SIZE_TOL } = await import('../../styles/stick-man/kit/props/sizes.js');
const { ROOT } = await import('../../styles/stick-man/stations/lib.mjs');

// a box glTF, h metres tall, 12 triangles, its buffer inline
function box(file, h, w = 0.08) {
  const p = new Float32Array([-w, 0, -w, w, 0, -w, w, h, -w, -w, h, -w, -w, 0, w, w, 0, w, w, h, w, -w, h, w]);
  const ix = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2]);
  const buf = Buffer.concat([Buffer.from(p.buffer), Buffer.from(ix.buffer)]);
  fs.writeFileSync(file, JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: buf.length, uri: `data:application/octet-stream;base64,${buf.toString('base64')}` }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 96, byteLength: 72 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [-w, 0, -w], max: [w, h, w] }, { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' }] }));
}
function setup() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stations-accept-'));
  for (const s of ['specs', 'refs', 'cc0/goblet']) fs.mkdirSync(path.join(d, s), { recursive: true });
  fs.writeFileSync(path.join(d, 'refs/S2_m.jpg'), 'ref'); fs.writeFileSync(path.join(d, 'frame.jpg'), 'frame');
  fs.writeFileSync(path.join(d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC0 1.0', source_url: 'https://example.invalid/goblet' }] }));
  box(path.join(d, 'cc0/goblet/goblet.gltf'), 0.2);
  const line = { id: 'M01-goblet', cat: 'prop', name: 'gold chalice', key: 'goblet', status: 'missing', reason: 'nothing', shots: ['S2'], detail: ['on the arm'], hero: false };
  const ctx = { filmDir: d, era: 'period', storyboard: { shots: [{ id: 'S2', size: 'MCU', light: 'soft frontal', cast: ['king (red robe)'], panels: ['shots/S2_m.jpg'] }] },
    bible: { place: 'A kingdom. Everything is drawn as a clean 2D cartoon painting.', rules: 'Rules: gold.', palette: [{ where: 'Hall (S2)', shots: ['S2'], colours: ['#574235'] }] } };
  const spec = specOf(line, ctx), sf = path.join(d, 'specs/M01-goblet.json'); fs.writeFileSync(sf, JSON.stringify(spec));
  const reads = s => { const f = path.join(d, `blind-${s.join('-')}.json`); fs.writeFileSync(f, JSON.stringify({ reads: s.map((score, i) => ({ judge: i + 1, score })) })); return f; };
  return { d, spec, sf, reads, pantry: path.join(d, 'pantry.json'), asset: path.join(d, 'cc0/goblet/goblet.gltf'), frame: path.join(d, 'frame.jpg') };
}

test('spec sheet: refs, real size, palette, budget, licence, blind target', () => {
  const { spec, d } = setup();
  assert.deepEqual(validateSpec(spec, d), []);
  assert.deepEqual(spec.refs, ['refs/S2_m.jpg']);
  assert.deepEqual(spec.size.cm, [14, 25]); assert.equal(spec.size.tol, SIZE_TOL);
  assert.deepEqual(spec.acceptance.height.pass, [+(14 / SIZE_TOL).toFixed(1), +(25 * SIZE_TOL).toFixed(1)]);
  assert.equal(spec.budget.tris, BUDGET.small); assert.equal(spec.budget.fileKB, 400);
  assert.deepEqual(spec.licence, ['CC0 1.0', 'own']);
  assert.equal(spec.acceptance.styleFrame.with, 'king');
  assert.equal(spec.style.palette[0].colours[0], '#574235');
  assert.equal(sizeOf('gold dragon head').kind, 'dragon head', 'the longest kind wins');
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
  const S = setup(), V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 6, 7]), pantry: S.pantry });
  assert.equal(V.state, 'PASS', JSON.stringify(V.checks));
  assert.deepEqual(V.checks.map(c => c.name), ['licence', 'height', 'triangles', 'file', 'styleFrame', 'blind']);
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8')), id = acceptedId(V.spec, V.asset);
  assert.equal(P.items[0].id, id); assert.match(id, /^accepted\/stations-accept-\w+\/M01-goblet\/goblet\.gltf$/);
  const rows = await loadPantry({ added: S.pantry });
  assert.ok(rows.some(r => r.id === id && r.words.includes('goblet') && r.era === 'period' && r.accepted));
  // the loop closes: a film asking for a chalice now has one
  fs.mkdirSync(path.join(S.d, 'bible'));
  fs.writeFileSync(path.join(S.d, 'bible/WORLD.md'), '## One place\n\nA kingdom.\n\n## One era\n\nLate-medieval.\n\n## One palette\n\n| Where | Y | Top | Reads |\n|---|---|---|---|\n| Hall (S2) | 1 | #574235 | x |\n');
  fs.writeFileSync(path.join(S.d, 'storyboard.json'), JSON.stringify({ shots: [{ id: 'S2', kind: 'action', set: 'throne', props: ['gold chalice'], light: '', cast: [] }] }));
  const O = await breakdown(S.d, { pantry: rows });
  assert.equal(O.shots[0].needs.find(n => n.name === 'gold chalice').status, 'have');
});

test('acceptance: controls fail and never join the pantry', async () => {
  const S = setup();
  box(path.join(S.d, 'cc0/goblet/goblet.gltf'), 2.0);
  let V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.equal(V.state, 'FAIL'); assert.equal(V.checks.find(c => c.name === 'height').state, 'FAIL', 'a 2 m goblet');
  box(path.join(S.d, 'cc0/goblet/goblet.gltf'), 0.2);
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), licence: 'CC-BY 4.0', pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'FAIL');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([9, 9, 3]), pantry: S.pantry });
  assert.equal(V.state, 'FAIL', 'mean 7 but one read under target - 2');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([5, 5, 6]), pantry: S.pantry });
  assert.equal(V.state, 'FAIL', 'mean under the target');
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no blind reads is never a pass');
  V = await accept(S.sf, { asset: S.asset, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no style frame with the character');
  V = await accept(S.sf, { asset: path.join(S.d, 'missing.glb'), frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.notEqual(V.state, 'PASS');
  assert.equal(fs.existsSync(S.pantry), false, 'nothing failed or unmeasured joined the pantry');
});

test('acceptance: a near licence row is not the asset\'s (review 1: wooden-goblet read goblet\'s CC0 row)', async () => {
  const S = setup(), wood = path.join(S.d, 'cc0/wooden-goblet.gltf'); box(wood, 0.2);
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC0 1.0' }, { id: 'wooden-goblet', licence: 'CC-BY 4.0' }] }));
  let V = await accept(S.sf, { asset: wood, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'FAIL', 'its own CC-BY row');
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC0 1.0' }] }));
  V = await accept(S.sf, { asset: wood, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.equal(V.checks.find(c => c.name === 'licence').state, 'UNMEASURED', 'no row of its own');
  fs.rmSync(path.join(S.d, 'cc0/LICENSES.json'));
  V = await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  assert.equal(V.state, 'UNMEASURED', 'no licence at all is never a pass');
  assert.equal(fs.existsSync(S.pantry), false);
});

test('acceptance: each limit is held at its edge (review 1 mutants)', async () => {
  const S = setup(), A = S.spec.acceptance, run = (o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry, ...o });
  box(S.asset, A.height.pass[0] / 100 - 0.01);
  assert.equal((await run()).checks.find(c => c.name === 'height').state, 'FAIL', 'under the low bound');
  box(S.asset, 0.2);
  const t = A.blind.target, at = [t, t, t];
  assert.equal((await run({ blind: S.reads(at) })).checks.find(c => c.name === 'blind').state, 'PASS', 'a mean at the target passes');
  assert.equal((await run({ blind: S.reads([99, 99, 99]) })).checks.find(c => c.name === 'blind').state, 'UNMEASURED', 'a read is 1-10');
  const spec = JSON.parse(fs.readFileSync(S.sf, 'utf8')); spec.budget.tris = 11; fs.writeFileSync(S.sf, JSON.stringify(spec));
  assert.equal((await run()).checks.find(c => c.name === 'triangles').state, 'FAIL', '12 triangles over a budget of 11');
});

const R = (S, o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry, ...o });
const check = (V, name) => V.checks.find(c => c.name === name)?.state;
const editSpec = (S, f) => { const sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); f(sp); fs.writeFileSync(S.sf, JSON.stringify(sp)); };
const ids = async S => (await loadPantry({ added: S.pantry })).filter(r => r.id.startsWith('accepted/')).map(r => r.id);

test('pantry only grows: a failed re-run, a second asset or a second film never drops a row; one row per asset', async () => {
  const S = setup(), V = await R(S), id = acceptedId(V.spec, V.asset);
  const kept = path.resolve(ROOT, JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0].accepted), at = JSON.parse(fs.readFileSync(kept, 'utf8')).at;
  await new Promise(r => setTimeout(r, 5)); await R(S, { blind: S.reads([9, 9, 9]) });
  assert.equal(JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items.length, 1, 'a re-run adds no second row');
  assert.equal(JSON.parse(fs.readFileSync(kept, 'utf8')).at, at, 'the accepted verdict is never rewritten');
  const before = JSON.parse(fs.readFileSync(S.pantry, 'utf8'));
  box(S.asset, 2.0); assert.equal((await R(S)).state, 'FAIL');
  assert.deepEqual(await ids(S), [id], 'a failed re-run keeps the accepted row (its PASS verdict is kept apart)');
  box(S.asset, 0.2);
  const a2 = path.join(S.d, 'cc0/goblet/goblet2.gltf'); box(a2, 0.2);
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC0 1.0' }, { id: 'goblet2', licence: 'CC0 1.0' }] }));
  await R(S, { asset: a2 });
  assert.equal((await ids(S)).length, 2, 'a second asset for the same sheet is a second row');
  assert.deepEqual(pantryGrows(before, JSON.parse(fs.readFileSync(S.pantry, 'utf8'))), []);
  const T = setup(); await R(T, { pantry: S.pantry });
  assert.equal((await ids(S)).length, 3, "another film's M01-goblet never collides");
  // controls: a removed or changed row fails the grow check
  assert.deepEqual(pantryGrows(before, { items: [] }), [`${id} removed`]);
  assert.deepEqual(pantryGrows(before, { items: [{ ...before.items[0], file: 'x' }] }), [`${id} changed`]);
});

test('pantry: a row counts only through its own PASS verdict, and what it is comes from its spec sheet', async () => {
  const S = setup(); await R(S);
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8')), row = P.items[0];
  assert.ok(passed(row));
  assert.equal(passed({ ...row, id: 'accepted/x/M09-dragon/goblet.gltf' }), null, 'a borrowed verdict under another id');
  assert.equal(passed({ ...row, file: 'other.glb' }), null, 'a verdict for another file');
  assert.equal(passed({ ...row, accepted: 'nowhere.json' }), null, 'no verdict file');
  const V = JSON.parse(fs.readFileSync(path.resolve(ROOT, row.accepted), 'utf8'));
  const bad = path.join(S.d, 'bad.json'); fs.writeFileSync(bad, JSON.stringify({ ...V, state: 'FAIL' }));
  assert.equal(passed({ ...row, accepted: path.relative(ROOT, bad) }), null, 'a verdict that is not PASS');
  fs.writeFileSync(S.pantry, JSON.stringify({ items: [{ ...row, name: 'dragon head', words: ['dragon', 'head'], era: 'any' }, row] }));
  const rows = (await loadPantry({ added: S.pantry })).filter(r => r.id === row.id);
  assert.equal(rows.length, 1, 'a duplicate row counts once');
  assert.deepEqual([rows[0].name, rows[0].era, rows[0].words.includes('dragon')], ['gold chalice', 'period', false], 'name, era and words from the sheet');
  // the tree's pantry keeps every row the base branch has
  const rel = 'styles/stick-man/stations/pantry.json', base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  const { spawnSync } = await import('node:child_process'), g = spawnSync('git', ['show', `${base}:${rel}`], { cwd: ROOT, encoding: 'utf8' });
  const tree = fs.existsSync(path.join(ROOT, rel)) ? JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) : { items: [] };
  if (g.status === 0) assert.deepEqual(pantryGrows(JSON.parse(g.stdout), tree), [], `${rel} lost or changed rows against ${base}`);
});

test('licence: the recorded row wins; a flag against it, two rows that disagree, a folder name or "own" from outside fail or stay unmeasured', async () => {
  let S = setup();
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC-BY 4.0' }] }));
  assert.equal(check(await R(S), 'licence'), 'FAIL', 'a CC-BY row');
  assert.equal(check(await R(S, { licence: 'CC0 1.0' }), 'licence'), 'FAIL', 'the flag never overrides the row');
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet', licence: 'CC0 1.0' }, { id: 'goblet', licence: 'CC-BY 4.0' }] }));
  assert.equal(check(await R(S), 'licence'), 'FAIL', 'two rows disagree');
  fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), JSON.stringify({ items: [{ id: 'goblet' }] }));
  assert.equal(check(await R(S), 'licence'), 'UNMEASURED', 'a row with no licence');
  S = setup(); const sib = path.join(S.d, 'cc0/goblet/wooden-goblet.gltf'); box(sib, 0.2);
  assert.equal(check(await R(S, { asset: sib }), 'licence'), 'UNMEASURED', "the folder's row is not the file's");
  fs.rmSync(path.join(S.d, 'cc0/LICENSES.json'));
  const away = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'not-the-film-')), 'goblet.gltf'); box(away, 0.2);
  assert.equal(check(await R(S, { asset: away, licence: 'own' }), 'licence'), 'UNMEASURED', "'own' for a file outside the film");
  const mine = path.join(S.d, 'specs/../goblet-own.gltf'); box(mine, 0.2);
  assert.equal(check(await R(S, { asset: mine, licence: 'own' }), 'licence'), 'PASS', "'own' for a file the film made");
  assert.equal(check(await R(S, { licence: 'CC0 1.0' }), 'licence'), 'PASS', 'a flag with no row');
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

test('blind read: every judge reads 1-10, the lowest read is held', async () => {
  const S = setup(), t = S.spec.acceptance.blind.target;
  assert.equal(check(await R(S, { blind: S.reads([0, 10, 10]) }), 'blind'), 'UNMEASURED', 'a read of 0 is not a read');
  assert.equal(check(await R(S, { blind: S.reads([7, 7]) }), 'blind'), 'UNMEASURED', 'fewer reads than judges');
  assert.equal(check(await R(S, { blind: S.reads([10, 10, t - 3]) }), 'blind'), 'FAIL', 'one read 3 under the target');
  assert.equal(check(await R(S, { blind: S.reads([10, 10, t - 2]) }), 'blind'), 'PASS', 'one read 2 under the target');
});

test('fits rows and look measures: nothing to read is UNMEASURED, a blocked row or a measure over its limit fails', async () => {
  const S = setup(); editSpec(S, sp => { sp.acceptance.fits = { need: 'hand rows' }; sp.acceptance.measures = [{ name: 'm', pass: '<= 5' }]; });
  const mf = v => { const f = path.join(S.d, `m${v}.json`); fs.writeFileSync(f, JSON.stringify({ m: v })); return f; };
  assert.equal(check(await R(S, { fitsName: 'nosuchprop', measures: mf(5) }), 'fits'), 'UNMEASURED');
  assert.equal(check(await R(S, { fitsName: 'lantern', measures: mf(5) }), 'fits'), 'FAIL', 'hand|lantern is blocked');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(5) }), 'fits'), 'PASS');
  assert.equal(check(await R(S, { fitsName: 'balloon' }), 'm'), 'UNMEASURED', 'no measures file');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(6) }), 'm'), 'FAIL');
  assert.equal(check(await R(S, { fitsName: 'balloon', measures: mf(5) }), 'm'), 'PASS');
});
