import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { moments, narration, verdictLine, SLICE, LINE } from '../../tools/run/slicegate.mjs';
import { slicecheck, touches } from '../../tools/run/slicecheck.mjs';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/regress/bulls', f), 'utf8'));

test('the blind gate shows every staged verb of the slice at its word frame, at least SLICE.min moments (the old fixed times missed them)', () => {
  const B = buildFilm(read('plan.json'), read('words.json'), 'b', 30, readRecipe('ricksclips').recipe.layers, { captions: 'word' });
  const [a, b] = SLICE.frames.split('-').map(Number), staged = B.staging.filter(r => !r.skipped && r.f >= a && r.f <= b), ms = moments(B.staging);
  assert.ok(staged.length >= 6 && ms.length >= SLICE.min);
  for (const r of staged) assert.ok(ms.some(m => Math.abs(m.f - r.f) <= SLICE.merge_f && m.what.includes(`on "${r.word}"`)), `${r.line} ${r.verb} on "${r.word}" f${r.f} is shown`);
  assert.ok(ms.every(m => Math.abs(m.t - (m.f - a) / 30) < 0.05));
  const fixed = SLICE.fill.map(t => a + Math.round(t * 30));
  assert.ok(staged.some(r => !fixed.some(f => Math.abs(f - r.f) <= SLICE.merge_f)), 'control: the fixed times miss a staged verb');
  const few = moments([{ line: 'L1', who: 'bull', verb: 'charge', word: 'x', f: a + 30 }]);
  assert.equal(few.length, SLICE.min, 'one verb: filled up to SLICE.min');
  assert.match(narration(read('plan.json'), B.staging), /^The bull walks right past .* The laughing stops\.$/, 'the reviewer hears the lines staged in the slice');
});

test('the verdict line: X and Y turned into machine and golden through each key', () => {
  const keys = { b: { X: 'golden', Y: 'machine' }, c: { X: 'machine', Y: 'golden' } };
  const line = verdictLine('regress-0123456789ab-1200', { b: 'X better', c: 'X better' }, keys);
  assert.equal(line, 'Slice gate: projob regress-0123456789ab-1200 · vs b: golden better · vs c: machine better');
  assert.match(line, LINE);
  assert.throws(() => verdictLine('regress-0123456789ab-1200', { b: 'better', c: 'equal' }, keys));
});

const SHA = '0123456789abcdef0123456789abcdef01234567';
const fakeGit = ({ known = [SHA], mine = [SHA], after = [] } = {}) => a => {
  if (a[0] === 'rev-parse') { const s = known.find(k => k.startsWith(a[3].replace('^{commit}', ''))); if (!s) throw new Error('unknown'); return s + '\n'; }
  if (a[0] === 'merge-base') { if (!mine.includes(a[2])) throw new Error('not an ancestor'); return ''; }
  if (a[0] === 'log') return after.join('\n');
  throw new Error(a.join(' '));
};
const body = `## Summary\n\nSlice gate: projob regress-${SHA.slice(0, 12)}-2310 · vs b: golden better · vs c: machine better\n`;

test('slicecheck: a pipeline change needs the verdict line, rendered at a commit of the branch with no pipeline change after it', () => {
  const pipe = ['styles/stick-man/tools/run/oneline-camera.mjs'], docs = ['docs/x.md', 'tools/run/ciwait.mjs'];
  assert.deepEqual(touches(docs), []);
  assert.equal(slicecheck(docs, '', fakeGit()), null, 'no pipeline file: not needed');
  assert.equal(slicecheck(pipe, body, fakeGit()), null);
  assert.match(slicecheck(pipe, 'no line here', fakeGit()), /has no line "Slice gate/);
  assert.match(slicecheck(pipe, body.replace('machine better', 'great'), fakeGit()), /has no line/);
  assert.match(slicecheck(pipe, body, fakeGit({ known: [] })), /no commit/);
  assert.match(slicecheck(pipe, body, fakeGit({ mine: [] })), /not a commit of this branch/);
  assert.match(slicecheck(pipe, body, fakeGit({ after: ['styles/stick-man/kit/fx/creature.js'] })), /pipeline changed after it/);
  assert.equal(slicecheck(pipe, body, fakeGit({ after: ['docs/notes.md'] })), null, 'a later docs commit keeps the verdict');
});
