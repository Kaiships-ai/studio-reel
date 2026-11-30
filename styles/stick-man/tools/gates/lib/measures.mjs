// What the dbg rows measure, and the version of each measure. A measure is a row field (held, grips) written by the page
// (engine/play.js) from engine code; its version is a hash of that code and everything it imports inside the kit, so an
// edit to the code makes every row written before it stale. shot.mjs --dbg stamps each row with `mv` (field -> version);
// a gate on lib/gate.mjs judges a row whose stamp differs from the current code as unmeasured ("make the rows again").
// Rows written before the stamp carry no `mv`: they are judged by the gate's own older-measure rule (handgrip: anchor).
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STICK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

// row field -> the code that measures it (styles/stick-man relative); the hash follows its imports
export const MEASURES = Object.freeze({
  held: Object.freeze(['engine/grip.js']),
  grips: Object.freeze(['engine/grip.js']),
  // actors[n]: the face's stretch and lag (faces.js stats), its roll and how much of it the lens sees (cast.js)
  faceStretch: Object.freeze(['engine/faces.js']),
  faceLag: Object.freeze(['engine/faces.js']),
  faceRoll: Object.freeze(['engine/cast.js']),
  faceVis: Object.freeze(['engine/cast.js']),
  // text: each overlay word and caption box with its contrast `cr` (overlays.js boxes(), captions.js boxAt())
  text: Object.freeze(['engine/overlays.js', 'engine/captions.js']),
});

const resolve = (spec, from) => {
  if (spec.startsWith('.')) return path.resolve(path.dirname(from), spec);
  return spec.startsWith('#') ? fileURLToPath(import.meta.resolve(spec)) : null;   // the kit's import map; a package (three) is not the kit's code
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
/** the version of the code in `files` (styles/stick-man relative) and everything it imports inside the kit */
export function codeVersion(files) {
  const key = JSON.stringify(files);
  if (!cache.has(key)) {
    const h = crypto.createHash('sha256');
    for (const f of closure(files)) h.update(path.relative(STICK, f)).update('\0').update(fs.readFileSync(f)).update('\0');
    cache.set(key, h.digest('hex').slice(0, 12));
  }
  return cache.get(key);
}
export function measureVersion(field) {
  const files = MEASURES[field]; if (!files) throw new Error(`no measure "${field}" in lib/measures.mjs (${Object.keys(MEASURES).join(', ')})`);
  return codeVersion(files);
}
export const measureVersions = () => Object.fromEntries(Object.keys(MEASURES).map(k => [k, measureVersion(k)]));
