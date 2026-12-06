#!/usr/bin/env node
// test/controls.mjs: every step-1 guard against the smallest real past mistake it was built for (must FAIL) and against
// main or an honest merged change (must PASS). One table: guard · past mistake · expected · got · seconds; exit 1 on a mismatch.
//   node test/controls.mjs [--only C1,C6]
// A row SKIPs, naming why, when its input is not on this machine (a shallow clone, no gh login, the claims hook outside the repo).
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../tools/run/git-env.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIX = join(ROOT, 'test/fixtures/controls');
export const HOOK = join(homedir(), '.claude/hooks/kai-claims-gate.mjs');

const git = (args, cwd = ROOT) => execFileSync('git', args, { cwd, env: noGitEnv(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
const has = ref => spawnSync('git', ['cat-file', '-e', `${ref}^{commit}`], { cwd: ROOT, env: noGitEnv() }).status === 0;
const blobAt = (ref, p) => { try { return execFileSync('git', ['cat-file', 'blob', `${ref}:${p}`], { cwd: ROOT, env: noGitEnv(), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }); } catch { return null; } };
const verdict = bad => bad ? 'FAIL' : 'PASS';
class Skip extends Error {}
const need = (...refs) => { const gone = refs.filter(r => !has(r)); if (gone.length) throw new Skip(`commit ${gone.join(', ')} not in this clone (fetch-depth 0 needed)`); };

const temps = [];
const tempDir = tag => { const d = mkdtempSync(join(tmpdir(), `controls-${tag}-`)); temps.push(d); return d; };
// A detached worktree of `at` plus commits that take files from `from`: each list in `cuts` is one commit, so the last
// commit's diff is a past change cut down to the files that matter. Returns the worktree and the commit before the last.
function worktree(tag, at, from, ...cuts) {
  const dir = join(tempDir(tag), 'wt');
  git(['worktree', 'add', '--detach', '--force', dir, at]);
  temps.push({ worktree: dir });
  for (const files of cuts) {
    git(['checkout', from, '--', ...files], dir);
    git(['-c', 'user.name=controls', '-c', 'user.email=controls@localhost', 'commit', '-qm', `${from}: ${files.join(' ')}`], dir);
  }
  if (existsSync(join(ROOT, 'node_modules'))) symlinkSync(realpathSync(join(ROOT, 'node_modules')), join(dir, 'node_modules'));
  return { dir, base: git(['rev-parse', 'HEAD~1'], dir).trim() };
}
function cleanup() {
  for (const t of temps.splice(0).reverse()) {
    if (typeof t === 'object') { try { git(['worktree', 'remove', '--force', t.worktree]); } catch {} }
    else rmSync(t, { recursive: true, force: true });
  }
  try { git(['worktree', 'prune']); } catch {}
}

// C1 #318: the bulls slice PR #309 put a hand-typed "Slice gate:" line in its body, with no render behind it.
async function c1() {
  const { slicecheck } = await import('../tools/run/slicecheck.mjs');
  const { verdictLine, writeReceipt, RECEIPT } = await import('../tools/run/slicegate.mjs');
  const merge = 'a505a70d';
  need(merge);
  const head = git(['rev-parse', `${merge}^2`]).trim(), base = git(['merge-base', `${merge}^1`, head]).trim();
  const line = readFileSync(join(FIX, 'slice-309-line.txt'), 'utf8').trim();
  const atHead = a => a.map(x => x === 'HEAD' ? head : x.replace(/\.\.HEAD$/, `..${head}`));
  const run = (args) => git(atHead(args));
  const files = git(['diff', '--name-only', `${base}...${head}`]).split('\n').filter(Boolean);
  const past = slicecheck(files, `## Summary\n\n${line}\n`, run, base, p => blobAt(head, p));
  // the same PR with the receipt `slicegate.mjs verdict` writes for that line committed beside it
  const id = /projob (\S+)/.exec(line)[1], sha = git(['rev-parse', id.split('-')[1]]).trim();
  const out = tempDir('slice'), at = join(out, 'rc'), jpg = s => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(s), Buffer.from([0xff, 0xd9])]);
  for (const g of ['b', 'c']) {
    mkdirSync(join(out, g, 'blind'), { recursive: true });
    for (const t of ['X1', 'Y1']) writeFileSync(join(out, g, 'blind', `${t}.jpg`), jpg(g + t));
    writeFileSync(join(out, g, 'key.json'), JSON.stringify({ X: 'golden', Y: 'machine' }));
  }
  writeReceipt(at, out, { id, sha }, { b: 'Y better', c: 'Y better' });
  const rc = p => p.startsWith(`${RECEIPT}/${id}/`) && existsSync(join(at, p.slice(RECEIPT.length + id.length + 2))) ? readFileSync(join(at, p.slice(RECEIPT.length + id.length + 2))) : blobAt(head, p);
  const keys = { b: { X: 'golden', Y: 'machine' }, c: { X: 'golden', Y: 'machine' } };
  if (verdictLine(id, { b: 'Y better', c: 'Y better' }, keys) !== line) throw new Error('the honest receipt does not give #309\'s line');
  const control = slicecheck(files, `## Summary\n\n${line}\n`, run, base, rc);
  return { past: verdict(past && /no render behind it/.test(past)), control: verdict(control), why: past || control };
}

// C2 #322: a DECISIONS.json waiver counted on the agent's word ("bản anh đã duyệt", 30/11); the pre-#322 shape.
async function c2waiver() {
  const { waiverFor } = await import('../styles/stick-man/tools/gates/lib/waiver.mjs');
  const film = tempDir('film'), file = 'renders/shot.json', body = '{"luma":[0.1,0.9]}\n';
  mkdirSync(join(film, 'renders'));
  writeFileSync(join(film, file), body);
  const { past, honest } = JSON.parse(readFileSync(join(FIX, 'waiver.json'), 'utf8'));
  const proof = { ...honest, file, sha256: createHash('sha256').update(body).digest('hex') };
  const p = waiverFor({ decisions: [past] }, past.waives, film), c = waiverFor({ decisions: [proof] }, proof.waives, film);
  return { past: verdict(!p.waiver), control: verdict(!c.waiver), why: p.why };
}

// C2 hook (outside the repo): a page to Kai claimed "Kai duyệt" with no quote or date (saved page, 20-page scan 05/12).
async function c2hook() {
  if (!existsSync(HOOK)) throw new Skip(`outside repo: ${HOOK.replace(homedir(), '~')} is not on this machine`);
  const { past, control } = JSON.parse(readFileSync(join(FIX, 'claims-hook.json'), 'utf8'));
  const run = input => spawnSync(process.execPath, [HOOK], { input: JSON.stringify(input), encoding: 'utf8', timeout: 20000 });
  const p = run(past), c = run(control);
  return { past: p.status === 2 ? 'FAIL' : 'PASS', control: c.status === 2 ? 'FAIL' : 'PASS', why: (p.stderr || '').split('\n')[1] };
}

// C3 merge queue: #254 and #257 were green alone and red together on main (02/12). Config, not code: no replay.
async function c3() {
  const remote = git(['remote', 'get-url', 'origin']).trim(), m = /github\.com[:/]([^/]+)\/([^/.]+)/.exec(remote);
  if (!m) throw new Skip(`origin ${remote} is not a GitHub repository`);
  const r = spawnSync('gh', ['api', `repos/${m[1]}/${m[2]}/rules/branches/main`, '--jq', '.[].type'], { encoding: 'utf8', timeout: 30000 });
  if (r.status !== 0) throw new Skip(`gh api cannot read main's rules here: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
  const queue = r.stdout.split('\n').includes('merge_queue'), runs = /^\s*merge_group:/m.test(readFileSync(join(ROOT, '.github/workflows/checks.yml'), 'utf8'));
  return { past: 'n/a', control: queue && runs ? 'PASS' : 'FAIL', why: `merge_queue rule ${queue ? 'on' : 'OFF'}, checks.yml merge_group ${runs ? 'on' : 'OFF'}` };
}

// C6 #316: pre-#316 gate.mjs readRows did a raw JSON.parse, so one garbage rows line crashed a gate instead of UNMEASURED.
async function c6() {
  const { scanFaults, SCANNED, ALLOW } = await import('./unit/stick-stations-readrecord-scan.mjs');
  const f = 'styles/stick-man/tools/gates/lib/gate.mjs', before = 'eea7de64^1';
  need(before);
  const allow = JSON.parse(readFileSync(join(ROOT, ALLOW), 'utf8')), mine = { [f]: allow[f] || 0 };
  const scan = src => { const d = tempDir('scan'); for (const s of SCANNED) mkdirSync(join(d, s), { recursive: true }); mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), src); return scanFaults(d, mine); };
  const past = scan(blobAt(before, f)), control = scanFaults(ROOT, allow);
  return { past: verdict(past.length), control: verdict(control.length), why: past[0] };
}

// C7 #319: #313 added tools/run/picturecheck.mjs with a test that runs none of its changed lines and kills none of its
// mutants. Control: #322's waiver.mjs, whose tests kill every mutant (its callers kituse, colourgate, develop go in the
// commit before, so waiver.mjs is the one changed check).
async function c7() {
  const { gate } = await import('../tools/run/mutantgate.mjs');
  const G = 'styles/stick-man/tools/gates/';
  const replay = async (tag, merge, ...cuts) => {
    need(merge);
    const head = git(['rev-parse', `${merge}^2`]).trim(), { dir, base } = worktree(tag, git(['merge-base', `${merge}^1`, head]).trim(), head, ...cuts);
    return gate({ root: dir, base, jobs: 2, out: tempDir(`${tag}-out`) });
  };
  const p = await replay('c7-313', '475131ac', ['tools/run/picturecheck.mjs', 'test/unit/picturecheck.test.mjs']);
  const c = await replay('c7-322', 'b8608a4d', [`${G}kituse.mjs`, `${G}colourgate.mjs`, `${G}develop.mjs`], [`${G}lib/waiver.mjs`, 'test/unit/stick-waiver.test.mjs']);
  const kills = x => x.reports.reduce((s, r) => s + r.killed, 0);
  if (p.files.join() !== 'tools/run/picturecheck.mjs' || c.files.join() !== `${G}lib/waiver.mjs`) throw new Error(`the cut diffs changed ${p.files} and ${c.files}`);
  if (!kills(c)) throw new Error('the #322 control killed no mutant: it would pass on coverage alone');
  return { past: verdict(p.faults.length), control: verdict(c.faults.length), why: `${p.faults.length} faults, first: ${(p.faults[0] || '').split('\n')[0]}; last: ${(p.faults.at(-1) || '').split('\n')[0]} (control: ${kills(c)} killed)` };
}

// C10 #317: on #272, stick-props-catalog started reading styles/stick-man/tools/gates outside its heavy.json guards; CI's heavy
// leg went red and 3ecb98fb fixed the guards by hand. Replay: that test at 3ecb98fb^, traced, against that commit's guards.
async function c10() {
  const tier = await import('./tier.mjs');
  const file = 'test/unit/stick-props-catalog.test.mjs', before = '3ecb98fb^';
  need(before);
  const drift = async (root, tag) => {
    root = realpathSync(root);
    const guards = JSON.parse(readFileSync(join(root, tier.GUARDS), 'utf8')), dir = tempDir(tag), tracked = tier.trackedSets(root);
    const [r] = await tier.runFiles([file], { jobs: 1, root, trace: dir, extraEnv: { PLAYWRIGHT_BROWSERS_PATH: join(dir, 'no-browser') } });
    if (r.code || tier.skipped(r.out)) throw new Error(`${file} at ${root} exited ${r.code}: ${r.out.slice(-400)}`);
    const lines = (existsSync(r.trace) ? readFileSync(r.trace, 'utf8').split('\n').filter(Boolean) : []).filter(l => l[0] !== 'o' || tier.programGuards(l, root, tracked) !== 'always');
    return tier.uncovered(tier.guardsOf(lines, root, tracked), guards[file]?.guards);
  };
  const [p, c] = await Promise.all([drift(worktree('c10', before).dir, 'c10-past'), drift(ROOT, 'c10-main')]);
  return { past: verdict(p.length), control: verdict(c.length), why: p.length ? `${file} read outside its guards: ${p.join(', ')}` : '' };
}

export const GUARDS = [
  { id: 'C1', guard: 'slice-gate receipt (#318)', mistake: '#309 typed "Slice gate:" line, no render', run: c1, cheap: true },
  { id: 'C2', guard: 'DECISIONS waiver proof (#322)', mistake: 'waiver on the agent\'s word (no quote, date, sha256)', run: c2waiver, cheap: true },
  { id: 'C2h', guard: 'claims hook (~/.claude)', mistake: 'page says "Kai duyệt" with no quote or date', run: c2hook, cheap: true },
  { id: 'C3', guard: 'merge queue (config)', mistake: '#254 + #257 green alone, main red', run: c3, expect: { past: 'n/a', control: 'PASS' } },
  { id: 'C6', guard: 'readRecord ratchet (#316)', mistake: 'pre-#316 gate.mjs raw JSON.parse of rows', run: c6, cheap: true },
  { id: 'C7', guard: 'mutantgate (#319/#320)', mistake: '#313 picturecheck: no test runs or kills it', run: c7 },
  { id: 'C10', guard: 'heavy guards trace (#317/#321)', mistake: '#272 props-catalog read outside guards', run: c10 },
];
const EXPECT = { past: 'FAIL', control: 'PASS' };

export async function controls(ids = GUARDS.map(g => g.id)) {
  const rows = [];
  try {
    for (const g of GUARDS.filter(g => ids.includes(g.id))) {
      const t = Date.now(), expect = g.expect || EXPECT;
      let got, why;
      try { const r = await g.run(); got = { past: r.past, control: r.control }; why = r.why; }
      catch (e) { if (!(e instanceof Skip)) throw e; got = 'SKIP'; why = e.message; }
      const ok = got === 'SKIP' || (got.past === expect.past && got.control === expect.control);
      rows.push({ ...g, expect, got, why, ok, secs: (Date.now() - t) / 1000 });
    }
  } finally { cleanup(); }
  return rows;
}

const pair = o => o === 'SKIP' ? 'SKIP' : `${o.past} · ${o.control}`;
export function table(rows) {
  const cols = ['guard', 'past mistake', 'expected (past · control)', 'got', 's'];
  const cells = rows.map(r => [`${r.id} ${r.guard}`, r.mistake, pair(r.expect), `${r.ok ? '' : '✗ '}${pair(r.got)}`, r.secs.toFixed(1)]);
  const w = cols.map((c, i) => Math.max(c.length, ...cells.map(x => x[i].length)));
  const fmt = x => x.map((c, i) => c.padEnd(w[i])).join(' | ');
  const notes = rows.filter(r => r.got === 'SKIP' || !r.ok).map(r => `${r.id}: ${r.got === 'SKIP' ? 'skipped' : 'MISMATCH'}: ${r.why || ''}`);
  return [fmt(cols), w.map(n => '-'.repeat(n)).join('-|-'), ...cells.map(fmt), ...notes].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--only'), t = Date.now();
  const rows = await controls(i < 0 ? undefined : process.argv[i + 1].split(','));
  const bad = rows.filter(r => !r.ok);
  console.log(`${table(rows)}\n${rows.length - bad.length}/${rows.length} as expected (${rows.filter(r => r.got === 'SKIP').length} skipped), ${((Date.now() - t) / 1000).toFixed(1)} s`);
  process.exitCode = bad.length ? 1 : 0;
}
