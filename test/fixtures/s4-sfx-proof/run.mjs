import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const OUT = path.resolve(process.argv[2]), TAG = process.argv[3] || 'after', FILM = `films/s4sfx-${TAG}-${process.env.JOB_ID || 'local'}`, R = { started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const save = () => fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
const node = (name, args, ms) => { const t = Date.now(), r = spawnSync(process.execPath, args, { stdio: 'inherit', timeout: ms }); R.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); save(); };
spawnSync('tar', ['xzf', 'test/fixtures/s4-proof/city-bullring.tgz'], { stdio: 'inherit' });
const SCRIPT = 'test/fixtures/s4-crowd/bulls-crew.json', S = JSON.parse(fs.readFileSync(SCRIPT, 'utf8'));
node('oneline', ['styles/stick-man/tools/run/oneline.mjs', S.topic, '--format', 'ricksclips', '--script', SCRIPT, '--auto',
  '--take', path.resolve('test/fixtures/gd3-run/r2fix-b.mp3'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 60 * 60000);
const mp4 = path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`);
node('framecheck', ['styles/stick-man/tools/gates/framecheck.mjs', mp4], 20 * 60000);
for (const f of ['oneline.json', 'reel.js', 'reel2.js', 'vo/words.json', 'audio/cues.json', 'audio/levels.txt', 'audio/mix.wav', 'renders/contact.jpg']) if (fs.existsSync(path.join(FILM, f))) fs.copyFileSync(path.join(FILM, f), path.join(OUT, path.basename(f)));
if (fs.existsSync(mp4)) fs.copyFileSync(mp4, path.join(OUT, 'film.mp4'));
R.ended = new Date().toISOString(); save();
if (TAG === 'after' && fs.existsSync(path.join(FILM, 'reel.js'))) {
  const B = `${FILM}-B`; fs.cpSync(FILM, B, { recursive: true });
  for (const f of ['reel.js', 'reel2.js']) { const p = path.join(B, f); if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/"size": 0\.16,/g, '"size": 0.26,')); }
  const cuts = JSON.parse(fs.readFileSync(path.join(FILM, 'reel.js'), 'utf8').match(/export const CUTS = (\[[^\]]*\])/)[1]), ids = S.lines.map(l => l.id);
  for (const L of ['L02', 'L05']) { const k = ids.indexOf(L);
    node(`B ${L}`, ['styles/stick-man/tools/render/shot.mjs', '--film', B, '--frames', `${cuts[k]}-${cuts[k + 1] - 1}`, '--mp4', path.join(OUT, `B-${L}.mp4`), '--w', '720', '--h', '1280'], 20 * 60000); }
  R.ended = new Date().toISOString(); save();
}
