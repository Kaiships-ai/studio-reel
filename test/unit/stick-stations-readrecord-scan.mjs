import fs from 'node:fs'; import path from 'node:path';

export const SCANNED = ['styles/stick-man/tools/gates', 'styles/stick-man/stations'];
export const READER = 'styles/stick-man/tools/gates/lib/readrecord.mjs';
export const ALLOW = 'test/fixtures/readrecord-allow.json';
const RAW = /\bJSON\.parse\s*\(|\breadJson\s*\(/g;

const walk = (root, dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => {
  const rel = path.posix.join(dir, e.name);
  return e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(root, rel)) : /\.m?js$/.test(e.name) ? [rel] : [];
});

export function rawReads(root) {
  const out = {};
  for (const f of SCANNED.flatMap(d => walk(root, d))) {
    if (f === READER) continue;
    const n = (fs.readFileSync(path.join(root, f), 'utf8').match(RAW) || []).length;
    if (n) out[f] = n;
  }
  return out;
}

export function scanFaults(root, allow) {
  const got = rawReads(root), faults = [];
  for (const [f, n] of Object.entries(got)) {
    const may = allow[f] || 0;
    if (n > may) faults.push(`${f}: ${n} raw JSON.parse/readJson reads, ${may} allowed. Read a gate or station input with readRecord, readLines or parseRecord from ${READER}: { ok, value } or { ok: false, why } (UNMEASURED), never a throw.`);
  }
  for (const [f, may] of Object.entries(allow)) {
    if ((got[f] || 0) < may) faults.push(`${f}: ${got[f] || 0} raw reads, the allow-list in ${ALLOW} says ${may}: lower it (it only shrinks).`);
  }
  return faults;
}

export function growFaults(base, allow) {
  if (!base) return [];
  return Object.entries(allow).filter(([f, n]) => n > (base[f] || 0)).map(([f, n]) => `${f}: ${ALLOW} allows ${n} raw reads, the base branch ${base[f] || 0}. The list only shrinks: read the input with readRecord, readLines or parseRecord from ${READER}.`);
}
