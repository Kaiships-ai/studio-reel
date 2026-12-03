import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';
import { sfxFaults, FLOOR_PER_MIN, RICK_FX_PER_MIN, VERB_CUES, FEEL_CUES, FX, CUE_SLACK_F } from '../../styles/stick-man/tools/run/oneline-sfx.mjs';
import { ACTING } from '../../styles/stick-man/tools/run/oneline-acting.mjs';
import { PHYS } from '../../styles/stick-man/kit/fx/physfx.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers;
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
// what the page does with a sound beat (play.js resolveBeatFrame + __cues): the word's frame plus the offset, in seconds
const engineCues = (B, words) => B.data.flatMap(A => A.beats).filter(b => b.do === 'sound' || b.sound).map(b => {
  if (typeof b.f === 'number') return { t: b.f / 30, name: b.name };
  const w = words.filter(x => x.line === b.line && norm(x.word) === norm(b.on))[(b.nth || 1) - 1];
  return { t: (Math.round(w.t0 * 30) + (b.offset ?? -2)) / 30, name: b.sound || b.name };
}).sort((p, q) => p.t - q.t);

test('the bulls film: each cue sits on its action word or the stressed word, its effect is built in the same act, and the film clears the floor', () => {
  const S = bulls(), words = wordsOf(S), B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS);
  const by = Object.fromEntries(B.cues.map(r => [`${r.line} ${norm(r.word)}`, `${r.sound}${r.fx ? `+${r.fx}` : ''}`]));
  assert.equal(by['L02 bangs'], 'clunk+dust');
  assert.equal(by['L05 charges'], 'thud+dust');
  assert.equal(by['L06 swings'], 'whoosh');
  assert.equal(by['L09 red'], 'ding+sparkle');
  assert.equal(B.cues.filter(r => r.line === 'L06').length, 2, 'both swings of L06 sound');
  for (const A of B.data) for (const b of A.beats.filter(q => q.do === 'fire')) assert.ok(A.make[b.who], `${b.who} fires in an act that builds it`);
  const R = sfxFaults({ rows: B.cues, cues: engineCues(B, words), words, frames: B.end + 1 });
  assert.deepEqual(R.faults, []);
  assert.ok(R.rows.every(r => r.off === 0));
});

test('controls: a cue moved off its word, a missing cue and a thin film each fail', () => {
  const S = bulls(), words = wordsOf(S), B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS), cues = engineCues(B, words), frames = B.end + 1;
  const late = cues.map(c => c.name === 'clunk' ? { ...c, t: c.t + (CUE_SLACK_F + 2) / 30 } : c);
  assert.deepEqual(sfxFaults({ rows: B.cues, cues: late, words, frames }).faults.map(f => f.fault), [`clunk +${CUE_SLACK_F + 2} frames off its word`]);
  assert.deepEqual(sfxFaults({ rows: B.cues, cues: cues.filter(c => c.name !== 'ding'), words, frames }).faults.map(f => f.fault), ['no ding cue in the film']);
  const thin = sfxFaults({ rows: [], cues: cues.slice(0, Math.floor(FLOOR_PER_MIN * frames / 30 / 60) - 1), words, frames });
  assert.match(thin.faults[0].fault, /effects a minute, under rick's 15\.6/);
  assert.equal(sfxFaults({ rows: [{ ...B.cues[0], sound: 'kazoo' }], cues, words, frames }).faults.at(-1).fault, 'no kazoo cue in the film');
});

test('without the acting layer no line has a sound or an effect', () => {
  const S = bulls(), B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS.filter(x => x !== 'acting'));
  assert.equal(B.cues, undefined);
  assert.ok(B.data.every(A => !A.beats.some(b => b.do === 'sound' || b.do === 'fire' || b.sound) && Object.keys(A.make).join() === 'world'));
});

test('every cue plays a recorded library sound the reel page keeps, every effect is a kit kind, every feeling is one the acting table knows', () => {
  const lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/sound/library.json'), 'utf8'));
  const page = new Set([...fs.readFileSync(path.join(ROOT, 'styles/stick-man/engine/play.js'), 'utf8').match(/const BANK = new Set\(\[([\s\S]*?)\]\)/)[1].matchAll(/'([a-z_]+)'/g)].map(m => m[1]));
  for (const r of [...VERB_CUES, ...Object.values(FEEL_CUES)]) {
    assert.ok(lib[r.sound] && page.has(r.sound), `${r.sound}: not a library sound the page keeps`);
    assert.ok(r.fx == null || FX[r.fx], `${r.fx}: no such effect`);
  }
  for (const f of Object.values(FX)) assert.ok(PHYS[f.kind], `${f.kind}: not a kit effect`);
  assert.deepEqual(Object.keys(FEEL_CUES).filter(k => !ACTING[k]), []);
  assert.ok(FLOOR_PER_MIN === RICK_FX_PER_MIN.low && RICK_FX_PER_MIN.low <= RICK_FX_PER_MIN.median);
});
