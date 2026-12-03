// oneline.mjs --stations (oneline-stations.mjs, GĐ2 02/12): every station writes its row; dry runs only the stations that
// cost nothing and lists the rest with their commands; a prop not made within its cap stops the run (never a lower bar).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { inKit, inPantry, staticState, runStations, stationBoard, bibleText, machine, draftPlan } from '../../styles/stick-man/tools/run/oneline-stations.mjs';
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
  assert.equal(machine('kienbeovls-MacBook-Air-2.local'), 'Air'); assert.equal(machine('Mac-Pro.local'), 'Pro');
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
    assert.match(of('make-prop', 'pigeon').cmd, /\/make-prop freeze\/pigeon pigeon.*Path: CODE.*Build it in this checkout .*no new worktree, no commit, no PR/, 'the chain reads the prop from the film\'s checkout next');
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

test('hold (heroprop): a prop the maker cannot make holds its need and the run goes on to the next (control: without hold it stops)', async () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-')), quick = path.join(bin, 'quick');
  fs.writeFileSync(quick, '#!/bin/sh\necho \'{"total_cost_usd":0.5}\'\n'); fs.chmodSync(quick, 0o755);
  const two = [['L01', 'pigeon'], ['L02', 'goblet']], F = film(two), G = film(two);
  png(path.join(F.refs, 'goblet.jpg'), 72, 128, 90); png(path.join(G.refs, 'goblet.jpg'), 72, 128, 90);
  try {
    const rows = await runStations({ ...F, mode: 'on', claude: quick, cap: 1, hold: true });
    const made = rows.filter(r => r.station === 'make-prop');
    assert.deepEqual(made.map(r => [r.item.replace(/^M\d+-/, ''), r.state]).sort(), [['goblet', 'FAIL'], ['pigeon', 'FAIL']], 'both tried, both held');
    assert.ok(!rows.some(r => r.station === 'pantry'), 'nothing counted');
    await assert.rejects(runStations({ ...G, mode: 'on', claude: quick, cap: 1 }), /not in the kit catalog after the maker/);
    assert.equal(G.LOG.stations.filter(r => r.station === 'make-prop').length, 1, 'without hold the first stops the run');
  } finally { for (const d of [F.FILM, G.FILM, bin]) fs.rmSync(d, { recursive: true, force: true }); }
});

test('sets: false leaves the place\'s set out of the station board (the place step gave it)', () => {
  const plan = { places: [{ id: 'ring', what: 'a village bullring' }], lines: [{ id: 'L01', world: 'ring', must_show: [{ kind: 'prop', name: 'cape' }] }] }, SB = { shots: [{ id: 'SH010', lines: ['L01'], size: 'MS' }] };
  assert.equal(stationBoard(plan, SB, 'f').shots[0].set, 'a village bullring');
  assert.equal(stationBoard(plan, SB, 'f', new Set(), { sets: false }).shots[0].set, undefined);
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

test('the doctor before the dailies passes on its static rows: a dailies condition is left to the dailies step, anything else unmeasured or failed is not', () => {
  const V = (...rows) => ({ results: [{ id: 'budget', state: 'PASS' }, ...rows] }), noD = { id: 'value', state: 'UNMEASURED', why: 'no dailies (--dailies <dir> with dailies.mp4)' };
  assert.equal(staticState(V(noD, { id: 'handgrip', state: 'UNMEASURED', why: 'no dailies (--dailies <dir> with rows.jsonl)' })), 'PASS');
  assert.equal(staticState(V(noD, { id: 'front', state: 'UNMEASURED', why: 'no FRONT card' })), 'UNMEASURED');
  assert.equal(staticState(V(noD, { id: 'catalog', state: 'FAIL', why: "no prop 'bulls/cape'" })), 'FAIL');
});

test('the pantry count runs in a fresh process: a kept row the repo holds counts, an id it lacks does not', async () => {
  const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
  const kept = (await loadPantry()).find(p => p.id.startsWith('accepted/'));
  assert.ok(kept, 'the repo pantry holds an accepted row');
  assert.equal(inPantry(kept.id), true);
  assert.equal(inPantry('accepted/no-film/M01-nothing/nothing.built.json/v1'), false);
});

test('a prop the kit already has is not made again: the catalog is asked in a fresh process (the air6 run skipped all four makers)', () => {
  assert.equal(inKit('bulls/tablecloth'), true); assert.equal(inKit('bulls/capote'), true);
  assert.equal(inKit('freeze/pigeon'), false);
});
