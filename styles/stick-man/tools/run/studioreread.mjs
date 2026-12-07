import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { readFormat } from './oneline-plan.mjs';
import { elevenTake, elevenKey } from './voicetake.mjs';
import { taggedScript, forModel, wordsFromAlignment, spokenWords } from './voicedirect.mjs';
import { markVoice } from './mixstale.mjs';
import * as live from './studiolive.mjs';

const readJson = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
const ff = args => { const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-v', 'error', ...args], { encoding: 'utf8', timeout: 120000 }); if (r.error || r.status) throw new Error(`ffmpeg: ${r.stderr || r.error?.message}`); };

export const lineText = (vo, line, rows) => {
  const D = readJson(path.join(vo, 'direction.json')), S = readJson(path.join(vo, 'script.json')), d = D?.lines?.find(l => l.id === line), s = S?.lines?.find(l => l.id === line);
  return { plain: (d || s)?.text ?? rows.map(r => r.word).join(' '), direction: d };
};

export const fitSpan = (rowsNew, [a, b]) => {
  const n0 = rowsNew[0].t0, n1 = rowsNew.at(-1).t1, r = (n1 - n0) / (b - a);
  if (!(r >= 0.5 && r <= 2)) throw new Error(`the new reading is ${(n1 - n0).toFixed(2)} s, the old line ${(b - a).toFixed(2)} s: too far apart to fit`);
  return { n0, n1, r, rows: rowsNew.map(w => ({ ...w, t0: +(a + (w.t0 - n0) / r).toFixed(3), t1: +(a + (w.t1 - n0) / r).toFixed(3) })) };
};

export async function reread({ root, film, line, key = elevenKey(root), fetch }) {
  const t0 = performance.now(), dir = path.join(root, film), vo = path.join(dir, 'vo'), words = readJson(path.join(vo, 'words.json'));
  const rows = (words || []).filter(w => w.line === line);
  if (!rows.length) throw new Error(`no line ${line} in ${film}/vo/words.json`);
  const O = readJson(path.join(dir, 'oneline.json')), { format, error } = readFormat(O?.format || ''); if (error) throw new Error(error);
  const voice = format.voice, { plain, direction } = lineText(vo, line, rows);
  const text = direction ? forModel(taggedScript({ lines: [direction] }), voice.model) : plain, id = `${line}-${Date.now()}`;
  const T = await elevenTake({ text, voice, key, fetch });
  const fit = fitSpan(wordsFromAlignment(T.alignment, [{ id: line, text: direction?.text ?? plain }]), [rows[0].t0, rows.at(-1).t1]);
  const tmp = path.join(vo, `.reread-${id}`); fs.mkdirSync(tmp, { recursive: true });
  try {
    const mp3 = path.join(tmp, 'new.mp3'), out = path.join(tmp, 'vo.wav'), a = rows[0].t0, b = rows.at(-1).t1;
    fs.writeFileSync(mp3, T.audio);
    ff(['-i', path.join(vo, 'vo.wav'), '-i', mp3, '-filter_complex',
      `[0:a]atrim=0:${a},asetpts=PTS-STARTPTS[h];[1:a]aresample=48000,atrim=${fit.n0}:${fit.n1},asetpts=PTS-STARTPTS,atempo=${fit.r}[m];[0:a]atrim=${b},asetpts=PTS-STARTPTS[t];[h][m][t]concat=n=3:v=0:a=1`, '-ac', '1', '-ar', '48000', out]);
    fs.copyFileSync(path.join(vo, 'vo.wav'), path.join(vo, 'vo.prev.wav')); fs.renameSync(out, path.join(vo, 'vo.wav'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  markVoice(dir);   // a saved audio/mix.wav still has the old reading in it: Make mixes again
  const next = words.map(w => w.line === line ? fit.rows[rows.indexOf(w)] : w);
  fs.writeFileSync(path.join(vo, 'words.json'), JSON.stringify(next, null, 0));
  const F = readJson(path.join(dir, 'film.json'));
  if (F.voice?.words) { let k = 0; F.voice.words = F.voice.words.map(w => w.line === line ? { ...w, ...fit.rows[k++] } : w); live.writeFilm(root, film, F, `voice ${line} read again`); }
  return { ms: Math.round(performance.now() - t0), line, ratio: +fit.r.toFixed(3), words: fit.rows.length, spoken: spokenWords(plain).length, wordRows: next, voiceWords: F.voice?.words ?? null, url: `/${film}/vo/vo.wav?v=${Date.now()}` };
}
