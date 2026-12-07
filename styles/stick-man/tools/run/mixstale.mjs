// A film with a saved audio/mix.wav keeps playing that file at Make. An edit that changes what should be heard (a sound beat edited in the
// Sound tab, a line read again) writes audio/mix.stale.json beside it; Make rebuilds the mix from it with mix.py and clears it.
//   { voice: true }                       the voice changed: mix again from the same cues
//   { remove: [{t, name}], add: [{t, name, strength}] }   cues the edits took out / put in (audio/cues.json is the picture's cue list)
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { soundT, nameOf } from '../../studio/sound.js';

const FPS = 30, lineNo = s => Number(String(s).replace(/\D/g, ''));
const stalePath = (dir) => path.join(dir, 'audio', 'mix.stale.json');
const readJson = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;

// the cues one act's sound beats make: what engine/verbs_fx.js puts on the act and play.js __cues renames to {t, name, strength}
export function beatCues(beats, wordRows, fps = FPS) {
  const W = (wordRows || []).map(w => [w.word, w.t0, w.t1, lineNo(w.line)]);
  return (beats || []).filter(b => b.do === 'sound').map(b => ({ t: +soundT(b, W, fps, lineNo).toFixed(4), name: nameOf(b), strength: +Math.min(1, Math.max(0.55, 0.55 + 0.6 * (b.strength ?? 0.5))).toFixed(2) }));
}
const same = (a, b) => a.name === b.name && Math.abs(a.t - b.t) <= 2 / FPS;

export function markSound(dir, before, after) {
  if (!fs.existsSync(path.join(dir, 'audio', 'mix.wav'))) return;
  const old = beatCues(before.beats, before.words), now = beatCues(after.beats, before.words), M = readJson(stalePath(dir)) || {};
  const gone = old.filter(o => !now.some(n => same(n, o) && n.strength === o.strength)), came = now.filter(n => !old.some(o => same(n, o) && n.strength === o.strength));
  if (!gone.length && !came.length) return;
  fs.mkdirSync(path.join(dir, 'audio'), { recursive: true });
  fs.writeFileSync(stalePath(dir), JSON.stringify({ ...M, remove: [...(M.remove || []), ...gone], add: [...(M.add || []).filter(a => !gone.some(g => same(a, g))), ...came] }));
}
export function markVoice(dir) {
  if (!fs.existsSync(path.join(dir, 'audio', 'mix.wav'))) return;
  fs.writeFileSync(stalePath(dir), JSON.stringify({ ...(readJson(stalePath(dir)) || {}), voice: true }));
}
export const isStale = dir => fs.existsSync(path.join(dir, 'audio', 'mix.wav')) && fs.existsSync(stalePath(dir));

// the cue list the new mix is made from: the picture's cues, less what the edits removed, plus what they added
export function editedCues(cues, M) {
  const kept = (cues || []).filter(c => !(M.remove || []).some(r => same(c, r)));
  return [...kept, ...(M.add || [])].sort((a, b) => a.t - b.t);
}
export function pythonFor(root) {
  const roots = [root], g = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }); if (!g.status) roots.push(path.dirname(path.resolve(root, g.stdout.trim())));
  return [process.env.STUDIO_PYTHON, ...roots.flatMap(r => ['default', 'full'].map(e => path.join(r, '.pixi/envs', e, 'bin/python')))].find(p => p && fs.existsSync(p)) || 'python3';
}
// snap = the copy Make sends; src = the film. Rebuilds snap/audio/mix.wav, then keeps it (and the new cue list) in the film and clears the mark.
export function rebuildMix(root, src, snap, run = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 600000 }); if (r.error || r.status) throw new Error(`mix.py: ${(r.stderr || r.error?.message || '').trim().split('\n').pop()}`); }) {
  if (!isStale(src)) return false;
  const M = readJson(stalePath(src)), A = path.join(snap, 'audio'), bed = path.join(A, 'bed.wav');
  fs.writeFileSync(path.join(A, 'cues.json'), JSON.stringify(editedCues(readJson(path.join(src, 'audio', 'cues.json')), M)));
  run(pythonFor(root), [path.join(root, 'styles/stick-man/tools/run/mix.py'), snap, ...(fs.existsSync(bed) ? ['--music-stem', bed] : [])]);
  for (const f of ['mix.wav', 'cues.json']) fs.copyFileSync(path.join(A, f), path.join(src, 'audio', f));
  fs.rmSync(stalePath(src), { force: true }); return true;
}
