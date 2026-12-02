// Station 5's own faults, found by the decisive experiment (sp-experiment 02/12: 15 props, all passed assetdoctor, 14 read
// "right object" on close-ups, acceptance passed 0): (1) the triangle budget had two copies that disagreed (the sheet 800
// for a small prop, assetdoctor and the skill 6000), (2) a small prop is ~10 px on the wide dailies, so its colour went
// unmeasured and the judges unsure, (3) a code-built prop had no file to accept. Each fix is held here, with a control
// that must fail. Fixtures (test/fixtures/accept-close/): the experiment's code-built watch and doormat close-ups as
// dailies.mjs renders them (reel.js view=close), the watch's wide strip, and swatches of the reference boxes' hue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { BUDGET: SHEET, BUDGET_FILE } = await import('../../styles/stick-man/stations/spec.mjs');
const { accept: acceptAt, builtAsset } = await import('../../styles/stick-man/stations/accept.mjs');
const { askObject, objectPrompt, colourCheck } = await import('../../styles/stick-man/stations/judge.mjs');
const { loadPantry, passed, builtMeasures } = await import('../../styles/stick-man/stations/pantry.mjs');
const { BUDGET } = await import('../../styles/stick-man/tools/gates/lib/propmeasure.mjs');
const { FILES, looserOf, ledgerFaults, relock, current } = await import('../../styles/stick-man/tools/gates/ledger.mjs');
const { BUILT } = await import('../../styles/stick-man/kit/props/built.js');
const { setup, sha } = await import('./stick-stations-fixture.mjs');
const { ROOT } = await import('../../styles/stick-man/stations/lib.mjs');

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), FX = path.join(REPO, 'test/fixtures/accept-close');
// colour is measured with ffmpeg (judge.mjs topHue); the checks runner has none, as in stick-stations-judge.test.mjs
const FF = spawnSync('ffmpeg', ['-version']).status === 0 ? {} : { skip: 'no ffmpeg' };
const fx = f => path.join(FX, f), read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const accept = (S, o) => acceptAt(S.sf, { dailies: S.dailies, store: S.store, pantry: S.pantry, frame: S.frame, ...o });
const hueTurned = (src, deg) => { const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acceptfix-')), path.basename(src));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `hue=h=${deg}`, out]); assert.equal(r.status, 0, String(r.stderr)); return out; };

test('one budget: the sheet, assetdoctor, the importer and the skill read props.limits.json; the ledger pins it', () => {
  const L = JSON.parse(fs.readFileSync(BUDGET_FILE, 'utf8'));
  assert.equal(path.relative(REPO, BUDGET_FILE), 'styles/stick-man/tools/gates/props.limits.json');
  assert.equal(SHEET.tris, L.propTris); assert.equal(BUDGET.propTris, L.propTris); assert.equal(SHEET.fileKB * 1024, L.fileBytes); assert.equal(BUDGET.fileBytes, L.fileBytes);
  // a small prop's sheet carries the same number the doctor holds it to (the experiment's sheet said 800, the doctor 6000)
  const { spec } = setup(); assert.equal(spec.size.cm[1] <= 60, true, 'the fixture is a small prop'); assert.equal(spec.budget.tris, BUDGET.propTris);
  // the importer: its decimation targets come from the file, no number of its own
  const py = read('styles/stick-man/tools/run/import_props.py'), fn = py.slice(py.indexOf('def budget('), py.indexOf('\n\n', py.indexOf('def budget(')));
  assert.match(py, /'gates', 'props\.limits\.json'/); assert.doesNotMatch(fn, /\b\d{3,}\b/, 'budget() holds no number');
  // the skill names the file and repeats no triangle number
  const skill = read('.claude/skills/make-prop/SKILL.md');
  assert.match(skill, /tools\/gates\/props\.limits\.json/); assert.doesNotMatch(skill, /\b(800|3000|5000|6000)\b/);
  // the ledger: the file is pinned, raising a triangle or byte budget loosens it
  assert.ok(FILES.includes('styles/stick-man/tools/gates/props.limits.json'));
  for (const k of ['propTris', 'fileBytes', 'totalBytes', 'shelfTris', 'decimate/small']) assert.equal(looserOf(`props.limits.json#/${k}`), 'higher', k);
});

test('one budget: control, a raised propTris without Kai\'s row fails the ledger; a lowered one passes', () => {
  const cur = current(), lock = relock(cur), id = 'props.limits.json#/propTris';
  assert.equal(cur[id], 6000);
  assert.deepEqual(ledgerFaults(lock, { ...cur, [id]: 6001 }, []).map(f => f.limit), [id]);
  assert.deepEqual(ledgerFaults(lock, { ...cur, [id]: 5999 }, []), []);
});

test('close-up: the colour reads on the close-up, the watch and doormat pass; the wide strip was unmeasured', FF, () => {
  assert.equal(colourCheck(fx('watch-ref.png'), [0, 0, 64, 64], fx('watch-close.jpg')).state, 'PASS');
  assert.equal(colourCheck(fx('doormat-ref.png'), [0, 0, 64, 64], fx('doormat-close.jpg')).state, 'PASS');
  const wide = colourCheck(fx('watch-ref.png'), [0, 0, 64, 64], fx('watch-wide.jpg'));
  assert.equal(wide.state, 'UNMEASURED', 'the 9 cm watch on the wide frame: the experiment\'s fault'); assert.ok(wide.value.got.share < 0.5);
});

test('close-up: control, a wrong-colour close-up fails (hue turned 180 degrees)', FF, () => {
  for (const [ref, close] of [['watch-ref.png', 'watch-close.jpg'], ['doormat-ref.png', 'doormat-close.jpg']]) {
    const c = colourCheck(fx(ref), [0, 0, 64, 64], hueTurned(fx(close), 180)); assert.equal(c.state, 'FAIL', `${close}: ${JSON.stringify(c.value)}`); }
});

test('close-up: the judges see R, the close-up X and the wide W; object questions on X, size on W; each read names both', async () => {
  const { spec } = setup(), seen = [], yes = { evidence: 'what the judge saw there', answer: 'yes' };
  const ask = async content => { seen.push(content.filter(c => c.type === 'image').length); return Object.fromEntries(['object', 'colour', 'pattern', 'size', 'era'].map(q => [q, yes])); };
  const reads = await askObject(spec, fx('watch-ref.png'), fx('watch-wide.jpg'), 3, ask, fx('watch-close.jpg'));
  assert.deepEqual(seen, [3, 3, 3]);
  for (const r of reads) { assert.equal(r.frameSha256, sha(fx('watch-close.jpg'))); assert.equal(r.wideSha256, sha(fx('watch-wide.jpg'))); }
  assert.match(objectPrompt(spec, { close: true }), /answer size from W/); assert.match(objectPrompt(spec, { close: true }), /size: in W/);
  // without a close-up, one picture as before, and no W
  seen.length = 0; const old = await askObject(spec, fx('watch-ref.png'), fx('watch-wide.jpg'), 1, ask);
  assert.deepEqual(seen, [2]); assert.equal(old[0].wideSha256, undefined); assert.doesNotMatch(objectPrompt(spec), /Image W/);
});

test('close-up: accept reads close.jpg from the dailies for the colour; a wrong-colour close-up fails it', FF, async () => {
  const S = setup(), sheet = JSON.parse(fs.readFileSync(S.sf, 'utf8'));
  fs.copyFileSync(fx('watch-ref.png'), S.ref); sheet.acceptance.object.colourBox = [0, 0, 64, 64]; fs.writeFileSync(S.sf, JSON.stringify(sheet));
  fs.copyFileSync(fx('watch-wide.jpg'), path.join(S.dailies, 'strip.jpg')); fs.copyFileSync(fx('watch-close.jpg'), path.join(S.dailies, 'close.jpg'));
  const reads = S.reads(['yes', 'yes', 'yes'], { frameSha256: sha(path.join(S.dailies, 'close.jpg')), wideSha256: sha(path.join(S.dailies, 'strip.jpg')) });
  const V = await accept(S, { asset: S.asset, reads }), c = n => V.checks.find(x => x.name === n);
  assert.equal(c('colour').state, 'PASS'); assert.equal(c('object').state, 'PASS'); assert.equal(V.state, 'PASS', JSON.stringify(V.checks));
  const wideSha = sha(path.join(S.dailies, 'strip.jpg')), closeSha = sha(path.join(S.dailies, 'close.jpg'));
  assert.equal(V.reads.length, 3); assert.equal((await loadPantry({ added: S.pantry })).filter(r => r.id === V.id).length, 1, 'the kept close-up reads count again in the pantry');
  // controls (review 2): passed() holds a kept verdict to the same rule; a kept read that drops its wide still, or was read on
  // the wide strip, re-hashed into its pantry row, is not counted
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items.find(i => i.id === V.id), vf = path.resolve(ROOT, row.accepted), K = fs.readFileSync(vf, 'utf8');
  assert.ok(passed(row, S.store));
  for (const [why, edit] of [['kept reads without the wide still', r => ({ ...r, wideSha256: undefined })], ['kept reads on the wide strip', r => ({ ...r, frameSha256: r.wideSha256 })]]) {
    const k = JSON.parse(K); k.reads = k.reads.map(edit); fs.writeFileSync(vf, JSON.stringify(k));
    assert.equal(passed({ ...row, sha256: sha(vf) }, S.store), null, why); }
  fs.writeFileSync(vf, K);
  // controls (review 1): a read on the wide strip, or one that does not name the wide strip, never counts once there is a close-up
  for (const [why, o] of [['read on the wide strip', { frameSha256: wideSha, wideSha256: wideSha }], ['no wide picture named', { frameSha256: closeSha, wideSha256: undefined }],
    ['another wide picture', { frameSha256: closeSha, wideSha256: sha(S.frame) }]])
    assert.equal((await accept(S, { asset: S.asset, reads: S.reads(['yes', 'yes', 'yes'], o) })).checks.find(x => x.name === 'object').state, 'UNMEASURED', why);
  fs.copyFileSync(hueTurned(fx('watch-close.jpg'), 180), path.join(S.dailies, 'close.jpg'));
  assert.equal((await accept(S, { asset: S.asset, reads })).checks.find(x => x.name === 'colour').state, 'FAIL');
  fs.rmSync(path.join(S.dailies, 'close.jpg'));
  assert.equal((await accept(S, { asset: S.asset, reads })).checks.find(x => x.name === 'colour').state, 'UNMEASURED', 'no close-up: the wide strip, as before');
});

test('code-built: accepted from the kit build (triangles, real size, licence), the file check N/A; the pantry measures it again', async () => {
  const S = setup(), V = await accept(S, { built: 'castle/goblet', reads: S.reads(['yes', 'yes', 'yes']) }), c = n => V.checks.find(x => x.name === n);
  assert.equal(V.state, 'PASS', JSON.stringify(V.checks));
  assert.equal(c('triangles').state, 'PASS'); assert.equal(c('file').state, 'N/A'); assert.equal(c('licence').value.licence, 'own'); assert.equal(c('height').state, 'PASS');
  assert.equal(V.asset.built, 'castle/goblet'); assert.ok(V.asset.file.endsWith('goblet.built.json'));
  const rows = await loadPantry({ added: S.pantry }); assert.ok(rows.some(r => r.id === V.id), 'the kept row counts once the kit builds the same geometry');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0];
  assert.equal(passed(row, S.store), null, 'no measure of the build now: not counted');
  const now = await builtAsset('castle/goblet', fs.mkdtempSync(path.join(os.tmpdir(), 'acceptfix-')));
  assert.ok(passed(row, S.store, { 'castle/goblet': now }));
  assert.equal(passed(row, S.store, { 'castle/goblet': { ...now, G: { ...now.G, geometry: 'f'.repeat(64) } } }), null, 'the kit builds other geometry: not counted');
  assert.equal(passed(row, S.store, { 'castle/goblet': { ...now, G: { ...now.G, tris: 6001 } } }), null, 'the kit build grew over the sheet budget: not counted');
  assert.ok(passed(row, S.store, await builtMeasures([row])), 'builtMeasures: what the store test hands passed()');
  // controls (review 2): the kit build now paints a map from outside, or stands off the sheet's height
  assert.equal(passed(row, S.store, { 'castle/goblet': { ...now, outside: 1 } }), null, 'a map from outside: not counted');
  assert.equal(passed(row, S.store, { 'castle/goblet': { ...now, G: { ...now.G, height: 2, size: [now.G.size[0], 2, now.G.size[2]] } } }), null, 'a 2 m goblet: not counted');
  // a .glb verdict whose file check reads N/A (only a code-built prop has no file to weigh) is not counted
  const G = setup(), VG = await accept(G, { asset: G.asset, reads: G.reads(['yes', 'yes', 'yes']) }); assert.equal(VG.state, 'PASS');
  const grow = JSON.parse(fs.readFileSync(G.pantry, 'utf8')).items[0], gf = path.resolve(ROOT, grow.accepted), KG = JSON.parse(fs.readFileSync(gf, 'utf8'));
  assert.ok(passed(grow, G.store)); KG.checks.find(c => c.name === 'file').state = 'N/A'; fs.writeFileSync(gf, JSON.stringify(KG));
  assert.equal(passed({ ...grow, sha256: sha(gf) }, G.store), null, 'file N/A on a .glb row');
});

test('code-built: controls, an unknown prop, a budget it is over, a map from outside and a size off the sheet never pass', async () => {
  let S = setup();
  for (const name of ['castle/no-such-thing', 'constructor', 'toString'])
    assert.equal((await accept(S, { built: name, reads: S.reads(['yes', 'yes', 'yes']) })).checks.find(x => x.name === 'asset').state, 'FAIL', name);
  S = setup(); const sheet = JSON.parse(fs.readFileSync(S.sf, 'utf8')); sheet.budget.tris = 1031; fs.writeFileSync(S.sf, JSON.stringify(sheet));
  let V = await accept(S, { built: 'castle/goblet', reads: S.reads(['yes', 'yes', 'yes']) });
  assert.equal(V.checks.find(x => x.name === 'triangles').state, 'FAIL', 'castle/goblet is 1032 triangles');
  S = setup(); V = await accept(S, { built: 'castle/dragon-head', reads: S.reads(['yes', 'yes', 'yes']) });
  assert.equal(V.checks.find(x => x.name === 'height').state, 'FAIL', 'a dragon head is no goblet');
  // a maker that loads a picture from outside: no licence to read
  const THREE = await import('three');
  BUILT['test/outside-map'] = { id: 'test-outside', size: [0.1, 0.1, 0.2], make(k) { const t = new THREE.Texture(); t.image = { src: 'https://example.invalid/x.png', width: 4, height: 4 };
    k.box([-0.05, -0.05, 0], [0.05, 0.05, 0.2], [0.5, 0.4, 0.3]).material = new THREE.MeshStandardMaterial({ map: t }); } };
  try {
    S = setup(); V = await accept(S, { built: 'test/outside-map', reads: S.reads(['yes', 'yes', 'yes']) });
    assert.equal(V.checks.find(x => x.name === 'licence').state, 'UNMEASURED'); assert.notEqual(V.state, 'PASS');
  } finally { delete BUILT['test/outside-map']; }
});
