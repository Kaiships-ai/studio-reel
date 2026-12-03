import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFormat, buildFilm, HERO_CLIPS, HERO_EXPRS } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { ACTING, PACE, feelingOf, talkFaults } from '../../styles/stick-man/tools/run/oneline-acting.mjs';
import { visemeTrack } from '../../styles/stick-man/engine/acting.js';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';
import { EXPRESSIONS } from '../../styles/stick-man/engine/expressions.js';
import { expandClips } from '../../styles/stick-man/motion-lib/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const F = readFormat('ricksclips').format;
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const unacted = B => B.storyboard.lines.map(l => l.id).filter(id => !B.data.some(A => A.beats.some(b => b.line === id && b.who === 'you' && b.expr)));

test('ricksclips: every line of the bulls film acts a feeling at its stressed word; without the acting layer none does', () => {
  const S = bulls(), layers = readRecipe('ricksclips').recipe.layers, B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, layers);
  assert.deepEqual(unacted(B), []);
  assert.equal(B.acting.length, S.lines.length);
  assert.ok(B.data.every(A => A.headMarks === 'bold'));
  assert.match(B.files['reel.js'], /^import '\/styles\/stick-man\/engine\/facestyles\/s2expr\.js';$/m);
  assert.ok(B.acting.filter(r => r.marks.length).length >= 4, 'at least 4 lines carry a head mark');
  const L05 = B.acting.find(r => r.line === 'L05');
  assert.deepEqual([L05.feeling, L05.from, L05.on, L05.face, L05.marks], ['shocked', 'surprised', 'past', 'e_shock', ['exclaim']]);
  const keys = B.data.flatMap(A => A.anim.you);
  assert.ok(keys.every(k => k.takeover != null), 'every lead key takes over from the clip before it');
  assert.ok(keys.length > S.lines.length, 'the feeling\'s clip is a key of its own inside the line');
  const bare = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, layers.filter(x => x !== 'acting'));
  assert.deepEqual(unacted(bare), S.lines.map(l => l.id));
  assert.ok(bare.data.every(A => A.headMarks === undefined && !A.anim.you.some(k => 'takeover' in k)));
});

test('every delivery word of the format names a feeling or the pace; every feeling plays a face-on clip and an approved face', () => {
  const named = new Set(Object.values(ACTING).flatMap(r => r.delivery));
  assert.deepEqual(F.voice.direction.words.filter(w => !named.has(w) && !PACE.includes(w)), []);
  for (const [k, r] of Object.entries(ACTING)) {
    assert.ok(HERO_CLIPS[r.clip], `${k}: ${r.clip} hides the face or is not a hero clip`);
    assert.ok(r.expression ? EXPRESSIONS[r.expression] : HERO_EXPRS.includes(r.face), `${k}: no approved face`);
  }
  assert.deepEqual(HERO_EXPRS.filter(e => !Object.values(ACTING).some(r => r.expr.includes(e))), []);
  assert.equal(feelingOf({ delivery: 'faster, rising', expr: 'worried' }).feeling, 'hushed');
});

test('a clip key with takeover stops the clip before it; without it both clips play on (the old keys)', () => {
  const keys = [{ f: 0, clip: 'Idle_Stand_Loop', pos: [0, 0] }, { f: 100, clip: 'Gest_Point_Once', pos: [0, 0] }];
  const old = expandClips(keys), cut = expandClips([keys[0], { ...keys[1], takeover: 6 }]), point = expandClips([keys[1]]).length;
  assert.ok(old.filter(k => k.f >= 95).length > point, 'the idle keeps playing under the point');
  assert.equal(cut.filter(k => k.f > 94).length, point);
  assert.equal(cut.filter(k => k.f <= 94).length, old.filter(k => k.f <= 94).length);
});

test('a line with no aligned words is skipped and logged, the other lines still act', () => {
  const S = bulls(), layers = readRecipe('ricksclips').recipe.layers, gap = S.lines[3].id;
  const B = buildFilm(structuredClone(S), wordsOf(S).filter(w => w.line !== gap), 'b', 30, layers);
  assert.deepEqual(B.acting.find(r => r.line === gap), { line: gap, skipped: 'no aligned words' });
  assert.deepEqual(unacted(B), [gap]);
  assert.equal(B.acting.filter(r => !r.skipped).length, S.lines.length - 1);
});

const talks = B => B.data.flatMap(A => A.beats).filter(b => b.do === 'talk');
const realWords = S => S.lines.flatMap((l, k) => l.text.replace(/"/g, ' ').split(/\s+/).filter(Boolean).map((w, i) => ({ line: l.id, i, word: w, t0: k * 8 + i * 0.3, t1: k * 8 + i * 0.3 + 0.22 })));

test('lip sync: every voiced line of the bulls film has a talk beat, the farmer says his own words; without the acting layer nobody talks', () => {
  const S = bulls(), W = realWords(S), layers = readRecipe('ricksclips').recipe.layers, B = buildFilm(structuredClone(S), W, 'b', 30, layers);
  assert.deepEqual(B.talk, []);
  assert.deepEqual(S.lines.filter(l => !talks(B).some(b => b.line === l.id)).map(l => l.id), []);
  assert.deepEqual(talks(B).filter(b => b.line === 'L03').map(b => [b.who, b.words]), [['you', [0, 13]], ['p1', [14, 22]]]);
  assert.deepEqual(talks(buildFilm(structuredClone(S), W, 'b', 30, layers.filter(x => x !== 'acting'))), []);
});

test('lip sync check: a voiced line with no talk beat, two mouths on one word, the narrator in another mouth, a mouth open in silence each fail', () => {
  const S = bulls(), W = realWords(S), B = buildFilm(structuredClone(S), W, 'b', 30, readRecipe('ricksclips').recipe.layers), beats = B.data.flatMap(A => A.beats);
  assert.deepEqual(talkFaults(S.lines, W, beats), []);
  assert.deepEqual(talkFaults(S.lines, W, beats.filter(b => !(b.do === 'talk' && b.line === 'L05'))), [{ line: 'L05', fault: 'voiced line, no talk beat' }]);
  const whole = beats.map(b => b.do === 'talk' && b.line === 'L03' && b.who === 'you' ? { ...b, words: undefined } : b);
  assert.equal(talkFaults(S.lines, W, whole).filter(f => f.fault === '2 mouths say it').length, 9);
  const swapped = beats.map(b => b.do === 'talk' && b.line === 'L03' ? { ...b, who: b.who === 'you' ? 'p1' : 'you' } : b);
  assert.ok(talkFaults(S.lines, W, swapped).some(f => f.fault === "the narrator's word in p1's mouth"));
  const held = (ws, fps, says) => { const v = visemeTrack(ws, fps, says); return f => { const x = v(f); return x && { ...x, open: Math.max(x.open, 0.3) }; }; };
  assert.ok(talkFaults(S.lines, W, beats, 30, held).some(f => f.fault === 'mouth open in silence'));
});
