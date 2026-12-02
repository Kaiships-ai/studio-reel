// oneline.mjs --stations (oneline-stations.mjs, GĐ2 02/12): every station writes its row; dry runs only the stations that
// cost nothing and lists the rest with their commands; a prop not made within its cap stops the run (never a lower bar).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { runStations, stationBoard, bibleText, machine, draftPlan } from '../../styles/stick-man/tools/run/oneline-stations.mjs';
import { png } from './stick-stations-fixture.mjs';

const KEYS = ['station', 'start', 'end', 's', 'machine', 'usd', 'tokens', 'state', 'manual_fixes'];

// a film with three promised props (the Freeze Time order): two the pantry has, one it lacks, a reference for it
function film(lines) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'oneline-stations-')), refs = path.join(d, 'in-refs');
  fs.mkdirSync(path.join(d, 'review/panels'), { recursive: true }); fs.mkdirSync(refs);
  const plan = { title: 'Freeze Time', lines: lines.map(([id, name]) => ({ id, must_show: [{ kind: 'figure' }, { kind: 'prop', name }] })) };
  const SB = { shots: plan.lines.map((l, i) => { png(path.join(d, `review/panels/p_${i}.png`), 72, 128, 60 + i * 40); return { id: `SH0${i + 1}0`, lines: [l.id], size: 'MS', panels: [`review/panels/p_${i}.png`] }; }) };
  png(path.join(refs, 'pigeon.jpg'), 72, 128, 200);
  // a given bible: the fast tier has no ffmpeg to measure the panels (bibleText is tested on its own above)
  const bible = path.join(d, 'in-WORLD.md'); fs.writeFileSync(bible, bibleText(plan, 'modern', SB.shots.map((s, i) => [s.id, ['#3c3c3c', '#646464', '#8c8c8c'][i] || '#808080'])));
  const LOG = {}, save = () => fs.writeFileSync(path.join(d, 'oneline.json'), JSON.stringify(LOG));
  return { FILM: d, slug: 'freeze-test', plan, SB, LOG, save, refs, bible };
}

test('the station board and the bible come from the plan: promised props are the needs, each panel a measured colour', () => {
  const plan = { title: 'T', lines: [{ id: 'L01', must_show: [{ kind: 'prop', name: 'Pocket Watch' }, { kind: 'figure' }] }] };
  const B = stationBoard(plan, { shots: [{ id: 'SH010', lines: ['L01'], size: 'CU', panels: ['p.jpg'] }] }, 'f', new Set(['pocket-watch']));
  assert.deepEqual(B.shots[0].props, ['Pocket Watch']);
  assert.deepEqual(B.shots[0].panels, ['p.jpg', 'refs/pocket-watch_m.jpg']);
  assert.match(bibleText(plan, 'modern', [['SH010', '#616268']]), /## One era\nmodern[\s\S]*\| SH010 \| the story reel panel \| #616268 \|/);
  const P = { lines: [{ id: 'L01', must_show: [{ kind: 'prop', name: 'pigeon' }, { kind: 'prop', name: 'chair' }, { kind: 'figure' }] }] };
  assert.deepEqual(draftPlan(P), [{ line: 'L01', name: 'pigeon' }], 'the draft keeps only the props it has a piece for');
  assert.deepEqual(P.lines[0].must_show.map(m => m.name || m.kind), ['chair', 'figure']);
  assert.equal(machine('kienbeovls-MacBook-Air-2.local', {}), 'Air'); assert.equal(machine('Mac-Pro.local', {}), 'Pro');
  assert.equal(machine('hermes-mac', { JOB_ID: 'gd3-bulls-0040' }), 'Pro'); assert.equal(machine('hermes-mac', {}), 'Air');   // GĐ3: the Pro's host name has no 'pro'
});

test('--stations dry: every station has its row; what costs money or a render is listed with its command, never run', async () => {
  const F = film([['L01', 'pocket watch'], ['L02', 'bistro chair'], ['L03', 'pigeon']]);
  try {
    await runStations({ ...F, mode: 'dry', claude: '/nonexistent/claude' });
    const R = F.LOG.stations, of = (st, item) => R.find(r => r.station === st && (item ? r.item?.endsWith(item) : !r.item));
    for (const r of R) for (const k of KEYS) assert.ok(k in r, `${r.station} ${r.item || ''} has ${k}`);
    assert.equal(of('breakdown').state, 'PASS'); assert.equal(of('order').state, 'PASS'); assert.equal(of('spec').state, 'PASS');
    for (const want of ['bistro-chair', 'pocket-watch']) { assert.equal(of('shotcheck', want).state, 'DRY'); assert.match(of('shotcheck', want).cmd, /dailies\.mjs .*shotcheck\.mjs .*--judge 3/); }
    for (const st of ['make-prop', 'assetdoctor', 'dailies', 'accept', 'pantry']) assert.equal(of(st, 'pigeon').state, 'DRY', st);
    assert.match(of('make-prop', 'pigeon').cmd, /\/make-prop freeze\/pigeon pigeon.*Path: CODE/);
    assert.ok(R.every(r => r.usd === 0 && r.tokens === 0));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(F.FILM, 'oneline.json'), 'utf8')).stations.length, R.length, 'each row saved');
  } finally { fs.rmSync(F.FILM, { recursive: true, force: true }); }
});

test('--stations on: a prop not made within its cap stops the run with a clear error (control: inside the cap it goes on)', async () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-')), slow = path.join(bin, 'slow'), quick = path.join(bin, 'quick');
  fs.writeFileSync(slow, '#!/bin/sh\nsleep 30\necho "{}"\n'); fs.writeFileSync(quick, '#!/bin/sh\necho \'{"total_cost_usd":0.5,"usage":{"input_tokens":10,"output_tokens":5}}\'\n');
  fs.chmodSync(slow, 0o755); fs.chmodSync(quick, 0o755);
  const F = film([['L01', 'pigeon']]), G = film([['L01', 'pigeon']]);
  try {
    await assert.rejects(runStations({ ...F, mode: 'on', claude: slow, cap: 0.03 }), /make-prop M\d+-pigeon \(freeze\/pigeon\): not made within its 0.03 min cap; the run stops, the bar is not lowered/);
    const m = F.LOG.stations.find(r => r.station === 'make-prop');
    assert.equal(m.state, 'FAIL'); assert.ok(!F.LOG.stations.some(r => r.station === 'assetdoctor'), 'nothing after the stop');
    // control: the maker ends inside its cap, its $ and tokens are recorded, and the next check is the catalog (no pigeon was made)
    await assert.rejects(runStations({ ...G, mode: 'on', claude: quick, cap: 1 }), /freeze\/pigeon is not in the kit catalog after the maker/);
    const q = G.LOG.stations.find(r => r.station === 'make-prop'); assert.equal(q.usd, 0.5); assert.equal(q.tokens, 15);
  } finally { for (const d of [F.FILM, G.FILM, bin]) fs.rmSync(d, { recursive: true, force: true }); }
});

test('a station row counts the $ and tokens of the judge records it is given, and only those', async () => {
  const { judgeUse } = await import('../../styles/stick-man/tools/run/oneline-stations.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'judgeuse-')), a = path.join(d, 'a.json'), b = path.join(d, 'b.json');
  fs.writeFileSync(a, JSON.stringify({ reads: [{ cost_usd: 0.1, tokens: 100 }, { cost_usd: 0.2, tokens: 50 }] }));
  fs.writeFileSync(b, JSON.stringify({ reads: [{ cost_usd: 1 }] }));
  assert.deepEqual(judgeUse([a]), { usd: 0.3, tokens: 150 });
  assert.deepEqual(judgeUse([a, b, path.join(d, 'none.json')]), { usd: 1.3, tokens: 150 });
  fs.rmSync(d, { recursive: true, force: true });
});

// GĐ3 (Kai B 03/12): a script's visual needs per line join its promised props for the stations, and each need the stations
// made is promised in the build by its kit name (the order names a need by its core words: 'cape' for 'red cape')
test('visualNeeds and madePlan: needs in, made kit props out, words untouched', async () => {
  const { visualNeeds, madePlan } = await import('../../styles/stick-man/tools/run/oneline-stations.mjs');
  const plan = { lines: [{ id: 'L1', text: 'A bull.', must_show: [{ kind: 'figure' }], props: ['bull', 'red cape'] }, { id: 'L2', text: 'No needs.', must_show: [{ kind: 'figure' }] }] };
  const needs = visualNeeds(structuredClone(plan));
  assert.deepEqual(needs.lines[0].must_show.map(m => m.name || m.kind), ['figure', 'bull', 'red cape']);
  assert.deepEqual(needs.lines[1].must_show, [{ kind: 'figure' }]);
  const build = madePlan(structuredClone(plan), needs, [{ need: 'cape', kit: 'gd3/cape' }, { need: 'bull', kit: 'gd3/bull' }]);
  assert.deepEqual(build.lines[0].must_show.map(m => m.name || m.kind), ['figure', 'gd3/bull', 'gd3/cape']);
  assert.deepEqual(build.lines.map(l => l.text), plan.lines.map(l => l.text));
  // control: a need nobody made is not promised (no stand-in waved through)
  assert.deepEqual(madePlan(structuredClone(plan), needs, []).lines[0].must_show, [{ kind: 'figure' }]);
  // control: 'cape' never matches 'escape'
  assert.deepEqual(madePlan({ lines: [{ must_show: [] }] }, { lines: [{ must_show: [{ kind: 'prop', name: 'escape hatch' }] }] }, [{ need: 'cape', kit: 'x/cape' }]).lines[0].must_show, []);
});

test('buildFilm: a made prop stands clear of the lead by its size, once per place, and the act holds it', async () => {
  const { buildFilm } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const S = JSON.parse(fs.readFileSync(new URL('../fixtures/voice-director/bulls-r2.json', import.meta.url), 'utf8'));
  let t = 0; const words = S.lines.flatMap(l => l.text.replace(/"/g, ' ').split(/\s+/).filter(Boolean).map((w, i) => ({ line: l.id, i, word: w, t0: t, t1: (t += 0.3), est: false })));
  const plan = structuredClone(S); plan.lines[1].must_show.push({ kind: 'prop', name: 'x/bull' }); plan.lines[2].must_show.push({ kind: 'prop', name: 'x/bull' });
  const B = buildFilm(plan, words, 'test', 30, [], { dims: { 'x/bull': [2.4, 0.8, 1.5] } });
  const P = B.promises.filter(p => p.name === 'x/bull');
  assert.equal(P.length, 2); assert.deepEqual(P[0].at, P[1].at); assert.equal(P[0].h, 1.5);
  assert.ok(Math.abs(P[0].at[0]) >= 1.8 - 1e-9);   // 0.6 + 2.4 / 2 from the lead at x 0
  assert.equal((B.files['reel.js'].match(/x\/bull/g) || []).length >= 1, true);
});

test('made props: held by the act that promises them again, a new one past 4 m, the longest need wins, no duplicates', async () => {
  const { buildFilm } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const { visualNeeds, madePlan } = await import('../../styles/stick-man/tools/run/oneline-stations.mjs');
  const S = JSON.parse(fs.readFileSync(new URL('../fixtures/voice-director/bulls-r2.json', import.meta.url), 'utf8'));
  let t = 0; const words = S.lines.flatMap(l => l.text.replace(/"/g, ' ').split(/\s+/).filter(Boolean).map((w, i) => ({ line: l.id, i, word: w, t0: t, t1: (t += 0.3), est: false })));
  const plan = structuredClone(S); plan.lines.forEach((l, i) => { l.time = i < 6 ? 'day' : 'night'; });
  plan.lines[4].must_show.push({ kind: 'prop', name: 'x/bull' }); plan.lines[7].must_show.push({ kind: 'prop', name: 'x/bull' });
  const B = buildFilm(plan, words, 'test', 30, [], { dims: { 'x/bull': [2.4, 0.8, 1.5] } });
  const held = Object.values(B.files).filter(v => v.includes('x/bull')).length;   // one file per act
  const P = B.promises.filter(p => p.name === 'x/bull'), acts = B.acts.length;
  assert.equal(P.length, 2);
  assert.equal(acts, 2); assert.deepEqual(P[0].at, P[1].at); assert.equal(held, 2, 'each act that promises the reused prop holds it');
  // the longest need that fits; a prop already listed is not added twice
  const needs = visualNeeds({ lines: [{ must_show: [{ kind: 'prop', name: 'bull horn' }], props: ['bull horn', 'bull'] }] });
  assert.equal(needs.lines[0].must_show.length, 2);
  const out = madePlan({ lines: [{ must_show: [] }] }, needs, [{ need: 'bull', kit: 'x/bull' }, { need: 'bull horn', kit: 'x/horn' }]);
  assert.deepEqual(out.lines[0].must_show.map(m => m.name), ['x/horn', 'x/bull']);
  assert.deepEqual(madePlan(out, needs, [{ need: 'bull', kit: 'x/bull' }, { need: 'bull horn', kit: 'x/horn' }]).lines[0].must_show.map(m => m.name), ['x/horn', 'x/bull']);
});

test('--stations on refuses the world and hero layers before any work; dry and off do not trip it', async () => {
  const { spawnSync } = await import('node:child_process');
  const ONE = new URL('../../styles/stick-man/tools/run/oneline.mjs', import.meta.url).pathname;
  const go = (...a) => spawnSync(process.execPath, [ONE, 'x', '--format', 'no-such-format', ...a], { encoding: 'utf8', timeout: 20000, cwd: os.tmpdir() });
  for (const layer of ['world', 'hero']) { const r = go('--stations', 'on', '--layers', layer); assert.equal(r.status, 2); assert.match(r.stderr, /street set only/); }
  const dry = go('--stations', 'dry', '--layers', 'world'); assert.equal(dry.status, 2); assert.doesNotMatch(dry.stderr, /street set only/);   // the unknown format stops it, after the guard, before any work
});

test('the static assetdoctor leaves out only what needs dailies; any other miss or fail stops the prop', async () => {
  const { staticDoctor } = await import('../../styles/stick-man/tools/run/oneline-stations.mjs');
  const ok = { id: 'height', state: 'PASS', why: '1.54 m' }, na = { id: 'file', state: 'N/A', why: 'code-built' };
  const hg = { id: 'handgrip', state: 'UNMEASURED', why: 'no dailies (--dailies <dir> with rows.jsonl)' }, val = { id: 'value', state: 'UNMEASURED', why: 'no dailies (--dailies <dir> with dailies.mp4)' };
  assert.equal(staticDoctor({ results: [ok, na, hg, val] }).state, 'PASS');   // gd3-bullsb-0103's bull
  assert.equal(staticDoctor({ results: [ok, hg, { id: 'front', state: 'FAIL', why: 'faces +y' }] }).state, 'FAIL');
  assert.equal(staticDoctor({ results: [ok, { id: 'collide', state: 'UNMEASURED', why: 'no boxes' }] }).state, 'UNMEASURED');
  assert.equal(staticDoctor({ results: [hg, val] }).state, 'UNMEASURED');   // nothing measured is never a pass
  assert.equal(staticDoctor({ results: [] }).state, 'UNMEASURED');
});
