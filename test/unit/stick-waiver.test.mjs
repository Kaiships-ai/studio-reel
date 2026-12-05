import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { checkWaiver, realDay, waiverFor, readDecisions, filmDecisions, WAIVER_SHAPE } from '../../styles/stick-man/tools/gates/lib/waiver.mjs';
import { judge, report, parseScript, FAMILIES } from '../../styles/stick-man/tools/gates/colourgate.mjs';
import { kitUse } from '../../styles/stick-man/tools/gates/kituse.mjs';
import { measure } from '../../styles/stick-man/tools/gates/develop.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'waiver-'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const film = () => { const d = tmp(); fs.writeFileSync(path.join(d, 'reel.js'), 'export default { frames: [0, 99], acts: [] };\n'); return d; };
const good = (d, waives = 'depth') => ({ id: 'W1', waives, by: 'kai', status: 'approved', at: '2026-12-05', quote: 'ok bỏ', file: 'reel.js', sha256: sha(path.join(d, 'reel.js')) });
const BAD = w => [[{ ...w, status: 'proposed' }, /status/], [{ ...w, by: 'agent:x' }, /by is not/], [{ ...w, quote: undefined }, /quote/], [{ ...w, quote: ' ' }, /quote/],
  [{ ...w, at: 'soon' }, /at is not a real date/], [{ ...w, file: undefined }, /file/], [{ ...w, sha256: undefined }, /sha256 is missing/],
  [{ ...w, sha256: 'b'.repeat(64) }, /sha256 is not reel.js/], [{ ...w, file: 'gone.js' }, /cannot be read/],
  [{ ...w, at: [w.at] }, /at is not a real date/], [{ ...w, file: [w.file] }, /file \(what/], [{ ...w, sha256: [w.sha256] }, /sha256 is missing/]];

test('checkWaiver: quote, date and the recomputed sha256 make a waiver; each missing field is named', () => {
  const d = film(), w = good(d);
  assert.equal(checkWaiver(w, d), null);
  assert.equal(checkWaiver(null, d), 'not an object');
  assert.equal(checkWaiver('approved', d), 'not an object');
  assert.match(checkWaiver(w, null), /no film folder/);
  for (const [bad, field] of BAD(w)) assert.match(checkWaiver(bad, d), field, JSON.stringify(bad));
  assert.match(WAIVER_SHAPE, /quote.*sha256/);
});

test('waiverFor: the first proven row waives; unproven rows give a reason; no row gives nothing', () => {
  const d = film(), w = good(d);
  assert.deepEqual(waiverFor({ decisions: [{ ...w, quote: '' }, w] }, 'depth', d), { waiver: w, why: null });
  assert.match(waiverFor({ decisions: [{ ...w, quote: '' }] }, 'depth', d).why, /^waiver not counted: W1: quote/);
  assert.deepEqual(waiverFor({ decisions: [w] }, 'life', d), { waiver: null, why: null });
  assert.deepEqual(waiverFor(null, 'depth', d), { waiver: null, why: null });
  assert.deepEqual(waiverFor({ decisions: 'x' }, 'depth', d), { waiver: null, why: null });
});

test('readDecisions never throws: broken JSON or an array is not read', () => {
  const d = tmp(), f = path.join(d, 'DECISIONS.json');
  fs.writeFileSync(f, '{ no'); assert.equal(readDecisions(f).ok, false);
  fs.writeFileSync(f, '[]'); assert.equal(readDecisions(f).ok, false);
  fs.writeFileSync(f, '{"decisions":[]}'); assert.deepEqual(readDecisions(f), { ok: true, value: { decisions: [] } });
  assert.deepEqual(filmDecisions(f), { decisions: [], dir: d });
  const said = []; fs.writeFileSync(f, '{ no');
  assert.equal(filmDecisions(f, m => said.push(m)), null); assert.match(said[0], /^DECISIONS not read, nothing waived: /);
});

test('kitUse: a missing backdrop passes only with a proven Kai waiver; an unproven one fails and says why', async () => {
  const d = film(), put = rows => fs.writeFileSync(path.join(d, 'DECISIONS.json'), JSON.stringify({ decisions: rows }));
  fs.writeFileSync(path.join(d, 'reel.js'), 'export default { frames: [0, 99], acts: [{ name: "a", frames: [0, 99] }] };\n');
  const depth = async () => (await kitUse(d, '4')).find(k => k.id === 'depth');
  const none = await depth();
  assert.equal(none.ok, false);
  put([good(d)]);
  const ok = await depth();
  assert.equal(ok.ok, true); assert.equal(ok.waived, true);
  for (const [bad, field] of BAD(good(d))) { put([bad]); const r = await depth(); assert.equal(r.ok, false, JSON.stringify(bad)); assert.equal(r.waived, false); assert.match(r.why, field); }
  fs.writeFileSync(path.join(d, 'DECISIONS.json'), '{ no');
  const broken = await depth();
  assert.equal(broken.ok, false); assert.match(broken.why, /DECISIONS.json not read/);
});

test('develop D0: an approved waiver without proof fails naming the field; a proven one adds nothing; broken JSON fails', () => {
  const d = film(), w = good(d), put = rows => fs.writeFileSync(path.join(d, 'DECISIONS.json'), JSON.stringify({ decisions: rows.map(r => ({ decision: 'x', ...r })) }));
  const d0 = () => measure(d).rows[0].checks.find(c => c.id === 'D0').found.map(x => x.msg).join('\n');
  put([w]); assert.equal(d0(), '');
  for (const [bad, field] of BAD(w).filter(([b]) => b.status === 'approved' && b.by === 'kai')) { put([bad]); assert.match(d0(), new RegExp(`W1: waiver of depth has no proof: .*${field.source}`)); }
  put([{ ...w, status: 'proposed', quote: '' }]); assert.doesNotMatch(d0(), /no proof/);
  fs.writeFileSync(path.join(d, 'DECISIONS.json'), '{ no'); assert.match(d0(), /DECISIONS.json cannot be read/);
});

test('colourgate judge: a G9 finding is waived only by a proven Kai waiver; an unproven one stays open with its reason', () => {
  const d = film(), hues = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, 0]));
  const samples = Array.from({ length: 20 }, (_, i) => ({ t: i * 0.1, L: 30, S: 0.2, rb: 1, black: 10, hero: { share: 0, L: 0, rb: 1 }, coloured: 0, hues }));
  const script = parseScript({ palette: { signature: 'warm', offColor: 'cool' }, approved: { by: 'kai', at: '2026-11-21' }, scenes: [{ id: 'A', from: 0, to: 2, intent: 't', luma: [90, 140] }] }, 2);
  const g9 = r => r.findings.filter(f => f.check === 'G9');
  const open = judge({ samples, cutTimes: [], script });
  assert.equal(g9(open).length, 1); assert.equal(g9(open)[0].waived, null);
  const w = good(d, 'colourgate.G9');
  const ok = judge({ samples, cutTimes: [], script, decisions: { decisions: [w] }, dir: d });
  assert.match(g9(ok)[0].waived, /kai 2026-12-05 "ok bỏ"/);
  for (const [bad, field] of BAD(w)) {
    const r = judge({ samples, cutTimes: [], script, decisions: { decisions: [bad] }, dir: d });
    assert.equal(g9(r)[0].waived, null); assert.match(g9(r)[0].waiver, field); assert.equal(r.verdict, 'FAIL');
  }
});

test('colourgate report shows why a waiver did not count; the CLI reads a broken DECISIONS.json without a crash', () => {
  const d = film(), hues = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, 0]));
  const samples = Array.from({ length: 20 }, (_, i) => ({ t: i * 0.1, L: 30, S: 0.2, rb: 1, black: 10, hero: { share: 0, L: 0, rb: 1 }, coloured: 0, hues }));
  const script = parseScript({ palette: { signature: 'warm', offColor: 'cool' }, scenes: [{ id: 'A', from: 0, to: 2, intent: 't', luma: [90, 140] }] }, 2);
  const res = judge({ samples, cutTimes: [], script, decisions: { decisions: [{ ...good(d, 'colourgate.G9'), quote: '' }], dir: d } });
  assert.match(report(res, 'x.mp4', script), /\| G9 \|.*\| waiver not counted: W1: quote/);
  const TOOL = path.resolve('styles/stick-man/tools/gates/colourgate.mjs');
  fs.writeFileSync(path.join(d, 'DECISIONS.json'), '{ no'); fs.writeFileSync(path.join(d, 'colour-script.json'), '{}');
  fs.mkdirSync(path.join(d, 'renders')); fs.writeFileSync(path.join(d, 'renders/t_v1.mp4'), '');
  for (const args of [['--mp4', path.join(d, 'renders/t_v1.mp4'), '--script', path.join(d, 'colour-script.json'), '--decisions', path.join(d, 'DECISIONS.json')], [d]]) {
    const p = spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8' });
    assert.match(p.stderr, /DECISIONS not read, nothing waived: /, p.stderr);
    assert.doesNotMatch(p.stderr, /SyntaxError/);
  }
});

test('review 1: a waiver file outside the film folder (../, absolute, symlink out) is not waived and names file', () => {
  const d = film(), out = tmp(); fs.writeFileSync(path.join(out, 'x.js'), 'x'); const h = sha(path.join(out, 'x.js'));
  fs.symlinkSync(path.join(out, 'x.js'), path.join(d, 'link.js'));
  for (const file of [path.relative(d, path.join(out, 'x.js')), path.join(out, 'x.js'), 'link.js'])
    assert.match(checkWaiver({ ...good(d), file, sha256: h }, d), /^file .* is outside the film folder$/, file);
  fs.mkdirSync(path.join(d, 'renders')); fs.writeFileSync(path.join(d, 'renders/v.mp4'), 'v');
  assert.match(checkWaiver({ ...good(d), file: '.', sha256: h }, d), /^file \. is outside the film folder$/);
  assert.match(checkWaiver({ ...good(d), file: 'renders', sha256: h }, d), /^file renders cannot be read$/);
  assert.equal(checkWaiver({ ...good(d), file: 'renders/v.mp4', sha256: sha(path.join(d, 'renders/v.mp4')) }, d), null);
});

test('review 1: at must be a real calendar day, YYYY-MM-DD with an optional ISO time, not after today', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  for (const bad of ['1', '12', '2026', 'foo 5', '2026-02-31', '9999-01-01', '2026-12-06', '2026-1-05', 5, null, ['2026-12-05']])
    assert.equal(realDay(bad, now), false, String(bad));
  for (const ok of ['2026-12-05', '2024-02-29', '2026-11-18T10:00:00Z', '2026-11-18T10:00:00.5+07:00', '2026-11-18T10:00']) assert.equal(realDay(ok, now), true, ok);
  const d = film();
  for (const at of ['2026', '2026-02-31', '9999-01-01']) assert.match(checkWaiver({ ...good(d), at }, d), /^at is not a real date/);
});

test('review 1: develop D0 never crashes on a null row, a decisions object or a string; it names the row', () => {
  const d = film(), put = v => fs.writeFileSync(path.join(d, 'DECISIONS.json'), JSON.stringify(v));
  const d0 = () => measure(d).rows[0].checks.find(c => c.id === 'D0').found.map(x => x.msg).join('\n');
  put({ decisions: [null] }); assert.match(d0(), /decision 0 is not an object/);
  put({ decisions: [{ id: 'D1', decision: 'x', status: 'proposed' }, 'abc'] }); assert.match(d0(), /decision 1 is not an object/);
  put({ decisions: { a: 1 } }); assert.match(d0(), /decisions is not a list/);
  put({ decisions: 'abc' }); assert.match(d0(), /decisions is not a list/);
  put({}); assert.doesNotMatch(d0(), /not a list|not an object/);
});

test('review 1: a waived colourgate row keeps the table whole when the quote has | or a newline', () => {
  const d = film(), hues = Object.fromEntries(Object.keys(FAMILIES).map(k => [k, 0]));
  const samples = Array.from({ length: 20 }, (_, i) => ({ t: i * 0.1, L: 30, S: 0.2, rb: 1, black: 10, hero: { share: 0, L: 0, rb: 1 }, coloured: 0, hues }));
  const script = parseScript({ palette: { signature: 'warm', offColor: 'cool' }, scenes: [{ id: 'A', from: 0, to: 2, intent: 't', luma: [90, 140] }] }, 2);
  const res = judge({ samples, cutTimes: [], script, decisions: { decisions: [{ ...good(d, 'colourgate.G9'), quote: 'tối | ok\nđược' }], dir: d } });
  assert.match(res.findings.find(f => f.check === 'G9').waived, /"tối \/ ok được"/);
});
