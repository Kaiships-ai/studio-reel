// The limit ledger (C1 lesson #208 r3: "GAP_CM 2.4 passes all tests"): every limit a gate judges against is pinned in
// limits.lock.json with its value. A limit may get tighter; loosening it (or dropping it, or changing a limit that has no
// tighter side) needs a row { limit, from, to, page, by: 'Kai' } in limits.approvals.json, `page` being the claude.ai
// before|after he looked at. `by: 'Kai'` is a string any agent can write, so Kai checks those rows (and the lock) in the
// PR diff before he merges, as with test/golden/approvals.json.
//   node styles/stick-man/tools/gates/ledger.mjs            check (pre-push, test/unit/limit-ledger.test.mjs): exit 1 on a fault
//   node styles/stick-man/tools/gates/ledger.mjs --write    pin the files' values in the lock; refuses while a fault stands
// A limit is a leaf of a limits file (a number, a string, a list item), named <file>#/<json pointer>; prose (`about`,
// `why`, `from`, `frames` strings) is not a limit. Which way a limit loosens is LOOSER below; any other limit loosens
// with any change. The gates' in-code limits must equal their file's (a gate reads its limits from its limits file).
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
export const LOCK = path.join(HERE, 'limits.lock.json'), APPROVALS = path.join(HERE, 'limits.approvals.json');
// the limits files the ledger covers, repo relative
export const FILES = Object.freeze(['styles/stick-man/tools/gates/handgrip.limits.json', 'styles/stick-man/kit/compat-limits.json']);
const PROSE = new Set(['about', 'why', 'from', 'frames']);
// 'higher': raising it loosens (a fault is a measure over it); 'lower': lowering it loosens. Every other limit: 'any'.
export const LOOSER = Object.freeze({
  'handgrip.limits.json#/GAP_CM': 'higher',
  'handgrip.limits.json#/control/move_cm': 'higher',          // the known-bad control moves the tin this far: further is easier to fail
  'compat-limits.json#/clip/ARM_MM': 'higher', 'compat-limits.json#/clip/FOLD': 'higher', 'compat-limits.json#/clip/SOLID_MM': 'higher',
  'compat-limits.json#/clip/TORSO_MM': 'higher', 'compat-limits.json#/clip/ARM_IN': 'higher',
  'compat-limits.json#/clip/AREA/0': 'lower', 'compat-limits.json#/clip/AREA/1': 'higher',
  'compat-limits.json#/mark/cover': 'higher',
});
// a new limit under these grows what passes (an accepted clip, an approved face): it needs Kai like a loosening
const GROWS = ['compat-limits.json#/accepted/', 'compat-limits.json#/face/approved/'];
export const ARTIFACT = /^https:\/\/claude\.ai\/(code\/)?artifact\/[\w-]+$/;

/** a limits file's JSON -> { '<file>#/<pointer>': value } for every leaf that is a limit */
export function leaves(file, json) {
  const out = {}, walk = (v, p, key) => {
    if (v !== null && typeof v === 'object') { for (const [k, x] of Object.entries(v)) walk(x, `${p}/${k}`, k); return; }
    if (typeof v === 'string' && PROSE.has(key)) return;
    out[`${path.basename(file)}#${p}`] = v;
  };
  walk(json, '', null);
  return out;
}
export const current = (root = ROOT) => Object.assign({}, ...FILES.map(f => leaves(f, JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')))));

const key = v => JSON.stringify(v ?? null);
export const shaOf = (id, e) => crypto.createHash('sha256').update(`${id}\0${e.looser}\0${key(e.value)}`).digest('hex').slice(0, 12);
const tighter = (looser, from, to) => typeof from === 'number' && typeof to === 'number' && (looser === 'higher' ? to < from : looser === 'lower' ? to > from : false);
// approval rows chain from the pinned value to the current one (from: null for a new limit, to: null for a dropped one)
function approved(rows, id, from, to) {
  const ok = rows.filter(a => a && a.by === 'Kai' && a.limit === id && 'from' in a && 'to' in a && ARTIFACT.test(a.page || ''));
  const seen = new Set([key(from)]); let at = key(from);
  for (let moved = true; moved && at !== key(to);) { moved = false; for (const a of ok) if (key(a.from) === at && !seen.has(key(a.to))) { at = key(a.to); seen.add(at); moved = true; } }
  return at === key(to);
}
const ASK = 'needs a row { limit, from, to, page, by: \'Kai\' } in styles/stick-man/tools/gates/limits.approvals.json: publish the before|after as a claude.ai artifact, Kai approves it, then node styles/stick-man/tools/gates/ledger.mjs --write';

/** lock, current leaves, approval rows -> [{ limit, why }] */
export function ledgerFaults(lock, cur, approvals) {
  const out = [], fault = (limit, why) => out.push({ limit, why });
  for (const [id, e] of Object.entries(lock.limits || {})) {
    if (e.sha !== shaOf(id, e)) { fault(id, `the lock entry was edited by hand (sha ${e.sha}, its value hashes to ${shaOf(id, e)}): only ledger.mjs --write pins a limit`); continue; }
    if ((LOOSER[id] || 'any') !== e.looser) { fault(id, `pinned as loosening '${e.looser}', ledger.mjs says '${LOOSER[id] || 'any'}': a limit's direction changes only with Kai (relock with --write after his row)`); continue; }
    if (!(id in cur)) { if (!approved(approvals, id, e.value, null)) fault(id, `dropped (was ${key(e.value)}): ${ASK}`); continue; }
    const v = cur[id];
    if (key(v) === key(e.value) || tighter(e.looser, e.value, v) || approved(approvals, id, e.value, v)) continue;
    fault(id, `loosening ${key(e.value)} -> ${key(v)} ${e.looser === 'any' ? '(this limit has no tighter side: any change loosens it) ' : ''}${ASK}`);
  }
  for (const [id, v] of Object.entries(cur)) {
    if (id in (lock.limits || {})) continue;
    if (GROWS.some(p => id.startsWith(p)) && !approved(approvals, id, null, v)) fault(id, `new ${key(v)}, and a new entry here lets more pass: ${ASK}`);
    else if (!GROWS.some(p => id.startsWith(p))) fault(id, 'not in the ledger: pin it with node styles/stick-man/tools/gates/ledger.mjs --write');
  }
  return out;
}

/** the gates' in-code limits against their files: [{ limit, why }] */
export async function codeFaults(cur = current()) {
  const out = [], file = cur['handgrip.limits.json#/GAP_CM'];
  const hg = await import('./handgrip.mjs'), fits = await import('./fits.mjs');
  for (const [where, v] of [['handgrip.mjs GAP_CM', hg.GAP_CM], ['handgrip.mjs gate.limits.GAP_CM', hg.gate.limits.GAP_CM.value], ['fits.mjs GAP_CM', fits.GAP_CM]])
    if (v !== file) out.push({ limit: 'handgrip.limits.json#/GAP_CM', why: `${where} is ${v}, the file says ${file}: a gate reads its limits from its limits file` });
  return out;
}

const readJSON = (f, dflt) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : dflt;
export const NOTE = 'Written by ledger.mjs --write, never by hand (each entry carries a sha). A tighter value passes; a looser one needs a row by Kai in limits.approvals.json.';
export function relock(cur) {
  const limits = {};
  for (const id of Object.keys(cur).sort()) { const e = { looser: LOOSER[id] || 'any', value: cur[id] }; limits[id] = { ...e, sha: shaOf(id, e) }; }
  return { note: NOTE, files: FILES, limits };
}

async function main(argv) {
  if (argv.includes('--write') && !fs.existsSync(LOCK)) {   // the first pin: the values as they stand on main
    fs.writeFileSync(LOCK, `${JSON.stringify(relock(current()), null, 1)}\n`); console.log(`ledger: first pin of ${Object.keys(current()).length} limits`); return 0;
  }
  const lock = readJSON(LOCK, { limits: {} }), approvals = readJSON(APPROVALS, []), cur = current();
  const faults = [...ledgerFaults(lock, cur, approvals), ...await codeFaults(cur)];
  for (const f of faults) console.error(`LIMIT ${f.limit}: ${f.why}`);
  if (argv.includes('--write')) {
    if (faults.some(f => !/not in the ledger/.test(f.why))) { console.error('ledger: refused, nothing written'); return 1; }
    fs.writeFileSync(LOCK, `${JSON.stringify(relock(cur), null, 1)}\n`);
    console.log(`ledger: pinned ${Object.keys(cur).length} limits in ${path.relative(ROOT, LOCK)}`);
    return 0;
  }
  console.log(faults.length ? `ledger FAIL (${faults.length} of ${Object.keys(cur).length} limits)` : `ledger PASS (${Object.keys(cur).length} limits pinned, none looser)`);
  return faults.length ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await main(process.argv.slice(2)));
