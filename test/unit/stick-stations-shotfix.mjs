// Test fixture for station 4's shot check (stations/shotcheck.mjs): real record objects as shotcheck.mjs writes them,
// with a dailies still and a reference picture on disk (64 x 64 PNG headers) and three distinct judges' reads bound to
// them by sha256. answers: one answer per judge question for every judge, or a list of three such objects.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
const { needKey } = await import('../../styles/stick-man/stations/shotcheck.mjs');
const { QUESTIONS } = await import('../../styles/stick-man/stations/judge.mjs');

const png = (f, seed) => { const b = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12); b.writeUInt32BE(64, 16); b.writeUInt32BE(64, 20); b.write(seed, 40); fs.writeFileSync(f, b); return f; };
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const YES = Object.fromEntries(QUESTIONS.map(q => [q, 'yes']));
// at: the bible era and its words the judges answered for (a record counts only under them)
export function shotRecord(film, need, code, answers = YES, { era = 'modern', eraText = '' } = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shotcheck-'))) {
  const still = png(path.join(dir, `${code.replace(/\W+/g, '-')}-strip.png`), `still ${film} ${code}`), ref = png(path.join(dir, 'ref.png'), `ref ${film}`);
  const per = Array.isArray(answers) ? answers : [answers, answers, answers];
  return { v: 1, film, need: needKey(need), code, era, eraText, detail: need.detail || [], dailies: [{ file: still, sha256: sha(still) }], ref: { file: ref, sha256: sha(ref) },
    reads: per.map((a, i) => ({ judge: `sonnet:fixture-${i}`, answers: { ...YES, ...a }, evidence: Object.fromEntries(QUESTIONS.map(q => [q, `what judge ${i} saw for ${q}`])), frameSha256: sha(still), refSha256: sha(ref) })) };
}
// a records Map for settle()/resolve(): every [need, code] pair checked with these answers
export const records = (film, pairs, answers = YES, at = {}) => new Map(pairs.map(([need, code]) => [`${needKey(need)}@${code}`, shotRecord(film, need, code, answers, at)]));
