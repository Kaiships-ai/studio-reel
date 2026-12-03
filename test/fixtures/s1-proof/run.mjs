// S1 proof (not for merge): the bulls film with no look flag, Kai's approved script text and take r2fix-b, 720x1280.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname), OUT = process.argv[2], FILM = 'films/s1-bulls-recipe', R = { started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const save = () => fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
const step = (name, args, ms) => { const t = Date.now(), r = spawnSync(process.execPath, args, { stdio: 'inherit', timeout: ms }); R.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); save(); };
step('oneline', ['styles/stick-man/tools/run/oneline.mjs', "Why Bulls Don't Actually Hate Red", '--format', 'ricksclips', '--script', path.join(HERE, 'bulls-r2-worlds.json'), '--auto',
  '--take', path.resolve('test/fixtures/gd3-run/r2fix-b.mp3'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 90 * 60000);
step('framecheck', ['styles/stick-man/tools/gates/framecheck.mjs', path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`)], 20 * 60000);
for (const f of ['oneline.json', 'reel.js', `renders/${path.basename(FILM)}_draft_720.mp4`, 'renders/contact.jpg']) if (fs.existsSync(path.join(FILM, f))) fs.copyFileSync(path.join(FILM, f), path.join(OUT, path.basename(f)));
R.ended = new Date().toISOString(); save();
