// GĐ3 run (sp-gd3, 03/12): oneline --stations on at 720x1280 on Kai's approved bulls script and take, then the picture gates.
// Every step's exit and seconds go to {out}/run.json; nothing is fixed by hand after the start.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = process.argv[2], FILM = 'films/gd3-bulls-c', R = { started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const step = (name, args, ms) => { const t = Date.now(), r = spawnSync(process.execPath, args, { stdio: 'inherit', timeout: ms });
  R.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1)); };
// can the maker reach the model from this job? (Promax saw ECONNREFUSED on 02/12): one call, one retry, both recorded
for (let k = 0; k < 2; k++) { const t = Date.now(), c = spawnSync('claude', ['-p', '--model', 'haiku', '--output-format', 'json', 'Reply with the word ok.'], { encoding: 'utf8', timeout: 120000 });
  R.steps.push({ name: `claude-probe-${k + 1}`, exit: c.status, s: +((Date.now() - t) / 1000).toFixed(1), out: (c.stdout || c.stderr || String(c.error || '')).slice(0, 200) }); if (c.status === 0) break; }
R.claude_cli = (spawnSync('claude', ['--version'], { encoding: 'utf8', timeout: 30000 }).stdout || '').trim();
fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
step('oneline', ['styles/stick-man/tools/run/oneline.mjs', "Why Bulls Don't Actually Hate Red", '--format', 'ricksclips', '--script', path.join(HERE, 'bulls-r2-needs.json'), '--auto',
  '--take', path.join(HERE, 'r2fix-b.mp3'), '--stations', 'on', '--refs', path.join(HERE, 'refs'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 200 * 60000);
if (fs.existsSync(FILM)) fs.copyFileSync(path.join(HERE, 'manual-fixes.jsonl'), path.join(FILM, 'manual-fixes.jsonl'));
for (const g of ['framecheck', 'voidgate', 'layergate']) step(g, [`styles/stick-man/tools/gates/${g}.mjs`, ...(g === 'framecheck' ? [path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`)] : [FILM, '--json', '1'])], 20 * 60000);
{ spawnSync('git', ['add', '-A', 'styles', 'kit', 'assets'], { encoding: 'utf8' }); const d = spawnSync('git', ['diff', '--cached', '--binary'], { encoding: 'buffer', maxBuffer: 1 << 28 }); fs.writeFileSync(path.join(OUT, 'made.patch'), d.stdout || ''); }   // what the makers added to the kit and the pantry
R.ended = new Date().toISOString(); fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
