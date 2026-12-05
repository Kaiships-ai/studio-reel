// tier: heavy
// The fits table (styles/stick-man/kit/compat.json, its reader kit/cast/compat.js, its tool tools/gates/fits.mjs): which person, clip,
// face, hat and prop go together, measured, and a gate nobody can talk round.
// Split in four so the legs run them side by side: the gate run as a command (fits.mjs, which stamps the commit it ran at, so these
// files run on every change) is in stick-fits-cli-{a,b,c}.test.mjs, this one broken films, writing a person, props and marks, and the real table; the rest is in stick-fits.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
 import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ROOT, run } from '../../kit/env.mjs';

const KIT = path.join(ROOT, 'styles/stick-man/kit');

const C = await import('../../styles/stick-man/kit/cast/compat.js');
const TABLE = JSON.parse(fs.readFileSync(path.join(KIT, 'compat.json'), 'utf8'));

// ------------------------------------------------------------------ the tool
const FITS = path.join(ROOT, 'styles/stick-man/tools/gates/fits.mjs');
const fits = (args, o = {}) => { const r = run('node', [FITS, ...args], { capture: true, ...o }); return { code: r.status, out: r.stdout + r.stderr }; };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fits-'));
const film = (files, dir = tmp()) => { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof s === 'string' ? s : `export default ${JSON.stringify(s)};\n`); } return dir; };
const KEY = C.personKey({ outfit: ['job:office'] }), row = (clip, verdict = 'pass', o = {}) => ({ pair: C.pair('clip', KEY, clip), kind: 'clip', verdict, number: verdict === 'pass' ? -20 : 2.6, unit: 'mm of a trim in an arm', bad: 0, commit: 'f539f1f2', ...(verdict === 'pass' ? {} : { why: 'w' }), ...o });
const table = (rows, o = {}) => { const f = path.join(tmp(), 'compat.json'); fs.writeFileSync(f, JSON.stringify({ version: 1, limits: TABLE.limits, rows, ...o })); return f; };
const reel = (anim, o = {}) => ({ name: 'street', cast: { amy: { spec: 'KAI', costume: ['job:office'], ...o } }, anim: { amy: anim } }), key = (clip, o = {}) => ({ f: 0, clip, ...o });
const gate = (r, rows, o) => fits([film({ 'reel.js': r }), '--table', table(rows, o)]);
test('a film that cannot load is an error, not an empty cast: a broken reel, an unknown spec, a folder with no reel', () => {
  const ok = { 'a/reel.js': reel([key('Idle_Stand_Loop')]) }, t = table([row('Idle_Stand_Loop')]);
  assert.equal(fits([film(ok), '--table', t]).code, 0);
  for (const [bad, why] of [[{ ...ok, 'b/reel.js': 'throw new Error("boom")' }, /boom/], [{ ...ok, 'b/reel.js': 'export default 3' }, /no cast/], [{ ...ok, 'b/reel.js': { name: 'x', cast: { z: { spec: 'NOBODY' } } } }, /NOBODY/]]) { const x = fits([film(bad), '--table', t]); assert.equal(x.code, 1, x.out); assert.match(x.out, why); }
  assert.notEqual(fits([tmp(), '--table', t]).code, 0); assert.notEqual(fits([]).code, 0);
});

// ------------------------------------------------------------------ a measurement's verdict
test('one command writes a person: --person, only the clips asked for, its rows whole and kept in a file', () => {
  const t = table([row('Gest_Clap_Loop', 'blocked')]), x = fits(['--person', JSON.stringify({ body: 'adult', outfit: ['job:office'] }), '--clips', 'Idle_Stand_Loop', '--table', t, '--no-controls']); assert.equal(x.code, 0, x.out);
  const rows = JSON.parse(fs.readFileSync(t, 'utf8')).rows; assert.deepEqual(rows.map(r => [r.pair.split('|')[2], r.verdict]), [['Gest_Clap_Loop', 'blocked'], ['Idle_Stand_Loop', 'pass']]);
  const y = fits([film({ 'reel.js': reel([key('Idle_Stand_Loop')]) }), '--table', table([]), '--measure', '--no-controls']); assert.equal(y.code, 0, y.out); assert.match(y.out, /1 pair.*1 pass/);
  assert.notEqual(fits(['--person', '{"body":"giant"}', '--table', t, '--no-controls']).code, 0); assert.notEqual(fits(['--person', '{"body":"adult"}', '--clips', 'No_Such_Clip', '--table', t, '--no-controls']).code, 0);
  const z = fits(['--person', '{"body":"adult"}', '--clips', 'Idle_Stand_Loop', '--no-controls']); assert.notEqual(z.code, 0, "the committed table is never written without the controls"); assert.match(z.out, /controls/);
});
test('a film that skips film.js still asks its hand props (x_hp keys) and its marks (a mark: beat, a feeling with marks) under a hat', () => {
  const K = [key('Idle_Stand_Loop'), { f: 10, x_hpR_phone: 1 }], hat = { costume: ['job:office', 'cap:police'] }, hk = C.personKey({ outfit: ['job:office', 'cap:police'] }), ok = { ...row('Idle_Stand_Loop'), pair: C.pair('clip', hk, 'Idle_Stand_Loop') };
  const r = { ...reel(K, hat), beats: [{ who: 'amy', f: 20, mark: 'anger' }] }, hand = { ...ok, pair: C.pair('hand', 'phone', 'adult', 'hand'), kind: 'hand', number: 0 }, mark = { ...ok, pair: C.pair('mark', 'bold:anger', 'cap:police'), kind: 'mark', number: 0 };
  let x = gate(r, [ok]); assert.equal(x.code, 1, x.out); assert.match(x.out, /hand\|phone\|adult\|hand/); assert.match(x.out, /mark\|bold:anger\|cap:police/);
  x = gate(r, [ok, hand, mark]); assert.equal(x.code, 0, x.out);
  assert.equal(gate(reel(K, { costume: ['job:office'] }), [row('Idle_Stand_Loop'), hand]).code, 0, 'no hat: no mark pair');
});
test('tampering with the REAL committed table: un-blocking a row, removing a row, a garment it never measured each fail the gate; untouched it passes', () => {
  const real = TABLE.rows, K = [key('Idle_Stand_Loop'), key('Gest_Wave_Loop')], who = { costume: ['sweater:sky'] }, k = C.personKey({ outfit: ['sweater'], });
  const ok = gate(reel(K, who), real); assert.equal(ok.code, 0, ok.out);
  const blockedOf = real.find(r => r.verdict === 'blocked' && r.pair.startsWith(`clip|${k}|`)); assert.ok(blockedOf, `a blocked row of ${k}`);
  const un = gate(reel([...K, key(blockedOf.pair.split('|')[2])], who), real.map(r => (r === blockedOf ? { ...r, verdict: 'pass', number: 0, bad: 0 } : r))); assert.equal(un.code, 1, un.out); assert.match(un.out, /pass, but/);
  const gone = gate(reel(K, who), real.filter(r => r.pair !== `clip|${k}|Gest_Wave_Loop`)); assert.equal(gone.code, 1); assert.match(gone.out, /no row: not measured/);
  const odd = gate(reel(K, { costume: ['sweater:sky', 'cardigan:plum', 'scarf:rose', 'tie'] }), real); assert.equal(odd.code, 1); assert.match(odd.out, /untested/);
});
