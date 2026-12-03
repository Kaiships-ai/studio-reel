// Stop 3 proof (not for merge): the bulls film, Kai's approved script with its places, crew and things (bulls-stop3.json),
// take r2fix-b (no voice call), 720x1280, in one of three builds:
//   bare  --recipe none
//   v1    the ricksclips recipe with the S4 layers off (acting, crowd, dress, heroprop)
//   s4    the ricksclips recipe as it stands (with heroprop: the stations' answer from the Air run, heroes.json, no model call)
// node test/fixtures/s4-stop3/run.mjs <out> bare|v1|s4
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { pipelineHash } from '../../../styles/stick-man/tools/run/recipebar.mjs';

const [OUT_ARG, KIND] = process.argv.slice(2), OUT = path.resolve(OUT_ARG || '');
if (!OUT_ARG || !['bare', 'v1', 's4'].includes(KIND)) { console.error('usage: run.mjs <out> bare|v1|s4'); process.exit(2); }
const S4 = ['acting', 'crowd', 'dress', 'heroprop'];
const R = JSON.parse(fs.readFileSync('styles/stick-man/recipes/ricksclips.json', 'utf8'));
const look = { bare: ['--recipe', 'none'], v1: ['--layers', R.layers.filter(l => !S4.includes(l)).join(',')],
  s4: R.layers.includes('heroprop') ? ['--heroes', 'test/fixtures/s4-stop3/heroes.json'] : [] }[KIND];
const FILM = `films/stop3-${KIND}-${process.env.JOB_ID || 'local'}`, SCRIPT = 'test/fixtures/s4-stop3/bulls-stop3.json';
const run = { kind: KIND, look, started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const save = () => fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(run, null, 1));
const step = (name, args, ms) => { const t = Date.now(), r = spawnSync(process.execPath, args, { stdio: 'inherit', timeout: ms }); run.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); save(); };
spawnSync('tar', ['xzf', 'test/fixtures/s4-proof/city-bullring.tgz'], { stdio: 'inherit' });
step('oneline', ['styles/stick-man/tools/run/oneline.mjs', JSON.parse(fs.readFileSync(SCRIPT, 'utf8')).topic, '--format', 'ricksclips', '--script', SCRIPT, '--auto',
  ...look, '--take', path.resolve('test/fixtures/gd3-run/r2fix-b.mp3'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 60 * 60000);
const mp4 = path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`);
step('framecheck', ['styles/stick-man/tools/gates/framecheck.mjs', mp4], 20 * 60000);
for (const f of ['oneline.json', 'reel.js', 'reel2.js', 'vo/words.json', 'audio/cues.json', 'audio/levels.txt', 'renders/contact.jpg', 'review/pictures.md'])
  if (fs.existsSync(path.join(FILM, f))) fs.copyFileSync(path.join(FILM, f), path.join(OUT, path.basename(f)));
if (fs.existsSync(mp4)) {
  fs.copyFileSync(mp4, path.join(OUT, `${KIND}.mp4`));
  fs.copyFileSync(path.join(FILM, 'oneline.json'), path.join(OUT, `${KIND}.oneline.json`));
  const sha = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(path.join(OUT, `${KIND}.pipeline.json`), JSON.stringify({ sha, hash: pipelineHash() }) + '\n');
}
run.ended = new Date().toISOString(); save();
// oneline's own exit (a missing picture) is in run.json; the job fails only with no film or a framecheck fault
process.exit(fs.existsSync(mp4) && run.steps.find(s => s.name === 'framecheck')?.exit === 0 ? 0 : 1);
