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
const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { SIZE_TOL } = await import('../../styles/stick-man/kit/props/sizes.js');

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
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8'));
  assert.equal(P.items[0].id, 'accepted/M01-goblet'); assert.equal(P.items[0].era, 'period');
  const rows = await loadPantry({ added: S.pantry });
  assert.ok(rows.some(r => r.id === 'accepted/M01-goblet' && r.words.includes('goblet') && r.accepted));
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

test('pantry only grows: accept never removes a row, a row counts only with its PASS verdict, a removed or changed row fails', async () => {
  const { pantryGrows, passed } = await import('../../styles/stick-man/stations/pantry.mjs');
  const S = setup(); await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([7, 7, 7]), pantry: S.pantry });
  const before = JSON.parse(fs.readFileSync(S.pantry, 'utf8'));
  await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([8, 8, 8]), pantry: S.pantry });
  assert.deepEqual(pantryGrows(before, JSON.parse(fs.readFileSync(S.pantry, 'utf8'))), [], 'a re-run keeps the row');
  assert.ok(passed(before.items[0]));
  // a hand-added row with no verdict, or a verdict that is not PASS, is not the pantry
  const P = JSON.parse(fs.readFileSync(S.pantry, 'utf8'));
  P.items.push({ ...P.items[0], id: 'accepted/fake', accepted: 'nowhere.verdict.json' }); fs.writeFileSync(S.pantry, JSON.stringify(P));
  let rows = await loadPantry({ added: S.pantry });
  assert.ok(rows.some(r => r.id === 'accepted/M01-goblet')); assert.ok(!rows.some(r => r.id === 'accepted/fake'));
  await accept(S.sf, { asset: S.asset, frame: S.frame, blind: S.reads([2, 2, 2]), pantry: S.pantry });   // the verdict file now says FAIL
  rows = await loadPantry({ added: S.pantry });
  assert.ok(!rows.some(r => r.id === 'accepted/M01-goblet'), 'its verdict failed since');
  // controls: a removed or changed row
  assert.deepEqual(pantryGrows(before, { items: [] }), ['accepted/M01-goblet removed']);
  assert.deepEqual(pantryGrows(before, { items: [{ ...before.items[0], era: 'modern' }] }), ['accepted/M01-goblet changed']);
  // the tree's pantry keeps every row the base branch has
  const rel = 'styles/stick-man/stations/pantry.json', cwd = path.resolve(import.meta.dirname, '../..');
  const base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  const { spawnSync } = await import('node:child_process'), g = spawnSync('git', ['show', `${base}:${rel}`], { cwd, encoding: 'utf8' });
  const tree = fs.existsSync(path.join(cwd, rel)) ? JSON.parse(fs.readFileSync(path.join(cwd, rel), 'utf8')) : { items: [] };
  if (g.status === 0) assert.deepEqual(pantryGrows(JSON.parse(g.stdout), tree), [], `${rel} lost or changed rows against ${base}`);
});
