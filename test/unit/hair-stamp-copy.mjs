import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { MARK } from './hair-stamp.mjs';

export const STYLES = ['side', 'crop'], CLIPS = ['Adult_Gest_NodYes_Once', 'Adult_Idle_LookAround_Loop'];

// A scratch copy of the kit with the hair stamp computed once; `moved(file, a, b)` edits one file in the copy and names the stamp rows that change, proving the stamp reads that file.
export function stampCopy() {
  const ROOT = fileURLToPath(new URL('../..', import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hair-stamp-'));
  for (const d of ['styles/stick-man', 'kit']) fs.cpSync(path.join(ROOT, d), path.join(tmp, d), { recursive: true, filter: f => !/node_modules|\.pixi/.test(path.relative(ROOT, f)) });
  fs.mkdirSync(path.join(tmp, 'test/unit'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'test/unit'))) if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) fs.copyFileSync(path.join(ROOT, 'test/unit', f), path.join(tmp, 'test/unit', f));
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(tmp, 'package.json')); fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(tmp, 'node_modules'));
  const run = () => { const o = execFileSync(process.execPath, [path.join(tmp, 'test/unit/hair-stamp.mjs'), '--styles', STYLES.join(','), '--clips', CLIPS.join(',')], { cwd: tmp, encoding: 'utf8' }); return JSON.parse(o.slice(o.lastIndexOf(MARK) + MARK.length)); };
  const base = run();
  assert.equal(Object.keys(base).length, STYLES.length * CLIPS.length, 'the base stamp has one row per style and clip');
  const moved = (f, a, b) => { const p = path.join(tmp, f), was = fs.readFileSync(p, 'utf8'); assert.ok(was.includes(a), `${f}: ${a}`); fs.writeFileSync(p, was.split(a).join(b));
    try { const got = run(); return Object.keys(got).filter(k => got[k] !== base[k]).sort(); } finally { fs.writeFileSync(p, was); } };
  return { base, moved, done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}
