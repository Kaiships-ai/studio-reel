// Stop 3 blind pairs: recipebar's pairPlan and windows (12 spans of 7 s at the same script lines, sides and order random)
// between any two renders of the run, plus the whole films as A and B at random. pairs.json is the sealed key (which side
// is which render, each mp4's sha256, each render's pipeline); page.json and the clips are all the page shows.
// node test/fixtures/s4-stop3/pairs.mjs --a <dir>/s4.mp4 --b <dir>/v1.mp4 --ref <rick mp4> --out <dir> [--audio]
// (each render needs <name>.oneline.json and <name>.pipeline.json beside it, as run.mjs writes them)
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { pairPlan, KAI } from '../../../styles/stick-man/tools/run/recipebar.mjs';
import { run } from '../../../kit/env.mjs';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
if (!opt('a') || !opt('b') || !opt('ref') || !opt('out')) { console.error('usage: pairs.mjs --a <mp4> --b <mp4> --ref <rick mp4> --out <dir> [--audio]'); process.exit(2); }
const AUDIO = args.includes('--audio'), OUT = path.resolve(opt('out'));
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const probe = (f, e) => run('ffprobe', ['-v', 'error', ...e, '-of', 'csv=p=0', f], { capture: true }).stdout.trim();
const ff = a => { const r = run('ffmpeg', ['-y', '-v', 'error', ...a], { capture: true, timeout: 600000 }); if (r.status) throw new Error(`ffmpeg: ${String(r.stderr).slice(0, 300)}`); };
const render = f => {
  const id = path.basename(f, '.mp4'), side = n => f.replace(/\.mp4$/, n), log = JSON.parse(fs.readFileSync(side('.oneline.json'), 'utf8'));
  const [a, b] = probe(f, ['-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate']).split('/').map(Number);
  return { id, file: path.resolve(f), sha256: sha256(f), pipeline: JSON.parse(fs.readFileSync(side('.pipeline.json'), 'utf8')),
    dur: Number(probe(f, ['-show_entries', 'format=duration'])), anchors: log.sheet_frames.map(x => x / (a / (b || 1))) };
};
const cut = (src, from, sec, out, audio = AUDIO) => {
  ff(['-ss', String(from), '-t', String(sec), '-i', src, ...(audio ? ['-c:a', 'aac', '-b:a', '128k'] : ['-an']), '-map_metadata', '-1',
    '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30', '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  return { file: path.basename(out), sha256: sha256(out) };
};

const A = render(opt('a')), B = render(opt('b')), test = `${A.id}>${B.id}`;
fs.mkdirSync(OUT, { recursive: true });
const rename = s => ({ ...s, clip: s.clip === 'v1' ? A.id : B.id });
const pairs = pairPlan({ v1: A, bare: B }).map(p => ({ ...p, test, left: rename(p.left), right: rename(p.right) })).map(p => ({
  ...p, left: { ...p.left, ...cut(p.left.clip === A.id ? A.file : B.file, p.left.from, KAI.seconds, path.join(OUT, `${p.id}-L.mp4`)) },
  right: { ...p.right, ...cut(p.right.clip === A.id ? A.file : B.file, p.right.from, KAI.seconds, path.join(OUT, `${p.id}-R.mp4`)) },
}));
const [first, second] = crypto.randomInt(2) ? [B, A] : [A, B];
const full = { A: { clip: first.id, ...cut(first.file, 0, first.dur, path.join(OUT, 'film-A.mp4'), true) }, B: { clip: second.id, ...cut(second.file, 0, second.dur, path.join(OUT, 'film-B.mp4'), true) } };
const refDur = Number(probe(opt('ref'), ['-show_entries', 'format=duration'])), top = +(refDur * 0.3).toFixed(2);
const ref = { clip: `rick:${path.basename(opt('ref'), '.mp4').replace(/^ref-/, '')}`, from: top, to: +(top + 2 * KAI.seconds).toFixed(2), ...cut(opt('ref'), top, 2 * KAI.seconds, path.join(OUT, 'ref.mp4'), false) };
const M = { test, made: new Date().toISOString(), seconds: KAI.seconds, audio: AUDIO,
  renders: { [A.id]: A.sha256, [B.id]: B.sha256 }, pipeline: { [A.id]: A.pipeline, [B.id]: B.pipeline }, ref, full, pairs };
fs.writeFileSync(path.join(OUT, 'pairs.json'), JSON.stringify(M, null, 1) + '\n');
const side = s => ({ file: s.file, sha256: s.sha256 });
fs.writeFileSync(path.join(OUT, 'page.json'), JSON.stringify({ ref: side(ref), full: { A: side(full.A), B: side(full.B) }, pairs: pairs.map(p => ({ id: p.id, left: side(p.left), right: side(p.right) })) }, null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'pairs.json.sha256'), `${sha256(path.join(OUT, 'pairs.json'))}  pairs.json\n`);
console.log(`${test}: ${pairs.length} pairs, film-A/B and ref.mp4 in ${OUT}; the page reads page.json, pairs.json is the sealed key`);
