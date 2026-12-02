// The measure after voicing: a take against its voice direction and its format. Warns, never fails (for now, Kai 02/12).
//   node styles/stick-man/tools/run/voiceqa.mjs films/<slug> --format <name> [--no-asr]
// Reads vo/vo.wav, vo/words.json and vo/direction.json; voiceqa.py measures (seconds, ASR words heard, each line's narration
// pitch and loudness, character parts left out); this file judges: the length in measured seconds against the format's
// target, words heard against voice.direction.asr_min_pct, mood drops between adjacent lines (voice.direction.mood_drop), and a
// warning line read more than mood_drop.st semitones under the line before or after it (warningPitch).
// Writes vo/voice-qa.json and a "voice direction" section at the end of vo/voice-qa.md. Exit 0, or 2 when it cannot measure.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { readFormat } from './oneline-plan.mjs';
import { narrationSpans, moodDrops, warningPitch, lengthWarnings } from './voicedirect.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** the measures judged: { seconds, asr_pct, rows, warnings } */
export function judge(M, F) {
  const D = F.voice?.direction || {}, W = [...lengthWarnings(M.seconds, F)];
  if (M.asr_pct != null && D.asr_min_pct && M.asr_pct < D.asr_min_pct) W.push(`words heard: ${M.asr_pct} %; the format wants ${D.asr_min_pct} % (re-take, never hand-fix)`);
  W.push(...moodDrops(M.rows, D.mood_drop), ...warningPitch(M.rows, D.mood_drop?.st));
  return { seconds: M.seconds, asr_pct: M.asr_pct ?? null, rows: M.rows, warnings: W };
}

export function voiceQa(film, F, { asr = true } = {}) {
  const vo = path.join(film, 'vo'), D = JSON.parse(fs.readFileSync(path.join(vo, 'direction.json'), 'utf8'));
  const words = JSON.parse(fs.readFileSync(path.join(vo, 'words.json'), 'utf8')), spans = narrationSpans(D.lines, words);
  const sp = path.join(vo, 'voice-qa-spans.json');
  fs.writeFileSync(sp, JSON.stringify({ spans, words: D.lines.flatMap(l => String(l.text).split(/\s+/).filter(Boolean)) }));
  const r = run('python', [path.join(HERE, 'voiceqa.py'), path.join(vo, 'vo.wav'), sp, ...(asr ? [] : ['--no-asr'])], { capture: true, timeout: 600000 });
  if (r.error || r.status) throw new Error(`voiceqa.py: ${r.stderr || r.error?.message}`);
  const M = JSON.parse(r.stdout), cls = Object.fromEntries(D.lines.map(l => [l.id, l.class]));
  const J = judge({ ...M, rows: M.rows.map(x => ({ ...x, class: cls[x.id] })) }, F);
  fs.writeFileSync(path.join(vo, 'voice-qa.json'), JSON.stringify(J, null, 1) + '\n');
  const md = path.join(vo, 'voice-qa.md'), prev = fs.existsSync(md) ? fs.readFileSync(md, 'utf8').split('\n## voice direction')[0].trimEnd() + '\n\n' : '';
  fs.writeFileSync(md, `${prev}## voice direction (voiceqa.mjs: warnings only)\n\n| line | class | pitch (st) | loud (dB) |\n|---|---|---|---|\n` +
    J.rows.map(x => `| ${x.id} | ${x.class || ''} | ${x.f0 ?? '-'} | ${x.loud ?? '-'} |`).join('\n') +
    `\n\ntake: ${J.seconds} s · words heard ${J.asr_pct ?? 'not measured'} %\n\n${J.warnings.map(w => `- WARN ${w}`).join('\n') || '- no warnings'}\n`);
  return J;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [film, flag, name] = process.argv.slice(2);
  if (!film || flag !== '--format' || !name) { console.error('usage: voiceqa.mjs films/<slug> --format <name> [--no-asr]'); process.exit(2); }
  const { format: F, error } = readFormat(name);
  if (error) { console.error(error); process.exit(2); }
  try {
    const J = voiceQa(path.resolve(film), F, { asr: !process.argv.includes('--no-asr') });
    console.log(`voice qa: ${J.seconds} s, heard ${J.asr_pct ?? '-'} %, ${J.warnings.length} warning(s)`);
    for (const w of J.warnings) console.log(`  WARN ${w}`);
  } catch (e) { console.error(String(e.message || e)); process.exit(2); }
}
