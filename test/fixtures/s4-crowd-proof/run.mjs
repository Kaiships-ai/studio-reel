// S4 crowd proof (not for merge): the crew picked ahead by oneline-crowd.mjs pick ($0.034).: the bulls film, no look flag, Kai's approved script with its places (bulls-r2-places); the city bullring set made and accepted on the Air ($1.85) comes in a tarball with take r2fix-b, 720x1280.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const OUT = process.argv[2], FILM = `films/s4-crowd-${process.env.JOB_ID || 'local'}`, R = { started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const save = () => fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
const step = (name, args, ms) => { const t = Date.now(), r = spawnSync(process.execPath, args, { stdio: 'inherit', timeout: ms }); R.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); save(); };
spawnSync('tar', ['xzf', 'test/fixtures/s4-proof/city-bullring.tgz'], { stdio: 'inherit' });
const SCRIPT = 'test/fixtures/s4-crowd-proof/bulls-crew.json', S = JSON.parse(fs.readFileSync(SCRIPT, 'utf8'));
step('oneline', ['styles/stick-man/tools/run/oneline.mjs', S.topic, '--format', 'ricksclips', '--script', SCRIPT, '--auto',
  '--take', path.resolve('test/fixtures/gd3-run/r2fix-b.mp3'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 60 * 60000);
const mp4 = path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`);
step('framecheck', ['styles/stick-man/tools/gates/framecheck.mjs', mp4], 20 * 60000);
for (const f of ['oneline.json', 'reel.js', 'reel2.js', 'vo/words.json', 'renders/contact.jpg', 'review/shot-rows.jsonl']) if (fs.existsSync(path.join(FILM, f))) fs.copyFileSync(path.join(FILM, f), path.join(OUT, path.basename(f)));
if (fs.existsSync(mp4)) fs.copyFileSync(mp4, path.join(OUT, 'film.mp4'));
R.ended = new Date().toISOString(); save();
