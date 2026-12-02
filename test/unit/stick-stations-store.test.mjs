// Station 5's kept evidence only grows (Part C): stations/pantry.json against the base branch gains rows and never changes
// or loses one; every file under stations/accepted/ on the base branch is in the tree byte for byte; every row added on
// this branch counts only through its kept evidence (pantry.mjs passed). Controls in a temp git repo: a removed row, an
// edited row, an edited or deleted verdict must each fail; an added row and an added version pass. A changed asset is a
// new version beside the old one, never an edit of it.
// Its own fast file: it reads the repo through git.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
const { pantryGrows, storeKept, passed, loadPantry, builtMeasures } = await import('../../styles/stick-man/stations/pantry.mjs');
const { accept } = await import('../../styles/stick-man/stations/accept.mjs');
const { ROOT } = await import('../../styles/stick-man/stations/lib.mjs');
const { box, setup, sha } = await import('./stick-stations-fixture.mjs');

const REL = 'styles/stick-man/stations/pantry.json';
const { noGitEnv } = await import('../../tools/run/git-env.mjs');
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', env: noGitEnv() });   // a hook's GIT_DIR never reaches the temp repo

test('the pantry and its kept evidence only grow against the base branch; every added row is backed by its evidence', async (t) => {
  const base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  const mb = git(ROOT, 'merge-base', base, 'HEAD');
  if (mb.status !== 0) { if (process.env.CI) assert.fail(`cannot read ${base} on CI: ${mb.stderr}`); t.skip(`no ${base} here`); return; }
  const at = mb.stdout.trim(), shown = git(ROOT, 'show', `${at}:${REL}`);
  const before = shown.status === 0 ? JSON.parse(shown.stdout) : { items: [] }, tree = JSON.parse(fs.readFileSync(path.join(ROOT, REL), 'utf8'));
  assert.deepEqual(pantryGrows(before, tree), [], `${REL} lost or changed rows against ${base}`);
  assert.deepEqual(storeKept(at), [], `kept evidence changed against ${base}`);
  const had = new Set((before.items || []).map(i => i.id)), added = tree.items.filter(i => !had.has(i.id));
  const built = await builtMeasures(added);   // a code-built row is compared with the kit's build now
  assert.deepEqual(added.filter(i => !passed(i, undefined, built)).map(i => i.id), [], 'a row added on this branch without its kept evidence');
});

test('controls: a removed or edited row, an edited or deleted kept verdict fail; an added row or version passes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stations-store-')), dir = 'accepted';
  git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@t'); git(d, 'config', 'user.name', 't');
  const row = { id: 'accepted/f/M01/a.glb/v1', accepted: 'accepted/f/M01/a.glb/v1/verdict.json', sha256: 'x', file: 'accepted/f/M01/a.glb/v1/asset/a.glb' };
  fs.mkdirSync(path.join(d, 'accepted/f/M01/a.glb/v1/asset'), { recursive: true });
  fs.writeFileSync(path.join(d, row.accepted), '{"state":"PASS"}\n'); fs.writeFileSync(path.join(d, row.file), 'glb');
  fs.writeFileSync(path.join(d, 'pantry.json'), JSON.stringify({ items: [row] }));
  git(d, 'add', '-A'); git(d, 'commit', '-qm', 'base');
  const before = { items: [row] }, kept = () => storeKept('HEAD', { cwd: d, dir, env: noGitEnv() });
  assert.deepEqual(kept(), []); assert.deepEqual(pantryGrows(before, before), []);
  assert.deepEqual(pantryGrows(before, { items: [] }), [`${row.id} removed`], 'a removed row');
  assert.deepEqual(pantryGrows(before, { items: [{ ...row, sha256: 'y' }] }), [`${row.id} changed`], 'an edited row');
  assert.deepEqual(pantryGrows(before, { items: [row, { ...row, id: 'accepted/f/M01/a.glb/v2' }] }), [], 'an added row');
  fs.writeFileSync(path.join(d, row.accepted), '{"state":"PASS","edited":1}\n');
  assert.deepEqual(kept(), [`${row.accepted} changed`], 'an edited verdict');
  fs.rmSync(path.join(d, row.accepted));
  assert.deepEqual(kept(), [`${row.accepted} removed`], 'a deleted verdict');
  git(d, 'checkout', '-q', '--', '.');
  fs.mkdirSync(path.join(d, 'accepted/f/M01/a.glb/v2'), { recursive: true }); fs.writeFileSync(path.join(d, 'accepted/f/M01/a.glb/v2/verdict.json'), '{}');
  assert.deepEqual(kept(), [], 'an added version');
  assert.match(storeKept('nosuchref', { cwd: d, dir, env: noGitEnv() })[0], /cannot read nosuchref/, 'an unreadable base is a fault, never a pass');
});

test('a changed asset is a new version beside the old one; the old version and its row are untouched', async () => {
  const S = setup(), o = { frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store };
  const V1 = await accept(S.sf, { ...o, asset: S.asset }); assert.equal(V1.state, 'PASS');
  const v1 = path.resolve(ROOT, V1.kept), bytes = fs.readFileSync(v1);
  assert.equal((await accept(S.sf, { ...o, asset: S.asset })).id, V1.id, 'the same file again is the same version');
  box(S.asset, 0.21); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  const V2 = await accept(S.sf, { ...o, asset: S.asset });
  assert.equal(V2.state, 'PASS'); assert.match(V2.id, /\/v2$/); assert.match(V1.id, /\/v1$/);
  assert.deepEqual(fs.readFileSync(v1), bytes, 'v1 is never rewritten');
  const ids = (await loadPantry({ added: S.pantry })).filter(r => r.id.startsWith('accepted/')).map(r => r.id);
  assert.deepEqual(ids, [V1.id, V2.id], 'both versions count: each is backed by its own kept files');
  // a hand-edited kept verdict no longer matches its row's sha256: the row stops counting
  fs.writeFileSync(v1, bytes.toString().replace('"PASS"', '"PASS" '));
  assert.equal(passed(JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], S.store), null, 'an edited verdict');
});

test('a row whose kit source changed since it was accepted stops counting: re-accept makes the next version', async () => {
  const S = setup(), src = path.join(S.d, 'props.js'); fs.writeFileSync(src, 'export const goblet = 1;\n');
  const V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store, source: src });
  assert.equal(V.state, 'PASS'); const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0];
  assert.ok(passed(row, S.store)); fs.appendFileSync(src, '// edited\n');
  assert.equal(passed(row, S.store), null, 'the source the asset came from changed');
  const V2 = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store, source: src });
  assert.match(V2.id, /\/v2$/); assert.ok(passed(JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[1], S.store));
});

test('review 1 of #263: a kept verdict edited by hand and re-hashed into its row never counts', async () => {
  const S = setup(), V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store });
  assert.equal(V.state, 'PASS');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted), K = JSON.parse(fs.readFileSync(vf, 'utf8'));
  const forge = (edit, rowEdit = r => r) => { const k = structuredClone(K); edit(k); const f = path.join(path.dirname(vf), 'verdict.json'); fs.writeFileSync(f, JSON.stringify(k));
    const r = rowEdit({ ...row, sha256: sha(f) }); const ok = passed(r, S.store); fs.writeFileSync(vf, JSON.stringify(K, null, 1) + '\n'); return ok; };
  assert.ok(forge(() => {}), 'the control: the same verdict re-hashed counts');
  const loose = path.relative(ROOT, S.asset);
  const cases = {
    'only the licence check left': k => { k.checks = k.checks.filter(c => c.name === 'licence'); },
    'no object, height or dailies check': k => { k.checks = k.checks.filter(c => !['object', 'height', 'dailies'].includes(c.name)); },
    'height N/A on a sized prop': k => { k.checks.find(c => c.name === 'height').state = 'N/A'; },
    'a licence row for another file': k => { k.checks.find(c => c.name === 'licence').value.sha256 = 'f'.repeat(64); },
    'one judge in three spellings': k => { k.reads = k.reads.map((r, i) => ({ ...r, judge: ['a', 'a ', 'A'][i] })); },
    'reads of another reference': k => { k.reads = k.reads.map(r => ({ ...r, refSha256: 'e'.repeat(64) })); },
    'reads of another frame': k => { k.reads = k.reads.map(r => ({ ...r, frameSha256: 'e'.repeat(64) })); },
    'every judge: the wrong main colour': k => { k.reads = k.reads.map(r => ({ ...r, answers: { ...r.answers, colour: 'no' } })); },
    'two judges of three: the size is off': k => { k.reads = k.reads.map((r, i) => ({ ...r, answers: { ...r.answers, size: i < 2 ? 'no' : 'yes' } })); },
    'a read with a question dropped': k => { k.reads = k.reads.map(r => { const { size: _, ...answers } = r.answers; return { ...r, answers }; }); },
    'no dailies': k => { k.dailies = []; },
    'no references': k => { k.refs = []; },
    'state not PASS': k => { k.state = 'FAIL'; },
    'the verdict names another id': k => { k.id = 'accepted/x/M09/goblet.gltf/v1'; },
    'a failed check the sheet does not list': k => { k.checks.push({ name: 'spec', state: 'FAIL' }); },
  };
  for (const [what, edit] of Object.entries(cases)) assert.equal(forge(edit), null, what);
  // review 3: the kept files themselves, swapped and re-hashed (the verdict still says PASS)
  const swap = (rel, write, edit = () => {}) => { const fp = path.resolve(ROOT, rel), keep = fs.readFileSync(fp); write(fp);
    const ok = forge(k => { for (const e of [k.asset, k.styleFrame, ...k.dailies]) if (e.file === rel) e.sha256 = sha(fp); for (const r of k.reads) if (rel === k.styleFrame.file) r.frameSha256 = sha(fp); edit(k); });
    fs.writeFileSync(fp, keep); return ok; };
  assert.equal(swap(K.styleFrame.file, fp => fs.writeFileSync(fp, 'hello')), null, 'a style frame that is text');
  assert.equal(swap(K.dailies[0].file, fp => fs.writeFileSync(fp, 'x')), null, 'a dailies still that is text');
  assert.equal(swap(K.asset.file, fp => box(fp, 5), k => { k.checks.find(c => c.name === 'licence').value.sha256 = sha(path.resolve(ROOT, K.asset.file)); }), null, 'a 5 m asset on a 20 cm sheet');
  assert.equal(forge(k => { k.gltf = { height: 0.2, tris: 1, bytes: 1 }; }) && true, true, 'the gltf block is a note: the kept file is measured');
  assert.equal(forge(k => { k.checks.find(c => c.name === 'licence').value.licence = 'CC-BY 4.0'; }), null, 'a licence the sheet does not allow');
  assert.equal(forge(k => { k.asset = { file: loose, sha256: sha(S.asset) }; }, r => ({ ...r, file: loose })), null, 'an asset outside its kept folder');
  assert.equal(forge(k => { k.id = 'accepted/x/M09/goblet.gltf/v1'; }, r => ({ ...r, id: 'accepted/x/M09/goblet.gltf/v1' })), null, 'an id that is not its folder');
});

test('review 2 of #263: evidence kept anywhere but the store never counts, and a glTF with outside buffers is refused', async () => {
  const S = setup(), elsewhere = path.join(S.d, 'docs-store');
  const V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: path.join(S.d, 'p2.json'), dailies: S.dailies, store: elsewhere });
  assert.equal(V.state, 'PASS');
  const row = JSON.parse(fs.readFileSync(path.join(S.d, 'p2.json'), 'utf8')).items[0];
  assert.ok(passed(row, elsewhere), 'the control: counted against its own store');
  assert.equal(passed(row, S.store), null, 'kept outside the store the pantry and CI read');
  assert.equal(passed(row), null, 'kept outside stations/accepted/');
  const T = setup(), J = JSON.parse(fs.readFileSync(T.asset, 'utf8')), bin = Buffer.from(J.buffers[0].uri.split(',')[1], 'base64');
  fs.writeFileSync(path.join(path.dirname(T.asset), 'goblet.bin'), bin); J.buffers[0].uri = 'goblet.bin'; fs.writeFileSync(T.asset, JSON.stringify(J));
  T.lic([{ id: 'goblet', sha256: sha(T.asset), licence: 'CC0 1.0' }]);
  const W = await accept(T.sf, { asset: T.asset, frame: T.frame, reads: T.reads(['yes', 'yes', 'yes']), pantry: T.pantry, dailies: T.dailies, store: T.store });
  assert.equal(W.checks.find(c => c.name === 'asset')?.state, 'FAIL', 'its geometry lives in goblet.bin, which a kept .gltf would not carry');
  assert.equal(fs.existsSync(T.pantry), false);
});


test('review 2 of #265: a kept flat piece still holds its sheet\'s width, measured on the kept file', async () => {
  const S = setup(), ed = f => { const sp = JSON.parse(fs.readFileSync(S.sf, 'utf8')); f(sp); fs.writeFileSync(S.sf, JSON.stringify(sp)); };
  ed(sp => { sp.acceptance.height = { pass: [0.8, 3.8] }; sp.acceptance.width = { pass: [144, 500] }; });
  box(S.asset, 0.02, 1.2); S.lic([{ id: 'goblet', sha256: sha(S.asset), licence: 'CC0 1.0' }]);
  const V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store });
  assert.equal(V.state, 'PASS', JSON.stringify(V.checks));
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted), K = JSON.parse(fs.readFileSync(vf, 'utf8'));
  const forge = (edit, file) => { const keep = file && fs.readFileSync(file); const k = structuredClone(K); edit(k); fs.writeFileSync(vf, JSON.stringify(k));
    const ok = passed({ ...row, sha256: sha(vf) }, S.store); fs.writeFileSync(vf, JSON.stringify(K, null, 1) + '\n'); if (file) fs.writeFileSync(file, keep); return ok; };
  assert.ok(forge(() => {}), 'the control: the same verdict re-hashed counts');
  assert.equal(forge(k => { k.checks = k.checks.filter(c => c.name !== 'width'); }), null, 'no width check on a sheet with a width');
  const kept = path.resolve(ROOT, K.asset.file);
  assert.equal(forge(k => { box(kept, 0.02, 0.6); k.asset.sha256 = sha(kept); k.checks.find(c => c.name === 'licence').value.sha256 = sha(kept); }, kept), null, 'the kept rug swapped for one at half width');
  assert.equal(forge(k => { box(kept, 0.02, 1.2, 0.3); k.asset.sha256 = sha(kept); k.checks.find(c => c.name === 'licence').value.sha256 = sha(kept); }, kept), null, 'the kept rug swapped for one 240 x 60 cm: the narrower side is its width');
});

test('a kept version whose doctor.json says FAIL never counts, even re-hashed into its verdict and row (orchestrator mutant 02/12)', async () => {
  const S = setup(); fs.writeFileSync(path.join(S.dailies, 'doctor.json'), JSON.stringify({ state: 'PASS' }));
  const V = await accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, dailies: S.dailies, store: S.store });
  assert.equal(V.state, 'PASS');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted), K = JSON.parse(fs.readFileSync(vf, 'utf8'));
  assert.ok(K.doctor, 'the kept version holds the doctor.json');
  assert.ok(passed(row, S.store), 'the control: the PASS doctor.json counts');
  const df = path.resolve(ROOT, K.doctor.file);
  fs.writeFileSync(df, JSON.stringify({ state: 'FAIL' }));
  const k = structuredClone(K); k.doctor.sha256 = sha(df); fs.writeFileSync(vf, JSON.stringify(k));
  assert.equal(passed({ ...row, sha256: sha(vf) }, S.store), null, 'doctor.json FAIL, every hash valid');
});
