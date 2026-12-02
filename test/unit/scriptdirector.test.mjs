// script-director's machine check (styles/stick-man/tools/run/scriptdirector-check.mjs): the 10 reference scripts pass the
// style bar, the bulls script passes everything, and each check has a control that must fail (Kai 02/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFormat, buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { check, styleCheck, refScripts, measure, loadScript, approve, taken } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';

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
  assert.deepEqual([F.length.words, F.length.seconds, F.sentence_words_max, F.hook_words_max, F.pivot], [M.words, M.seconds, M.sentence_words_max, M.hook_words_max, M.pivot_in_all ? 'You see' : undefined]);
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

test('flag off: the film oneline builds from a plan is byte-identical to main (hash pinned on origin/main 02/12)', () => {
  const p = bulls(), words = p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 4.7 + i * 0.3, t1: k * 4.7 + i * 0.3 + 0.25 })));
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(buildFilm(p, words, 'bulls'))).digest('hex'), 'e15021e46573a69d748f9621bc6e008436a9130716d1f0845c319a6f88bbe26f');
});

test('N-topic mode: a topic that repeats a made film or another topic is named', () => {
  assert.deepEqual(taken(['Why bulls charge', 'The pink prison cell'], ['nm-ep01', 'whatif2']), []);
  assert.equal(taken(['Why Bulls Don\'t Actually Hate Red'], ['why-bulls-dont-actually-hate-red']).length, 1);
  assert.equal(taken(['Storm oil on waves', 'Why sailors poured storm oil'], []).length, 1);
});
