// What the dbg rows measure, and the version of each measure. A measure is a row field (held, grips) written by the page
// (engine/play.js) from engine code; its version is a hash of that code and everything it imports inside the kit, so an
// edit to the code makes every row written before it stale. shot.mjs --dbg stamps each row with `mv` (field -> version);
// a gate on lib/gate.mjs judges a row whose stamp differs from the current code as unmeasured ("make the rows again").
// Rows written before the stamp carry no `mv`: they are judged by the gate's own older-measure rule (handgrip: anchor).
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STICK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ALIAS = Object.entries(JSON.parse(fs.readFileSync(path.join(STICK, 'package.json'), 'utf8')).imports || {})
  .map(([k, v]) => [k.replace(/\*$/, ''), path.join(STICK, v.replace(/\*$/, ''))]);

// row field -> the code that measures it (styles/stick-man relative); the hash follows its imports
export const MEASURES = Object.freeze({
  held: Object.freeze(['engine/grip.js']),
  grips: Object.freeze(['engine/grip.js']),
});

const resolve = (spec, from) => {
  if (spec.startsWith('.')) return path.resolve(path.dirname(from), spec);
  const a = ALIAS.find(([k]) => spec.startsWith(k));
  return a ? a[1] + spec.slice(a[0].length) : null;            // a package (three): not the kit's code
};
// the files `files` import inside the kit, themselves included, sorted
export function closure(files) {
  const seen = new Set(), todo = files.map(f => path.join(STICK, f));
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/^\s*(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) {
      const r = resolve(m[1] || m[2], f); if (r && fs.existsSync(r)) todo.push(r);
    }
  }
  return [...seen].sort();
}

const cache = new Map();
export function measureVersion(field) {
  const files = MEASURES[field]; if (!files) throw new Error(`no measure "${field}" in lib/measures.mjs (${Object.keys(MEASURES).join(', ')})`);
  if (!cache.has(field)) {
    const h = crypto.createHash('sha256');
    for (const f of closure(files)) h.update(path.relative(STICK, f)).update('\0').update(fs.readFileSync(f)).update('\0');
    cache.set(field, h.digest('hex').slice(0, 12));
  }
  return cache.get(field);
}
export const measureVersions = () => Object.fromEntries(Object.keys(MEASURES).map(k => [k, measureVersion(k)]));
