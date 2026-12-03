// S4 lip sync proof (not for merge): the bulls film as in the S4 step 1 proof (take r2fix-b, the Air-made city bullring, 720x1280),
// then for L03 and L05 the mouth per frame (shot.mjs --dbg) and a close-up with the voice; the after run also renders the two
// lines with the face's own open mouth kept (talkMix left out: option A) beside the viseme mix (option B).
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const OUT = path.resolve(process.argv[2]), TAG = process.argv[3] || 'after', FILM = `films/s4lip-${TAG}-${process.env.JOB_ID || 'local'}`, R = { started: new Date().toISOString(), steps: [] };
fs.mkdirSync(OUT, { recursive: true });
const save = () => fs.writeFileSync(path.join(OUT, 'run.json'), JSON.stringify(R, null, 1));
const step = (name, cmd, args, ms) => { const t = Date.now(), r = spawnSync(cmd, args, { stdio: 'inherit', timeout: ms }); R.steps.push({ name, exit: r.status, signal: r.signal, s: +((Date.now() - t) / 1000).toFixed(1) }); save(); return r.status === 0; };
const node = (name, args, ms) => step(name, process.execPath, args, ms);
spawnSync('tar', ['xzf', 'test/fixtures/s4-proof/city-bullring.tgz'], { stdio: 'inherit' });
const SCRIPT = 'test/fixtures/s3-world/bulls-r2-places.json', S = JSON.parse(fs.readFileSync(SCRIPT, 'utf8'));
node('oneline', ['styles/stick-man/tools/run/oneline.mjs', S.topic, '--format', 'ricksclips', '--script', SCRIPT, '--auto',
  '--take', path.resolve('test/fixtures/gd3-run/r2fix-b.mp3'), '--storyreel', 'warn', '--size', '720x1280', '--out', FILM], 60 * 60000);
const mp4 = path.join(FILM, 'renders', `${path.basename(FILM)}_draft_720.mp4`);
node('framecheck', ['styles/stick-man/tools/gates/framecheck.mjs', mp4], 20 * 60000);
for (const f of ['oneline.json', 'reel.js', 'reel2.js', 'vo/words.json', 'vo/vo.wav', 'renders/contact.jpg']) if (fs.existsSync(path.join(FILM, f))) fs.copyFileSync(path.join(FILM, f), path.join(OUT, path.basename(f)));
if (fs.existsSync(mp4)) fs.copyFileSync(mp4, path.join(OUT, 'film.mp4'));
const cuts = JSON.parse(fs.readFileSync(path.join(FILM, 'reel.js'), 'utf8').match(/export const CUTS = (\[[^\]]*\])/)[1]), ids = S.lines.map(l => l.id);
const variants = { [TAG === 'after' ? 'B' : 'main']: FILM };
if (TAG === 'after') {
  const A = `${FILM}-A`; fs.cpSync(FILM, A, { recursive: true });
  for (const f of ['reel.js', 'reel2.js']) { const p = path.join(A, f); if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\n\s*"talkMix": "viseme",/g, '')); }
  variants.A = A;
}
for (const L of ['L03', 'L05']) {
  const k = ids.indexOf(L), fr = `${cuts[k]}-${cuts[k + 1] - 1}`;
  for (const [v, F] of Object.entries(variants)) {
    const dbg = path.join(OUT, `${v}-${L}.jsonl`), clip = path.join(OUT, `${v}-${L}.mp4`);
    node(`dbg ${v} ${L}`, ['styles/stick-man/tools/render/shot.mjs', '--film', F, '--frames', fr, '--dbg', dbg, '--w', '720', '--h', '1280'], 15 * 60000);
    node(`clip ${v} ${L}`, ['styles/stick-man/tools/render/shot.mjs', '--film', F, '--frames', fr, '--mp4', clip, '--w', '720', '--h', '1280'], 20 * 60000);
    if (!fs.existsSync(dbg) || !fs.existsSync(clip)) continue;
    const rows = fs.readFileSync(dbg, 'utf8').trim().split('\n').map(x => JSON.parse(x)), boxes = [];
    for (const r of rows) for (const [n, a] of Object.entries(r.actors || {})) if ((n === 'you' || n === 'p1') && a.inFrame && a.head?.length === 4) boxes.push(a.head);
    if (!boxes.length) continue;
    const med = i => boxes.map(b => b[i]).sort((x, y) => x - y)[boxes.length >> 1], [x0, y0, x1, y1] = [0, 1, 2, 3].map(med);
    const side = Math.min(720, Math.max(240, 3.2 * Math.max(x1 - x0, y1 - y0))), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 0.25 * side;
    const X = Math.round(Math.max(0, Math.min(720 - side, cx - side / 2))), Y = Math.round(Math.max(0, Math.min(1280 - side, cy - side / 2)));
    step(`close-up ${v} ${L}`, 'ffmpeg', ['-y', '-v', 'error', '-i', clip, '-vf', `crop=${Math.round(side)}:${Math.round(side)}:${X}:${Y},scale=540:540:flags=lanczos`, '-c:a', 'copy', path.join(OUT, `${v}-${L}-cu.mp4`)], 5 * 60000);
  }
}
R.ended = new Date().toISOString(); save();
