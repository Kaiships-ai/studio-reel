import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { readRecord, readLines, parseRecord, valueOr } from '../../styles/stick-man/tools/gates/lib/readrecord.mjs';
import { scanFaults, rawReads, growFaults, ALLOW, READER } from './stick-stations-readrecord-scan.mjs';
import { spawnSync } from 'node:child_process';
const { noGitEnv } = await import('../../tools/run/git-env.mjs');
import { evaluate } from '../../styles/stick-man/tools/gates/lib/gate.mjs';
import handgrip, { handgrip as gripRun } from '../../styles/stick-man/tools/gates/handgrip.mjs';
const { accept: acceptAt } = await import('../../styles/stick-man/stations/accept.mjs');
const { passed, loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { loadRecords, verdict } = await import('../../styles/stick-man/stations/shotcheck.mjs');
const { breakdown } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { readPlace, placeRows } = await import('../../styles/stick-man/stations/places.mjs');
const { setup, sha } = await import('./stick-stations-fixture.mjs');

const ROOT = path.resolve(import.meta.dirname, '../..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'readrecord-'));
const write = (d, name, text) => { const f = path.join(d, name); fs.writeFileSync(f, text); return f; };

test('readRecord: missing, a folder, empty, not JSON, the wrong shape are { ok: false, why }, never a throw', () => {
  const d = tmp();
  const cases = { missing: path.join(d, 'none.json'), folder: d, empty: write(d, 'e.json', ''), blank: write(d, 'b.json', '  \n'), garbage: write(d, 'g.json', 'not json'), cut: write(d, 'c.json', '{"a":') };
  for (const [k, f] of Object.entries(cases)) { const r = readRecord(f); assert.equal(r.ok, false, k); assert.equal(typeof r.why, 'string', k); }
  for (const bad of [undefined, null, 5, {}]) assert.equal(readRecord(bad).ok, false);
  assert.match(readRecord(write(d, 'a.json', '[1]'), 'object').why, /not an object/);
  assert.equal(readRecord(write(d, 'n.json', 'null'), 'object').ok, false);
  assert.match(readRecord(write(d, 'o.json', '{"x":1}'), v => v.x === 2 || 'x is not 2').why, /x is not 2/);
  assert.equal(readRecord(write(d, 't.json', '{"x":1}'), () => { throw new Error('boom'); }).ok, false, 'a throwing shape check is a fault');
  assert.deepEqual(readRecord(write(d, 'ok.json', '{"x":1}'), 'object'), { ok: true, value: { x: 1 } });
  assert.equal(valueOr(readRecord(cases.garbage), 7), 7);
  assert.deepEqual(parseRecord(null), { ok: false, why: 'no text' });
  fs.rmSync(d, { recursive: true, force: true });
});

test('readLines: blank lines skipped, a bad line names its number', () => {
  const d = tmp();
  assert.deepEqual(readLines(write(d, 'r.jsonl', '{"f":0}\n\n{"f":1}\n')), { ok: true, value: [{ f: 0 }, { f: 1 }] });
  assert.match(readLines(write(d, 'b.jsonl', '{"f":0}\ngarbage\n')).why, /line 2: not JSON/);
  assert.match(readLines(write(d, 'n.jsonl', '{"f":0}\n5\n')).why, /line 2: not an object/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('C6 replay 3b068311: garbage gaps are UNMEASURED; a garbage rows line is an exit-2 error, not a throw', async () => {
  for (const gapCm of ['abc', NaN, Infinity, -1, null]) {
    const V = gripRun([{ f: 0, held: [{ actor: 'a', prop: 'tin', side: 'R', onScreen: true, gapCm, anchor: 'edge' }] }]);
    assert.equal(V.state, 'UNMEASURED', String(gapCm));
  }
  const d = tmp(), rows = write(d, 'rows.jsonl', '{"f":0}\n{not json\n');
  const r = await evaluate(handgrip, ['--rows', rows]);
  assert.match(r.error, /^UNMEASURED: .*line 2: not JSON/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('C6 replay a57494e1: a record naming a folder, garbage or an object as era words is UNMEASURED, never a crash', () => {
  const film = tmp(), dir = path.join(film, 'shotcheck'); fs.mkdirSync(path.join(dir, 'folder.json'), { recursive: true });
  write(dir, 'bad.json', 'not json'); write(dir, 'null.json', 'null'); write(dir, 'ok.json', JSON.stringify({ need: 'prop|cup', code: 'c1' }));
  let M; assert.doesNotThrow(() => { M = loadRecords(film); });
  assert.deepEqual([...M.keys()], ['prop|cup@c1']);
  const need = { cat: 'prop', name: 'cup', detail: [] }, row = { id: 'c1', name: 'cup', era: 'period' };
  const rec = { film: 'f', need: 'prop|cup', code: 'c1', era: 'period', eraText: { x: 1 }, detail: [], dailies: [], ref: {} };
  assert.equal(verdict(need, row, { era: 'period', film: 'f' }, rec).judge.state, 'UNMEASURED');
  fs.rmSync(film, { recursive: true, force: true });
});

const accept = (sf, o) => { const d = path.dirname(path.dirname(sf)); return acceptAt(sf, { dailies: path.join(d, 'dailies'), store: path.join(d, 'accepted'), ...o }); };
const R = (S, o = {}) => accept(S.sf, { asset: S.asset, frame: S.frame, reads: S.reads(['yes', 'yes', 'yes']), pantry: S.pantry, ...o });

test('C6 replay 20f466a7, b145ce5f: a malformed spec, look, reads, measures file is UNMEASURED or no votes, never a crash', async () => {
  const S = setup();
  for (const bad of ['not json', '', 'null', '[1]']) {
    const sf = write(S.d, 'bad-spec.json', bad);
    assert.equal((await acceptAt(sf, { store: path.join(S.d, 'acc-bad') })).state, 'UNMEASURED', JSON.stringify(bad));
  }
  for (const bad of ['not json', 'null', '', '{"reads":null}']) {
    const f = write(S.d, 'r.json', bad), V = await R(S, { reads: f });
    assert.equal(V.checks.find(c => c.name === 'object')?.state, 'UNMEASURED', bad);
  }
  for (const bad of ['not json', 'null', '']) assert.equal((await R(S, { look: write(S.d, 'look.json', bad) })).state, 'PASS', bad);
  assert.doesNotReject(() => R(S, { measures: write(S.d, 'm.json', 'not json') }));
  assert.doesNotReject(() => R(S, { reads: S.d }), 'a folder as the reads file');
});

test('C6 replay b145ce5f (pantry): a verdict.json that is garbage, null or a list never counts and never throws', () => {
  const d = tmp(), v = path.join(d, 'v1'); fs.mkdirSync(v);
  for (const bad of ['not json', 'null', '[]', '{"v":2,"state":"PASS","specCopy":5}']) {
    const f = write(v, 'verdict.json', bad);
    const sha = createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    let r; assert.doesNotThrow(() => { r = passed({ accepted: path.relative(ROOT, f), sha256: sha, id: 'a', file: 'b' }, d); }, bad); assert.equal(r, null, bad);
  }
  fs.rmSync(d, { recursive: true, force: true });
});

test('C6: a storyboard that is not JSON stops breakdown with a reason (exit 2 in its CLI), a bad PLACE line is no place', async () => {
  const film = tmp(); write(film, 'storyboard.json', '{oops');
  await assert.rejects(() => breakdown(film, { pantry: [] }), /cannot be read: .*not JSON/);
  const set = write(film, 'set.js', 'export const PLACE = {not json};\n');
  assert.equal(readPlace(set), null);
  fs.rmSync(film, { recursive: true, force: true });
});

test(`the scan: no raw JSON.parse or readJson in gates/ or stations/ past ${ALLOW}; the list only shrinks`, () => {
  const allow = JSON.parse(fs.readFileSync(path.join(ROOT, ALLOW), 'utf8'));
  assert.deepEqual(scanFaults(ROOT, allow), []);
  assert.equal(rawReads(ROOT)[READER], undefined);
});

test('the scan, control: a raw parse added to a station fails naming the reader; a migrated read must lower the list', () => {
  const allow = JSON.parse(fs.readFileSync(path.join(ROOT, ALLOW), 'utf8'));
  const d = tmp();
  for (const dir of ['styles/stick-man/tools/gates/lib', 'styles/stick-man/stations']) fs.mkdirSync(path.join(d, dir), { recursive: true });
  write(path.join(d, 'styles/stick-man/stations'), 'new.mjs', "import fs from 'node:fs';\nexport const r = f => JSON.parse(fs.readFileSync(f, 'utf8'));\n");
  const faults = scanFaults(d, {});
  assert.equal(faults.length, 1);
  assert.match(faults[0], /styles\/stick-man\/stations\/new\.mjs: 1 raw .* readRecord, readLines or parseRecord from styles\/stick-man\/tools\/gates\/lib\/readrecord\.mjs/);
  console.log(`control error: ${faults[0]}`);
  const [f] = Object.keys(allow);
  assert.match(scanFaults(d, { [f]: allow[f] }).join('\n'), /lower it \(it only shrinks\)/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('the allow-list only shrinks against the base branch: a raised count or a new file fails', (t) => {
  const base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', env: noGitEnv() });
  const mb = git('merge-base', base, 'HEAD');
  if (mb.status !== 0) { if (process.env.CI) assert.fail(`cannot read ${base} on CI: ${mb.stderr}`); t.skip(`no ${base} here`); return; }
  const at = mb.stdout.trim(), there = git('cat-file', '-e', `${at}:${ALLOW}`).status === 0, shown = there ? git('show', `${at}:${ALLOW}`) : null;
  if (there && shown.status !== 0) assert.fail(`${ALLOW} is on ${base} but cannot be read: ${shown.stderr}`);
  const before = there ? JSON.parse(shown.stdout) : null;
  const allow = JSON.parse(fs.readFileSync(path.join(ROOT, ALLOW), 'utf8'));
  assert.deepEqual(growFaults(before, allow), []);
  const [f] = Object.keys(allow), raised = growFaults(allow, { ...allow, [f]: allow[f] + 1 }), joined = growFaults(allow, { ...allow, 'styles/stick-man/stations/new.mjs': 1 });
  assert.equal(raised.length, 1); assert.match(raised[0], /the base branch \d+\. The list only shrinks: .*readrecord\.mjs/);
  assert.equal(joined.length, 1); assert.match(joined[0], /new\.mjs: .* the base branch 0/);
  console.log(`grow control: ${raised[0]}`);
  assert.deepEqual(growFaults(allow, { ...allow, [f]: allow[f] - 1 }), [], 'a lower count passes');
});

test('review 1: a malformed pantry, licence, compat or requests file in the migrated stations never throws', async () => {
  const d = tmp();
  for (const bad of ['oops', '', 'null', '{"items":"x"}', '{"items":[null,5]}']) {
    const added = write(d, 'pantry.json', bad);
    await assert.doesNotReject(() => loadPantry({ added, compat: [] }), bad);
    assert.doesNotThrow(() => placeRows(added), bad);
  }
  const S = setup();
  for (const bad of ['oops', '', 'null', '{"items":"x"}']) {
    fs.writeFileSync(path.join(S.d, 'cc0/LICENSES.json'), bad);
    const V = await R(S); assert.notEqual(V.state, 'PASS', bad); assert.equal(V.checks.find(c => c.name === 'licence')?.state === 'PASS', false, bad);
  }
  fs.rmSync(d, { recursive: true, force: true });
});

test('review 1 mutants: valueOr keeps a real null; a garbage doctor.json fails the dailies, never skips assetdoctor', async () => {
  assert.equal(valueOr({ ok: true, value: null }, 7), null);
  assert.equal(valueOr({ ok: true, value: 0 }, 7), 0);
  const S = setup(), D = path.join(path.dirname(path.dirname(S.sf)), 'dailies');
  for (const bad of ['oops', '', 'null', '[1]']) {
    fs.writeFileSync(path.join(D, 'doctor.json'), bad);
    const c = (await R(S)).checks.find(x => x.name === 'dailies');
    assert.equal(c.state, 'FAIL', bad); assert.match(c.value, /assetdoctor unreadable/, bad);
  }
});

test('review 2: a malformed pantry.json is never overwritten; a good one gets the row; null rows are skipped', async () => {
  for (const bad of ['oops', '', 'null', '{"items":"x"}']) {
    const S = setup(); fs.writeFileSync(S.pantry, bad);
    const V = await R(S);
    assert.equal(V.state, 'PASS', bad); assert.match(V.pantry, /not added/, bad);
    assert.equal(fs.readFileSync(S.pantry, 'utf8'), bad, `${bad}: the file is unchanged`);
  }
  const S = setup(), V = await R(S);
  assert.equal(V.pantry, undefined); assert.equal(JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0].id, V.id);
  const N = setup(); fs.writeFileSync(N.pantry, '{"items":[null,5]}');
  const W = await R(N); assert.equal(W.state, 'PASS');
  assert.deepEqual(JSON.parse(fs.readFileSync(N.pantry, 'utf8')).items.map(i => i.id), [W.id]);
});

test('review 2: a kept spec copy whose bytes match but read as null or garbage never counts and never throws', async () => {
  for (const bad of ['null', 'oops', '[1]']) {
    const S = setup(), V = await R(S); assert.equal(V.state, 'PASS');
    const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted);
    const K = JSON.parse(fs.readFileSync(vf, 'utf8')), sf = path.resolve(ROOT, K.specCopy.file);
    assert.ok(passed(row, S.store), 'counts before the edit');
    fs.writeFileSync(sf, bad); K.specCopy.sha256 = sha(sf); fs.writeFileSync(vf, JSON.stringify(K)); row.sha256 = sha(vf);
    let r; assert.doesNotThrow(() => { r = passed(row, S.store); }, bad); assert.equal(r, null, bad);
  }
});

test('review 2: a code-built asset file that reads as JSON null never counts and never throws', async () => {
  const S = setup(), V = await R(S); assert.equal(V.state, 'PASS');
  const row = JSON.parse(fs.readFileSync(S.pantry, 'utf8')).items[0], vf = path.resolve(ROOT, row.accepted), K = JSON.parse(fs.readFileSync(vf, 'utf8'));
  const af = path.join(path.dirname(vf), 'asset/x.built.json'); fs.writeFileSync(af, 'null');
  K.asset = { file: path.relative(ROOT, af), sha256: sha(af), built: 'place/x' }; K.checks.find(c => c.name === 'licence').value.sha256 = sha(af); fs.writeFileSync(vf, JSON.stringify(K));
  const r2 = { ...row, file: K.asset.file, sha256: sha(vf) }, built = { 'place/x': { G: { geometry: 'g', height: 1, size: [1, 1, 1], tris: 1 } } };
  let r; assert.doesNotThrow(() => { r = passed(r2, S.store, built); }); assert.equal(r, null);
});
