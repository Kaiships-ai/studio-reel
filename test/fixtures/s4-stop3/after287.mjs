// Stop 3, after PR #287 merges: one command renders v1+S4 (and v1 again when its plan or render code moved) on the Mac Pro at
// the new main with the stop-3 proof commits on top, pulls the films, and cuts both blind pairs.
//   node test/fixtures/s4-stop3/after287.mjs --old <dir holding v1/ and bare/ of the first run> [--now] [--force-v1]
// --now: run even if #287 is still open (S4 without hero props). Runs on the Air from any checkout of the repo; it makes its
// own worktree beside it and never touches the checkout it runs from. Writes <old>/../<new sha>/ and prints every step.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const OLD = opt('old') && path.resolve(opt('old'));
if (!OLD || !fs.existsSync(path.join(OLD, 'v1', 'v1.mp4')) || !fs.existsSync(path.join(OLD, 'bare', 'bare.mp4'))) { console.error('usage: after287.mjs --old <dir with v1/v1.mp4 and bare/bare.mp4> [--now] [--force-v1]'); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), BASE = '4d004901', PROOF = 'origin/KineBeo/s4-stop3-proof';
const sh = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 26, ...o }); if (r.status && !o.ok) { console.error(`${cmd} ${a.join(' ')}\n${r.stdout}${r.stderr}`); process.exit(1); } return (r.stdout || '').trim(); };
const REPO = sh('git', ['rev-parse', '--show-toplevel'], { cwd: HERE }), git = (a, o) => sh('git', a, { cwd: REPO, ...o });
const PRO = a => sh('ssh', ['-o', 'BatchMode=yes', 'pro', `export PATH=/opt/homebrew/bin:$PATH; cd ~/studio-reel-pro && ${a}`], { timeout: 120000 });
const log = m => console.log(`[after287 ${new Date().toTimeString().slice(0, 8)}] ${m}`);

const pr = JSON.parse(sh('gh', ['pr', 'view', '287', '--json', 'state'], { cwd: REPO }));
if (pr.state !== 'MERGED' && !args.includes('--now')) { log(`#287 is ${pr.state}: nothing to do (pass --now for S4 without hero props)`); process.exit(3); }
git(['fetch', '-q', 'origin']);
const MAIN = git(['rev-parse', 'origin/main']);
const WT = path.join(path.dirname(REPO), `wt-s4-stop3-${MAIN.slice(0, 8)}`), BR = `KineBeo/s4-stop3-proof-${MAIN.slice(0, 8)}`;
if (!fs.existsSync(WT)) {
  git(['worktree', 'add', '-q', '-B', BR, WT, 'origin/main']);
  sh('git', ['cherry-pick', ...sh('git', ['rev-list', '--reverse', `${BASE}..${PROOF}`], { cwd: WT }).split('\n')], { cwd: WT });
  fs.symlinkSync(fs.realpathSync(path.join(REPO, 'node_modules')), path.join(WT, 'node_modules'));
}
const NEW = sh('git', ['rev-parse', 'HEAD'], { cwd: WT }), OUT = path.join(path.dirname(OLD), NEW.slice(0, 8));
log(`main ${MAIN.slice(0, 8)}, proof ${NEW} in ${WT}; pushing (the pre-push hook runs the fast tier)`);
sh('git', ['push', '-q', '-u', 'origin', BR], { cwd: WT, timeout: 900000 });

// v1 again only when its plan (buildFilm's files) or a render-path file changed between the two shas
const hash = (kind, cwd) => sh(process.execPath, [path.join(cwd, 'test/fixtures/s4-stop3/planhash.mjs'), path.join(OLD, kind, `${kind}.oneline.json`), path.join(OLD, kind, 'words.json')], { cwd });
const OLDSHA = JSON.parse(fs.readFileSync(path.join(OLD, 'v1', 'v1.pipeline.json'), 'utf8')).sha;
const moved = sh('git', ['diff', '--diff-filter=MDR', '--name-only', OLDSHA, NEW, '--', 'styles/stick-man/engine', 'styles/stick-man/kit', 'kit', 'core', 'styles/stick-man/tools/render'], { cwd: WT }).split('\n').filter(Boolean);
const want = { v1: hash('v1', WT), bare: hash('bare', WT) }, had = Object.fromEntries(['v1', 'bare'].map(k => [k, fs.readFileSync(path.join(OLD, k, 'planhash.txt'), 'utf8').trim()]));
const redo = ['v1', 'bare'].filter(k => args.includes('--force-v1') && k === 'v1' || want[k] !== had[k] || moved.length);
log(`plan hash v1 ${want.v1 === had.v1 ? 'same' : 'CHANGED'}, bare ${want.bare === had.bare ? 'same' : 'CHANGED'}; render files changed: ${moved.join(', ') || 'none'}; render ${['s4', ...redo].join(', ')}`);

const hhmm = new Date().toTimeString().slice(0, 5).replace(':', ''), jobs = ['s4', ...redo].map(k => ({ kind: k, id: `stop3-${k}-${NEW.slice(0, 6)}-${hhmm}` }));
for (const j of jobs) log(PRO(`node ~/studio-reel-pro/tools/run/projob.mjs add --id ${j.id} --kind gpu --sha ${NEW} --film stop3 --timeout 45 --by s4-stop3-prep -- node test/fixtures/s4-stop3/run.mjs {out} ${j.kind}`));
for (const t0 = Date.now(); ;) {
  const ends = jobs.map(j => PRO(`cat films/stop3/jobs/${j.id}/DONE films/stop3/jobs/${j.id}/FAILED 2>/dev/null; true`));
  if (ends.every(Boolean)) { jobs.forEach((j, i) => { j.end = ends[i]; }); break; }
  if (Date.now() - t0 > 70 * 60000) { log('70 min and not every job ended: see projob.mjs status on the Pro'); process.exit(1); }
  spawnSync('sleep', ['60']);
}
for (const j of jobs) {
  log(`${j.id}: ${j.end}`);
  fs.mkdirSync(path.join(OUT, j.kind), { recursive: true });
  sh('scp', ['-q', '-r', `pro:studio-reel-pro/films/stop3/jobs/${j.id}/out/.`, path.join(OUT, j.kind)], { timeout: 600000 });
  if (!fs.existsSync(path.join(OUT, j.kind, `${j.kind}.mp4`))) { log(`${j.kind}: no film; see ${OUT}/${j.kind}/run.json`); process.exit(1); }
}
const film = k => path.join(redo.includes(k) || k === 's4' ? OUT : OLD, k, `${k}.mp4`), ref = path.join(path.dirname(OLD), 'refs', 'ref-HxqtHI62otM.mp4');
sh(process.execPath, [path.join(WT, 'test/fixtures/s4-stop3/pairs.mjs'), '--a', film('s4'), '--b', film('v1'), '--ref', ref, '--audio', '--out', path.join(OUT, 'pairs', 'p1-s4-v1')], { cwd: WT, stdio: 'inherit' });
sh(process.execPath, [path.join(WT, 'test/fixtures/s4-stop3/pairs.mjs'), '--a', film('v1'), '--b', film('bare'), '--ref', ref, '--out', path.join(OUT, 'pairs', 'p2-v1-bare')], { cwd: WT, stdio: 'inherit' });
log(`done: ${OUT} (films, contact sheets, pairs/p1-s4-v1 and pairs/p2-v1-bare). Worktree ${WT} stays for the page; remove it with git worktree remove --force ${WT}`);
