// tier: heavy (~147 s)
// The hair rows' stamp (hair-stamp.mjs), proven on a copy of the repo: a style's geometry or a clip's keys move the stamp of their
// rows only, the limit, the torso's triangles and the verdict code every row, a renamed function or a comment none. Split out of
// stick-hair-body.test.mjs (which checks every row's stamp against today's) so each file fits test/tier.mjs's 480 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { hairStamps, MARK } from './hair-stamp.mjs';

const NOW = await hairStamps({ styles: ['side', 'crop'], clips: ['Adult_Gest_NodYes_Once', 'Adult_Idle_LookAround_Loop'] });
// on a copy of the repo (styles/stick-man, kit, the test helpers): two styles through two clips, each edit undone after
test('control: a style\'s geometry and a clip\'s keys move their rows\' stamps only; a renamed function and a comment move none', () => {
  const ROOT = fileURLToPath(new URL('../..', import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hair-stamp-'));
  try {
    for (const d of ['styles/stick-man', 'kit']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true, filter: f => !/node_modules|\.pixi/.test(path.relative(ROOT, f)) });
    fs.mkdirSync(path.join(tmp, 'test/unit'), { recursive: true });
    for (const f of fs.readdirSync(path.join(ROOT, 'test/unit'))) if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) fs.copyFileSync(path.join(ROOT, 'test/unit', f), path.join(tmp, 'test/unit', f));
    fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json')); fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(tmp, 'node_modules'));
    const run = () => { const o = execFileSync(process.execPath, [path.join(tmp, 'test/unit/hair-stamp.mjs'), '--styles', 'side,crop', '--clips', 'Adult_Gest_NodYes_Once,Adult_Idle_LookAround_Loop'], { cwd: tmp, encoding: 'utf8' }); return JSON.parse(o.slice(o.lastIndexOf(MARK) + MARK.length)); };
    const moved = (f, a, b) => { const p = path.join(tmp, f), was = fs.readFileSync(p, 'utf8'); assert.ok(was.includes(a), `${f}: ${a}`); fs.writeFileSync(p, was.split(a).join(b));
      try { const got = run(); return Object.keys(got).filter(k => got[k] !== base[k]).sort(); } finally { fs.writeFileSync(p, was); } };
    const base = run();
    assert.deepEqual(Object.fromEntries(Object.keys(base).map(k => [k, NOW[k]])), base, 'the copy stamps as the repo does');
    assert.deepEqual(moved('styles/stick-man/kit/cast/hair.js', 'lift: 0.050, tips: 0.050, part: 0.17', 'lift: 0.060, tips: 0.050, part: 0.17'),
      ['hair|side|Gest_NodYes_Once', 'hair|side|Idle_LookAround_Loop'], 'side\'s locks lifted: side\'s rows only');
    assert.deepEqual(moved('styles/stick-man/motion-lib/acts/Gest_NodYes_Once.js', 'tilt: 0.2 }', 'tilt: 0.3 }'),
      ['hair|crop|Gest_NodYes_Once', 'hair|side|Gest_NodYes_Once'], 'the nod\'s tilt changed: the nod\'s rows only');
    assert.deepEqual(moved('styles/stick-man/kit/cast/hair.js', 'lerpA', 'lerpAlong'), [], 'a function renamed in hair.js');
    assert.deepEqual(moved('styles/stick-man/motion-lib/acts/Gest_NodYes_Once.js', '// A plain yes nod.', '// A plain yes nod, edited.'), [], 'a comment in a clip');
    assert.deepEqual(moved('test/unit/hair-measure.mjs', 'export const HAIR_IN_MM = 4;', 'export const HAIR_IN_MM = 5;').length, 4, 'the limit changed: every row');
    assert.deepEqual(moved('styles/stick-man/engine/cast.js', 'const g = lathe(pr, 64); g.scale(1, 1, T.depth);', 'const g = lathe(pr, 64); g.scale(1, 1, T.depth); g.index.array.reverse();').length, 4, 'the torso\'s triangles rewound, its vertices kept: every row');
    assert.deepEqual(moved('styles/stick-man/tools/gates/fits_kinds.mjs', 'Math.max(-100, +x.mm.toFixed(1))', 'Math.max(-100, +x.mm.toFixed(2))').length, 4, 'the verdict code (hairRows) changed: every row');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

