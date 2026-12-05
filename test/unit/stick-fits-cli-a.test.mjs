// tier: heavy
// The fits table (styles/stick-man/kit/compat.json, its reader kit/cast/compat.js, its tool tools/gates/fits.mjs): which person, clip,
// face, hat and prop go together, measured, and a gate nobody can talk round.
// Split in four so the legs run them side by side: the gate run as a command (fits.mjs, which stamps the commit it ran at, so these
// files run on every change) is in stick-fits-cli-{a,b,c}.test.mjs, this one tampering with a table; the rest is in stick-fits.test.mjs.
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
test('tampering: un-block a bad pair, remove a row, dress the figure in another outfit, loosen the limits: the gate fails each', () => {
  const r = reel([key('Idle_Stand_Loop')], { clips: ['Gest_Wave_Loop'] }), rows = [row('Idle_Stand_Loop'), row('Gest_Wave_Loop'), row('Gest_Clap_Loop', 'blocked')]; assert.equal(gate(r, rows).code, 0);
  const red = (rr, rs, o, why) => { const x = gate(rr, rs, o); assert.equal(x.code, 1, x.out); assert.match(x.out, why); };
  red(r, [rows[0], rows[1], { ...rows[2], verdict: 'pass' }], {}, /Gest_Clap_Loop.*pass.*2\.6/); red(r, [rows[0], { ...rows[1], bad: 4 }], {}, /Gest_Wave_Loop.*pass.*4 bad frames/); red(r, [rows[0]], {}, /untested.*Gest_Wave_Loop/);
  red(reel([key('Idle_Stand_Loop')], { costume: ['job:office', 'scarf:navy'] }), rows, {}, /untested.*scarf/); red(r, rows, { limits: '0'.repeat(16) }, /limits/); red(r, [...rows, row('Gest_Talk_Loop', 'fail')], {}, /fail/); red(r, [...rows, rows[0]], {}, /twice/);
  const K2 = C.personKey({ outfit: ['coat'] }); red(r, [...rows, { ...row('Move_Run_Fwd_Loop'), pair: C.pair('clip', K2, 'Move_Run_Fwd_Loop') }], {}, /Move_Run_Fwd_Loop.*clothsafe/);
  red(r, [...rows, { ...row('Idle_Sit_Loop', 'accepted'), number: 7, unit: 'cm' }], {}, /Idle_Sit_Loop.*accepted/); red(r, [...rows, { ...row('Move_Walk_Fwd_Loop', 'accepted'), number: 7.4, unit: 'cm' }], {}, /Move_Walk_Fwd_Loop.*accepted/);
});

// ------------------------------------------------------------------ a measurement's verdict
