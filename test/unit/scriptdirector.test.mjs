// script-director's machine check (styles/stick-man/tools/run/scriptdirector-check.mjs): the 10 reference scripts pass the
// style bar, the bulls script passes everything, and each check has a control that must fail (Kai 02/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFormat, buildFilm, secondsBand } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { check, warnings, styleCheck, refScripts, measure, callback, checkTakes, loadScript, approve, taken } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const F = readFormat('ricksclips').format;
const BULLS = path.join(ROOT, 'test/fixtures/script-director/bulls.json');
const bulls = () => JSON.parse(fs.readFileSync(BULLS, 'utf8'));

const REF = fs.readFileSync(path.join(ROOT, '.claude/skills/script-director/references/ricksclips.md'), 'utf8');
const refs = refScripts(REF);

test('the 10 real reference scripts are the bar: each passes the style check', () => {
  assert.equal(refs.length, 10);
  for (const r of refs) assert.deepEqual(styleCheck(r, F), [], r.name);
});

test('the format\'s limits are what measure makes of the reference (rerun `scriptdirector-check.mjs measure ricksclips` after a swap)', () => {
  const M = measure(REF);
  assert.deepEqual([F.length.words, F.sentence_words_max, F.hook_words_max, F.hook_seconds_max, F.pivot, F.last_words_max, F.callback], [M.words, M.sentence_words_max, M.hook_words_max, M.hook_seconds_max, M.pivot_in_all ? 'You see' : undefined, M.last_words_max, M.callback_in_all]);
  assert.deepEqual(M.seconds, [39, 65]);
  assert.equal(M.hook_seconds_max, 5.07, 'TOP 1 and TOP 4 end their first sentence about 5.07 s in');
});

test('the bulls script passes every check and oneline\'s own validator', () => {
  assert.deepEqual(check(bulls(), F), []);
});

const faults = mut => { const S = bulls(); mut(S); return check(S, F).join('\n'); };
test('controls: each check fails on a clear violation', () => {
  assert.match(faults(S => { S.lines[2].action = 'Fly_Loop'; }), /contract: .*action "Fly_Loop"/);
  assert.match(faults(S => { S.lines.forEach(l => { l.text = 'Short line here.'; }); }), /length: 30 words/);
  assert.match(faults(S => { S.lines[4].text = Array(31).fill('word').join(' ') + '.'; }), /sentence of 31 words over 30/);
  assert.match(faults(S => { S.lines[5].see = ' '; }), /line 6 \(L06\): no visual cue/);
  assert.match(faults(S => { S.lines[0].beat = 'stakes'; }), /hook: line 1 is beat "stakes"/);
  assert.match(faults(S => { S.lines[0].text = Array(22).fill('word').join(' ') + '. Then more.'; }), /hook: first sentence of 22 words over 21/);
  assert.match(faults(S => { S.lines[6].text = S.lines[6].text.replace('You see, a', 'A'); }), /pivot: no "You see"/);
  assert.match(faults(S => { S.lines[9].text = 'You see, ' + Array(20).fill('word').join(' ') + '.'; }), /ending: last sentence of 22 words over 19/);
  assert.match(faults(S => { S.lines[4].sfx = ''; }), /line 5 \(L05\): no sfx/);
  assert.match(faults(S => { S.lines[5].beat = 'story'; }), /line 6 \(L06\): beat "story" after "escalation"/);
  assert.match(faults(S => { S.lines.forEach(l => { if (l.beat === 'escalation') l.beat = 'story'; }); }), /beats: no "escalation" line/);
  assert.match(faults(S => { S.lines[2].beat = 'twist'; }), /beat "twist" is not one of/);
  assert.match(faults(S => { S.facts[0].quote = ''; }), /fact 0: no quote/);
  assert.match(faults(S => { S.lines[6].fact = [0, 7]; }), /fact 7 is not in facts/);
  assert.equal(faults(S => { S.lines[6].fact = [0, 1]; }), '', 'a line may cite two facts');
  assert.match(faults(S => { S.facts[1].url = 'journal of dairy science'; }), /fact 1: no source URL/);
  assert.match(faults(S => { S.facts = []; }), /facts: no verified fact/);
  assert.match(faults(S => { S.lines[0].fact = 9; }), /fact 9 is not in facts/);
});

test('oneline --script: refused until approved, refused again after an edit, --auto skips the approval', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-')), f = path.join(dir, 'script.json');
  try {
    fs.copyFileSync(BULLS, f);
    assert.match(loadScript(f).error, /not approved/);
    assert.ok(loadScript(f, { auto: true }).plan);
    approve(f); assert.ok(loadScript(f).plan);
    fs.appendFileSync(f, ' '); assert.match(loadScript(f).error, /changed after its approval/);
    const S = bulls(); S.facts = []; fs.writeFileSync(f, JSON.stringify(S));
    assert.match(loadScript(f, { auto: true }).error, /no verified fact/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const code = fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8');
  assert.match(code, /if \(A\.script\) \{ const r = loadScript/);
});

test('--recipe none: the bare film oneline builds from a plan is byte-identical to main (hash pinned on origin/main 02/12)', () => {
  const p = bulls(), words = p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 4.7 + i * 0.3, t1: k * 4.7 + i * 0.3 + 0.25 })));
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(buildFilm(p, words, 'bulls'))).digest('hex'), '797ff1b83c75e9f648a32dd3fef97a812160ffd66dbd715383f2c45f81fb447e');
});

test('N-topic mode: a topic that repeats a made film or another topic is named', () => {
  assert.deepEqual(taken(['Why bulls charge', 'The pink prison cell'], ['nm-ep01', 'whatif2']), []);
  assert.equal(taken(['Why Bulls Don\'t Actually Hate Red'], ['why-bulls-dont-actually-hate-red']).length, 1);
  assert.equal(taken(['Storm oil on waves', 'Why sailors poured storm oil'], []).length, 1);
});

test('the callback measure: a last line that names an earlier thing passes, one that names nothing earlier fails; off for ricksclips (2 of the real 10 do not)', () => {
  assert.equal(callback(['He poured oil on the sea.', 'The wave came.', 'The wave just lifts the ship.']), true);
  assert.equal(callback(['He poured oil on the sea.', 'The wave came.', 'Nobody knows why.']), false);
  assert.equal(F.callback, false);
});

test('3 takes: each passes, angles and hooks differ; a failing take or a repeated angle is named', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd-takes-'));
  const put = (k, mut) => { const S = bulls(); mut(S); fs.mkdirSync(path.join(dir, `take-${k}`), { recursive: true }); fs.writeFileSync(path.join(dir, `take-${k}`, 'script.json'), JSON.stringify(S)); };
  try {
    put(1, () => {}); put(2, S => { S.angle = 'the matador'; S.lines[0].text = 'The matador waved a pink cape and the bull went wild.'; });
    put(3, S => { S.angle = 'the farmer'; S.lines[0].text = 'A farmer painted his whole barn red to calm his bull.'; });
    assert.deepEqual(checkTakes(dir), []);
    put(3, S => { S.angle = 'The matador!'; S.lines[0].text = 'A farmer painted his whole barn red to calm his bull.'; });
    assert.match(checkTakes(dir).join('\n'), /takes 2 and 3: the same angle/);
    put(3, S => { S.angle = 'the farmer'; S.facts = []; });
    assert.match(checkTakes(dir).join('\n'), /take 3: .*no verified fact/s);
    fs.rmSync(path.join(dir, 'take-3'), { recursive: true });
    assert.match(checkTakes(dir).join('\n'), /take 3: no script/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- the copy meter and the blind judge's pure half
import { meter, refs as copyRefs, thresholds } from '../../styles/stick-man/tools/run/scriptcopy.mjs';
import { normalise, parsePick, both, pickExamples } from '../../styles/stick-man/tools/run/scriptjudge.mjs';

test('copy meter: thresholds are the real scripts against each other; a lightly paraphrased real script is COPY, the bulls fixture is not', () => {
  const R = copyRefs(), T = thresholds(R);
  assert.ok(T.ngram > 0 && T.ngram < 0.05, `4-gram threshold ${T.ngram}`);
  const para = R[9].text.split(' ').map((w, i) => (i % 8 === 3 ? 'really' : w)).join(' ');   // one word in eight changed
  const others = R.filter((_, i) => i !== 9);
  assert.equal(meter(para, R, T).over[0]?.name, R[9].name);
  assert.equal(meter(R[9].text, others, T).over.length, 0, 'a real script is not a copy of the other nine');
  assert.equal(meter(bulls().lines.map(l => l.text).join(' '), R, T).over.length, 0);
  const onlyYouSee = 'A farmer painted his barn bright red. The bull slept all day. His wife laughed at him. You see, cattle cannot see red. The barn looked grey to it.';
  assert.equal(meter(onlyYouSee, R, T).over.length, 0, 'an original script whose only opener is "You see" is not a copy');
  assert.ok(T.beats_min >= 1);
});

test('judge: punctuation normalised on both sides; both orders must agree', () => {
  assert.equal(normalise('He said, "Run" — now... [music] go'), 'he said run now go');
  assert.equal(normalise('Then, one night a ball dropped. Then another!'), normalise('then one night, a ball dropped - then another'));
  assert.equal(normalise(Array(13).fill('w').join(' ')), Array(12).fill('w').join(' ') + ' / w');
  assert.equal(parsePick('```json\n{"pick":"B","why":"x"}```'), 'B');
  assert.throws(() => parsePick('no idea'));
  const always = p => () => `{"pick":"${p}"}`;
  assert.equal(both(always('A'), [], 'x', 'y').winner, 'split', 'a judge that always says A is position bias, not a pick');
  const smart = t => `{"pick":"${t.indexOf('A: real') >= 0 ? 'A' : 'B'}"}`;
  assert.equal(both(smart, [], 'REAL', 'FAKE').winner, 'x');
});

test('judge examples never hold a side being judged (matched by text, also a lightly edited copy)', () => {
  const R = copyRefs().map(r => r.text), jar = R[0], edited = jar.replace('bronze', 'brass').replace('emperor', 'king');
  for (const sides of [[jar, 'an original script'], ['an original script', edited], [R[3], R[9]]]) {
    const ex = pickExamples(R, sides);
    assert.equal(ex.length, 3);
    for (const t of sides) assert.ok(!ex.some(e => e === t || e === jar && t === edited), 'a side is among the examples');
  }
  assert.ok(!pickExamples(R, [edited, 'x']).includes(jar));
});

test('about one minute is the default: an estimate outside the target seconds warns, never fails; inside it is quiet', () => {
  const S = bulls(), target = S => warnings(S, F).filter(w => w.startsWith('target'));
  assert.deepEqual(target(S), [], '187 words, about 64.9 s at 2.88 words/s: inside 60-66 s');
  S.lines[9].text += ' And the man in red? He never once got a scratch, not even close.';   // +14 words
  assert.match(target(S).join('\n'), /target: 201 words, about 69.8 s at 2.88 words\/s \(an estimate\); the default is 60-66 s on the real take \(173-190 words\)/);
  assert.deepEqual(check(S, F), [], 'a warning is not a fault');
  const T = bulls(); T.lines.splice(1, 2);
  assert.match(target(T).join('\n'), /about 5\d\.\d s/);
  assert.ok(F.target.seconds[0] >= secondsBand(F)[0] && F.target.seconds[1] <= secondsBand(F)[1], 'the target sits inside the band');
});
