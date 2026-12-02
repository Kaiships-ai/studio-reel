// The limit ledger (C1 lesson #208 r3: "GAP_CM 2.4 passes all tests"): every limit in handgrip.limits.json,
// kit/compat-limits.json and props.limits.json (the kit prop load budget) is pinned in limits.lock.json. The values are
// judged against the lock as it is on the base branch (the merge base with origin/<GITHUB_BASE_REF> in CI, origin/main otherwise; before the lock existed there, the
// base's limits files), never against the lock in the working tree, so editing a limit and its lock together does not
// pass. A limit may get tighter; loosening it (or dropping it, or changing a limit that has no tighter side, or adding an
// accepted clip or face) needs a row { limit, from, to, page, by: 'Kai' } in limits.approvals.json, `page` being the
// claude.ai before|after he looked at. `by: 'Kai'` is a string any agent can write, so Kai checks those rows in the PR
// diff before he merges, as with test/golden/approvals.json. The tree's lock must be what --write makes of the files.
//   node styles/stick-man/tools/gates/ledger.mjs            check (pre-push, test/unit/limit-ledger.test.mjs): exit 1 on a fault
//   node styles/stick-man/tools/gates/ledger.mjs --write    pin the files' values in the lock; refuses while a fault stands
// The registry's rule switches are limits too (review 1 of #251: cutgate skips C1-C3 when its rule is off, so turning a
// rule off is a loosening): every styles/stick-man/rules/<id>.json pins `rules/<id>.json#/on`; on -> off needs a row by Kai,
// as any loosening does; off -> on is tighter, and a rule file that goes away counts as on (lib/ruleon.mjs: no entry is on).
// A switch the base branch never pinned counts as on there too, so a branch that turns a rule off and runs --write
// still fails without the row.
// Not pinned yet: the limits written as constants in tools/gates/*.mjs (about 47, e.g. bodylife.mjs SHAPE_CM).
// A limit is a leaf of a limits file (a number, a string, a list item), named <file>#/<json pointer>; prose (`about`,
// `why`, `from`, `frames` strings) is not a limit. Which way a limit loosens is LOOSER below; any other limit loosens
// with any change. The gates' in-code limits must equal their file's (a gate reads its limits from its limits file).
import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { noGitEnv } from '../../../../tools/run/git-env.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
export const LOCK_REL = 'styles/stick-man/tools/gates/limits.lock.json';
export const LOCK = path.join(HERE, 'limits.lock.json'), APPROVALS = path.join(HERE, 'limits.approvals.json');
// the limits files the ledger covers, repo relative
export const FILES = Object.freeze(['styles/stick-man/tools/gates/handgrip.limits.json', 'styles/stick-man/kit/compat-limits.json', 'styles/stick-man/tools/gates/props.limits.json']);
export const RULES_REL = 'styles/stick-man/rules';
const PROSE = new Set(['about', 'why', 'from', 'frames']);
const SWITCH = /^rules\/[a-z0-9-]+\.json#\/on$/;
// 'higher': raising it loosens (a fault is a measure over it); 'lower': lowering it loosens. Every other limit: 'any'.
export const LOOSER = Object.freeze({
  'handgrip.limits.json#/GAP_CM': 'higher',
  'handgrip.limits.json#/control/move_cm': 'higher',          // the known-bad control moves the tin this far: further is easier to fail
  'compat-limits.json#/clip/ARM_MM': 'higher', 'compat-limits.json#/clip/FOLD': 'higher', 'compat-limits.json#/clip/SOLID_MM': 'higher',
  'compat-limits.json#/clip/TORSO_MM': 'higher', 'compat-limits.json#/clip/ARM_IN': 'higher',
  'compat-limits.json#/clip/AREA/0': 'lower', 'compat-limits.json#/clip/AREA/1': 'higher',
  'compat-limits.json#/mark/cover': 'higher',
  // the prop load budget: more bytes or triangles let a heavier prop pass
  'props.limits.json#/totalBytes': 'higher', 'props.limits.json#/fileBytes': 'higher', 'props.limits.json#/propTris': 'higher',
  'props.limits.json#/shelfTris': 'higher', 'props.limits.json#/decimate/small': 'higher', 'props.limits.json#/decimate/furniture': 'higher',
  'props.limits.json#/decimate/large': 'higher', 'props.limits.json#/decimate/smallMaxM': 'lower',
});
// a new limit under these grows what passes (an accepted clip, an approved face): it is a loosening too
const GROWS = ['compat-limits.json#/accepted/', 'compat-limits.json#/face/approved/'];
// a rule switch loosens when it goes off; every other limit is LOOSER's or 'any'
export const looserOf = id => LOOSER[id] || (SWITCH.test(id) ? 'off' : 'any');
/** the registry's switches: { 'rules/<id>.json#/on': true|false } (no rules folder: none) */
export function switches(root = ROOT) {
  const dir = path.join(root, RULES_REL), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort())
    out[`rules/${f}#/on`] = parse(`${RULES_REL}/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')).on !== false;
  return out;
}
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
const parse = (f, text) => { try { return JSON.parse(text); } catch (e) { throw new Error(`${f}: not JSON (${e.message})`); } };
export const current = (root = ROOT) => Object.assign({}, ...FILES.map(f => {
  if (!fs.existsSync(path.join(root, f))) throw new Error(`${f}: missing`);
  return leaves(f, parse(f, fs.readFileSync(path.join(root, f), 'utf8')));
}), switches(root));

const key = v => JSON.stringify(v ?? null);
const tighter = (looser, from, to) => looser === 'off' ? from === false && to === true
  : typeof from === 'number' && typeof to === 'number' && (looser === 'higher' ? to < from : looser === 'lower' ? to > from : false);
// approval rows chain from the pinned value to the current one (from: null for a new limit, to: null for a dropped one)
function approved(rows, id, from, to) {
  const ok = rows.filter(a => a && a.by === 'Kai' && a.limit === id && 'from' in a && 'to' in a && ARTIFACT.test(a.page || ''));
  const seen = new Set([key(from)]); let at = key(from);
  for (let moved = true; moved && at !== key(to);) { moved = false; for (const a of ok) if (key(a.from) === at && !seen.has(key(a.to))) { at = key(a.to); seen.add(at); moved = true; } }
  return at === key(to);
}
const ASK = 'needs a row { limit, from, to, page, by: \'Kai\' } in styles/stick-man/tools/gates/limits.approvals.json: publish the before|after as a claude.ai artifact, get his OK on it, then node styles/stick-man/tools/gates/ledger.mjs --write';

/** the base branch's lock, current leaves, approval rows -> [{ limit, why }] */
export function ledgerFaults(lock, cur, approvals) {
  const out = [], fault = (limit, why) => out.push({ limit, why });
  if (!Object.keys(lock.limits || {}).length) fault('limits.lock.json', 'the base branch\'s lock pins nothing: a ledger is never emptied');
  for (const [id, e] of Object.entries(lock.limits || {})) {
    if (looserOf(id) !== e.looser) { fault(id, `pinned as loosening '${e.looser}', ledger.mjs says '${looserOf(id)}': a limit's direction changes only with Kai (relock with --write after his row)`); continue; }
    if (!(id in cur) && e.looser !== 'off') { if (!approved(approvals, id, e.value, null)) fault(id, `dropped (was ${key(e.value)}): ${ASK}`); continue; }
    const v = id in cur ? cur[id] : true;   // a rule with no file is on
    if (key(v) === key(e.value) || tighter(e.looser, e.value, v) || approved(approvals, id, e.value, v)) continue;
    fault(id, `${e.looser === 'off' ? 'rule turned off (its gate stops checking it): ' : ''}loosening ${key(e.value)} -> ${key(v)} ${e.looser === 'any' ? '(this limit has no tighter side: any change loosens it) ' : ''}${ASK}`);
  }
  for (const [id, v] of Object.entries(cur)) {
    if (id in (lock.limits || {})) continue;
    // a switch the base never pinned was on there (a gate reads a missing rule as on): off here is a loosening (review 2 of #251)
    if (looserOf(id) === 'off') { if (v === false && !approved(approvals, id, true, false)) fault(id, `rule turned off (its gate stops checking it), and the base branch has it on: ${ASK}`); continue; }
    if (GROWS.some(p => id.startsWith(p)) && !approved(approvals, id, null, v)) fault(id, `new ${key(v)}, and a new entry here lets more pass: ${ASK}`);
  }   // any other new limit only adds a check: the tree's lock pins it (treeFaults)
  return out;
}

/** the tree's own files: the lock is what --write makes of the limits files, the approvals file exists -> [{ limit, why }] */
export function treeFaults(tree, cur, hasApprovals) {
  const out = [], WRITE = 'run node styles/stick-man/tools/gates/ledger.mjs --write';
  if (!tree) out.push({ limit: 'limits.lock.json', why: `missing: ${WRITE}` });
  else if (key(tree.limits) !== key(relock(cur).limits)) out.push({ limit: 'limits.lock.json', why: `does not match the limits files (edited by hand, emptied, or a limit changed without it): ${WRITE}` });
  if (!hasApprovals) out.push({ limit: 'limits.approvals.json', why: 'missing: it holds Kai\'s rows ([] when there are none) and is never deleted' });
  return out;
}

/** the base ref: origin/<GITHUB_BASE_REF> (origin/main without one); LEDGER_BASE overrides it locally, never in CI */
export const baseRef = (env = process.env) => (!env.CI && env.LEDGER_BASE) || `origin/${env.GITHUB_BASE_REF || 'main'}`;
/** the base branch's lock: { ref, at, lock } or { error }. Before the ledger existed there, its limits files are the pins. */
export function baseLock(ref = baseRef(), root = ROOT) {
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8', env: noGitEnv() });
  const mb = git('merge-base', ref, 'HEAD');
  if (mb.status !== 0) return { error: `no merge base with ${ref} (git fetch origin): the ledger judges against the base branch's lock` };
  const at = mb.stdout.trim(), show = p => { const r = git('show', `${at}:${p}`); return r.status === 0 ? r.stdout : null; };
  const lock = show(LOCK_REL);
  try {
    if (lock != null) return { ref, at, lock: JSON.parse(lock) };
    const files = FILES.map(f => [f, show(f)]);
    if (files.some(([, t]) => t == null)) return { error: `${ref} at ${at.slice(0, 8)} has neither limits.lock.json nor the limits files` };
    return { ref, at, lock: relock(Object.assign({}, ...files.map(([f, t]) => leaves(f, JSON.parse(t))))), boot: true };
  } catch (e) { return { error: `${ref} at ${at.slice(0, 8)}: a lock or limits file is not JSON (${e.message})` }; }
}

/** the gates' in-code limits against their files: [{ limit, why }] */
export async function codeFaults(cur = current()) {
  const out = [], file = cur['handgrip.limits.json#/GAP_CM'];
  const hg = await import('./handgrip.mjs'), fits = await import('./fits.mjs');
  for (const [where, v] of [['handgrip.mjs GAP_CM', hg.GAP_CM], ['handgrip.mjs gate.limits.GAP_CM', hg.gate.limits.GAP_CM.value], ['fits.mjs GAP_CM', fits.GAP_CM]])
    if (v !== file) out.push({ limit: 'handgrip.limits.json#/GAP_CM', why: `${where} is ${v}, the file says ${file}: a gate reads its limits from its limits file` });
  return out;
}

const readJSON = (f, dflt) => fs.existsSync(f) ? parse(path.relative(ROOT, f), fs.readFileSync(f, 'utf8')) : dflt;
export const NOTE = 'Written by ledger.mjs --write, never by hand. Values are judged against this file as it is on the base branch: a tighter value passes, a looser one needs a row by Kai in limits.approvals.json.';
export function relock(cur) {
  const limits = {};
  for (const id of Object.keys(cur).sort()) limits[id] = { looser: looserOf(id), value: cur[id] };
  return { note: NOTE, files: FILES, limits };
}

async function main(argv) {
  try { return await check(argv); } catch (e) { console.error(`LIMIT ${e.message.split('\n')[0]}`); console.log('ledger FAIL (a limits, lock or approvals file is missing or not JSON)'); return 1; }
}
async function check(argv) {
  const base = baseLock(), cur = current(), approvals = readJSON(APPROVALS, []);
  if (base.error) { console.error(`LIMIT ${base.error}`); console.log('ledger FAIL (no base lock)'); return 1; }
  const faults = [...ledgerFaults(base.lock, cur, approvals), ...await codeFaults(cur)];
  if (!argv.includes('--write')) faults.push(...treeFaults(readJSON(LOCK, null), cur, fs.existsSync(APPROVALS)));
  for (const f of faults) console.error(`LIMIT ${f.limit}: ${f.why}`);
  if (argv.includes('--write')) {
    if (faults.length) { console.error('ledger: refused, nothing written'); return 1; }
    fs.writeFileSync(LOCK, `${JSON.stringify(relock(cur), null, 1)}\n`);
    console.log(`ledger: pinned ${Object.keys(cur).length} limits in ${path.relative(ROOT, LOCK)}`);
    return 0;
  }
  console.log(faults.length ? `ledger FAIL (${faults.length} of ${Object.keys(cur).length} limits)` : `ledger PASS (${Object.keys(cur).length} limits pinned, none looser than ${base.boot ? 'the limits files' : 'the lock'} on ${base.ref} ${base.at.slice(0, 8)})`);
  return faults.length ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await main(process.argv.slice(2)));
