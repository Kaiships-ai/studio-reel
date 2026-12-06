// The film's mix, built from film.json.sound + film.json.voice (replaces hand/layer.py).
//   node styles/stick-man/tools/run/filmmix.mjs films/<name> [--out audio/mix.wav] [--dry]
// --dry prints the cue list and the ffmpeg command and runs nothing. Missing audio assets are listed; no audio is made up.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
export function mixPlan(dir, out = 'audio/mix.wav') {
  const F = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')), S = F.sound, V = F.voice;
  if (!S || !V) throw new Error('film.json has no sound/voice (run filmsound.mjs)');
  const ins = [], f = [], labels = [], missing = [], A = a => path.join(dir, a);
  const add = (asset, chain, lab) => { if (!fs.existsSync(A(asset))) missing.push(asset); ins.push('-i', A(asset)); f.push(`[${ins.length / 2 - 1}:a]${chain}[${lab}]`); labels.push(`[${lab}]`); };
  // duck windows: word spans (+pad) merged
  const sp = []; for (const w of V.words) { const a = Math.max(0, w.t0 - S.duck.padBefore), b = w.t1 + S.duck.padAfter; if (sp.length && a <= sp.at(-1)[1]) sp.at(-1)[1] = Math.max(sp.at(-1)[1], b); else sp.push([a, b]); }
  const duckExpr = sp.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+');
  add(V.asset, 'aformat=channel_layouts=stereo', 'voice');
  for (const s of S.stems.filter(s => s.lane !== 'voice')) add(s.asset, 'aformat=channel_layouts=stereo', s.id);
  for (const c of S.cues) {
    const ms = Math.round(c.f / S.fps * 1000), end = c.fadeAt ? `afade=t=out:st=${((c.fadeAt - c.f) / S.fps - 0.08).toFixed(3)}:d=0.08,` : '';
    const L = Math.min(1, Math.max(0, 0.5 - c.pan / 2)), R = 1 - L;   // pan -1 left .. 1 right
    // vol = dB against the voice (layer.py); the mixer takes it as dB on the effect's own level, the master loudnorm sets the rest
    add(c.asset, `aformat=channel_layouts=stereo,${end}${c.duck ? `volume=${S.duck.db}dB:enable='${duckExpr}',` : ''}volume=${c.vol}dB,pan=stereo|c0=${(2 * L).toFixed(2)}*c0|c1=${(2 * R).toFixed(2)}*c1,adelay=${ms}|${ms}`, c.id);
  }
  const g = `${f.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,loudnorm=I=${S.master.lufs}:TP=${S.master.tp}:LRA=11[mix]`;
  return { cues: S.cues, missing, argv: ['-y', ...ins, '-filter_complex', g, '-map', '[mix]', '-ar', '48000', '-c:a', 'pcm_s24le', A(out)] };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [dir, ...r] = process.argv.slice(2); if (!dir) { console.error('usage: filmmix.mjs films/<name> [--out p] [--dry]'); process.exit(2); }
  const p = mixPlan(dir, r.includes('--out') ? r[r.indexOf('--out') + 1] : undefined);
  if (r.includes('--dry')) {
    console.log('cue\tframe\tsec\tdB\tpan\tlane\tasset'); for (const c of p.cues) console.log(`${c.id}\t${c.f}\t${(c.f / 30).toFixed(2)}\t${c.vol}\t${c.pan}\t${c.lane}\t${c.asset}`);
    console.log(`\nmissing assets (${p.missing.length}): ${[...new Set(p.missing)].join(' ') || 'none'}\n\nffmpeg ${p.argv.map(a => /[\s;\[\]'()]/.test(a) ? `'${a}'` : a).join(' ')}`);
  } else { if (p.missing.length) { console.error(`missing: ${[...new Set(p.missing)].join(' ')}`); process.exit(3); } process.exit(spawnSync('ffmpeg', p.argv, { stdio: 'inherit' }).status); }
}
