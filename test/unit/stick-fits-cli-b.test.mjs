// tier: heavy
// The fits table (styles/stick-man/kit/compat.json, its reader kit/cast/compat.js, its tool tools/gates/fits.mjs): which person, clip,
// face, hat and prop go together, measured, and a gate nobody can talk round.
// Split in four so the legs run them side by side: the gate run as a command (fits.mjs, which stamps the commit it ran at, so these
// files run on every change) is in stick-fits-cli-{a,b,c}.test.mjs, this one films that pass, fail or name no pair; the rest is in stick-fits.test.mjs.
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

test('a film passes only when every pair it lists has a usable row; exit 1 for a blocked pair, an untested pair, a pair with no row, by a key or by a `clips` list', () => {
  const ok = row('Idle_Stand_Loop'), bad = row('Gest_Clap_Loop', 'blocked'), K = [key('Idle_Stand_Loop')];
  const p = gate(reel(K), [ok]); assert.equal(p.code, 0, p.out); assert.match(p.out, /1 pair.*1 pass/);
  for (const [r, rows, why] of [[reel([...K, key('Gest_Clap_Loop')]), [ok, bad], /blocked.*Gest_Clap_Loop.*2\.6 mm/], [reel(K, { clips: ['Gest_Clap_Loop'] }), [ok, bad], /blocked.*Gest_Clap_Loop/], [reel([...K, key('Gest_Wave_Loop')]), [ok], /untested.*Gest_Wave_Loop/], [reel(K), [{ ...ok, verdict: 'untested', number: null, unit: null, why: 'x' }], /untested.*Idle_Stand_Loop/], [reel(K, { clips: [{ clip: 'Gest_Wave_Loop' }] }), [ok], /untested.*Gest_Wave/]]) { const x = gate(r, rows); assert.equal(x.code, 1, x.out); assert.match(x.out, why); }
});
test('zero pairs is not a pass: no cast, a cast with no keys, a figure whose keys were baked with no clip name', () => {
  const ok = row('Idle_Stand_Loop'), baked = Array.from({ length: 40 }, (_, f) => ({ f, pos: [0, 0], bob: 0 }));
  for (const r of [{ name: 'x', cast: {}, anim: {} }, reel([]), reel(baked)]) { const x = gate(r, [ok]); assert.equal(x.code, 1, x.out); assert.match(x.out, /no pair|names no clip/); }
  const mixed = gate(reel([key('Idle_Stand_Loop'), ...baked.map(k => ({ ...k, f: k.f + 300 }))]), [ok]); assert.equal(mixed.code, 1, 'one named clip does not cover forty baked frames'); assert.match(mixed.out, /no clip name/);
  assert.equal(gate(reel([...baked], { clips: ['Idle_Stand_Loop'] }), [ok]).code, 0, 'a `clips` list says what was baked');
});
test('a clip of another body is an adult copy: an elder with a key that does not say elder is red', () => {
  const dir = film({ 'reel.js': `import { SPECS } from '/styles/stick-man/engine/play.js'; import { bodySpec } from '/styles/stick-man/motion-lib/bodies.js'; SPECS.OLD = bodySpec({ name: 'o', shirt: [1, 1, 1], costume: ['sweater:sky'] }, 'elder');\nexport default { name: 'a', cast: { o: { spec: 'OLD' } }, anim: { o: [{ f: 0, clip: 'Idle_Breath_Loop', body: 'elder' }, { f: 90, clip: 'Idle_Stand_Loop' }] } };\n` });
  const k = C.personKey({ body: 'elder', outfit: ['sweater'] }), t = table(['Idle_Breath_Loop', 'Idle_Stand_Loop'].map(c => ({ ...row(c), pair: C.pair('clip', k, c) }))), x = fits([dir, '--table', t]);
  assert.equal(x.code, 1, x.out); assert.match(x.out, /adult clip.*elder/);
});

// ------------------------------------------------------------------ a measurement's verdict
