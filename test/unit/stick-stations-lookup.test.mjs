// Station 4 lookup (stations/lookup.mjs): on the gold set of 10 real topics it never says HAVE wrongly (false HAVE 0),
// and it still finds the codes it found when it was chosen (a lookup that says 'new' to everything is not safe, it is
// useless). Controls must fail: the planner's picks from a JSON enum of codes, a lookup that answers to catalog nicknames,
// one that matches on shared words, one blind to era.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/station4/gold.json'), 'utf8'));
const { lookup, needName, fitsEra } = await import('../../styles/stick-man/stations/lookup.mjs');
const { core } = await import('../../styles/stick-man/stations/lib.mjs');
const LABEL = new Map(G.labels.map(l => [l.k, l]));
// measured when the lookup was chosen (RESULT: 10 topics, 699 needs): it finds 303 of the 327 needs whose gold is a code
const FOUND_FLOOR = 303;

// every need (weighted by how often its topic needs it) against its gold label -> { falseHave: [..], miss, found, gold }
function score(pick) {
  const R = { falseHave: [], miss: 0, found: 0, gold: 0, hardOk: 0 };
  for (const n of G.needs) {
    const g = LABEL.get(n.k); assert.ok(g, `no gold label for ${n.k}`);
    const c = pick(n);
    if (g.label === 'hard') { if (c !== 'new' && !g.candidates.includes(c)) R.falseHave.push(`${n.topic} ${n.k} -> ${c} (hard: ${g.candidates})`); else if (c !== 'new') R.hardOk += n.n; continue; }
    if (g.label === 'code') { R.gold += n.n; if (g.codes.includes(c)) R.found += n.n; else if (c === 'new') R.miss += n.n; else R.falseHave.push(`${n.topic} ${n.k} -> ${c} (gold ${g.codes})`); }
    else if (c !== 'new') R.falseHave.push(`${n.topic} ${n.k} -> ${c} (gold new)`);
  }
  return R;
}
const real = pantry => n => lookup(n, pantry, n.era).code;

test('station 4 lookup: false HAVE is 0 on the gold set of 10 topics, and it still finds what it found', () => {
  assert.equal(G.labels.length, new Set(G.needs.map(n => n.k)).size, 'one gold label per need');
  assert.equal(new Set(G.needs.map(n => n.topic)).size, 10, 'ten topics');
  const R = score(real(G.pantry));
  assert.deepEqual(R.falseHave, [], 'a code the gold set does not give is a wrong object on screen');
  assert.ok(R.found >= FOUND_FLOOR, `found ${R.found} of ${R.gold}, under the floor ${FOUND_FLOOR}`);
  const blank = { id: 'x/big-red', cat: 'prop', name: 'big red', words: ['big', 'red'], forms: [[]], era: 'any' };
  assert.equal(lookup({ cat: 'prop', name: 'big red' }, [blank], 'modern').code, 'new', 'a need with no core name is never a code');
});

test('station 4 lookup: control, the planner picking from the code list says HAVE wrongly (must fail)', () => {
  const R = score(n => G.controls.planner[`${n.topic}@${n.k}`] ?? 'new');
  assert.ok(R.falseHave.length > 0, 'the recorded planner picks have false HAVEs (brazier light -> light/sun, teller screen -> computer screen)');
  assert.throws(() => assert.deepEqual(R.falseHave, []), { name: 'AssertionError' });
});

test('station 4 lookup: control, an object that answers to its catalog nickname says HAVE wrongly (must fail)', () => {
  const nick = G.pantry.map(p => p.forms?.[1] ? { ...p, forms: [p.forms[1], p.forms[0]] } : p);
  const R = score(real(nick));
  assert.ok(R.falseHave.some(f => /\|tank\|modern -> misc\/scuba-tanks/.test(f)), R.falseHave.join('\n'));
});

test('station 4 lookup: control, matching on shared words or ignoring era says HAVE wrongly (must fail)', () => {
  const cover = n => { const { nc, cats } = needName(n); const p = G.pantry.find(p => cats.includes(p.cat) && fitsEra(p, n.era) && nc.length && nc.every(w => p.words.includes(w)));
    return n.cat === 'light' && n.generic ? 'light/sun' : p ? p.id : 'new'; };
  assert.ok(score(cover).falseHave.length > 0, 'shared words: a need inside a longer name');
  const anyEra = G.pantry.map(p => ({ ...p, era: 'any' }));
  assert.ok(score(real(anyEra)).falseHave.length > 0, 'no era: a modern bench in a period film');
});

test('station 4 lookup: control, a lookup that says new to everything has no false HAVE but finds nothing (must fail)', () => {
  const R = score(() => 'new');
  assert.deepEqual(R.falseHave, []);
  assert.throws(() => assert.ok(R.found >= FOUND_FLOOR), { name: 'AssertionError' });
});

test('station 4 lookup: the gold pantry is still in the live pantry (it only grows) and every gold code is in it', async () => {
  const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
  const live = new Map((await loadPantry()).map(p => [p.id, p]));
  const gone = G.pantry.filter(p => !live.has(p.id) || live.get(p.id).cat !== p.cat || live.get(p.id).era !== p.era || core(live.get(p.id).name).join() !== core(p.name).join());
  assert.deepEqual(gone.map(p => p.id), [], 'a gold pantry row left or changed: relabel the gold set');
  const ids = new Set(G.pantry.map(p => p.id));
  for (const l of G.labels) for (const c of [...l.codes, ...(l.candidates || [])]) assert.ok(ids.has(c), `${l.k}: ${c}`);
});

// review 1 of #262 (independent probes on the live pantry): each was a false HAVE the gold set did not hold
test('station 4 lookup: review 1 probes stay new (a high chair, a rock, a cap, a practical moon, no era)', async () => {
  const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
  const P = await loadPantry(), code = (cat, name, era, x = {}) => lookup({ cat, name, ...x }, P, era).code;
  for (const [cat, name, era] of [['prop', 'rock', 'period'], ['prop', 'hill', 'period'], ['prop', 'platform', 'modern'], ['prop', 'track', 'modern'],
    ['prop', 'city', 'modern'], ['prop', 'road', 'modern'], ['wardrobe', 'cap', 'modern'], ['wardrobe', 'hat', 'modern'], ['wardrobe', 'red cap', 'modern']])
    assert.equal(code(cat, name, era), 'new', `${cat} ${name}`);
  assert.notEqual(code('prop', 'high chair', 'modern'), 'kitchen-home/chair', 'a high chair is not a chair');
  for (const w of ['moon', 'rim', 'key', 'daylight', 'fill']) assert.equal(code('light', `${w} light`, 'modern', { practical: w }), 'new', `a practical ${w} light is not the engine key`);
  assert.equal(code('light', 'key light', 'period', { generic: true }), 'light/sun', 'a generic key light is');
  assert.equal(code('prop', 'street', 'modern'), 'set/street', 'a place named as a thing is its set, by its own name');
  // cat and era discipline on hand-made rows
  const row = (id, cat, name, era = 'any') => ({ id, cat, name, words: [name], forms: [[name]], era });
  assert.equal(lookup({ cat: 'prop', name: 'phone' }, [row('h/phone', 'handprop', 'phone')], 'modern').code, 'new', 'a prop need is not a hand prop');
  assert.equal(lookup({ cat: 'fx', name: 'smoke' }, [row('p/smoke', 'prop', 'smoke')], 'modern').code, 'new', 'an effect is not a prop');
  assert.equal(lookup({ cat: 'light', name: 'key light', generic: true }, [row('p/light', 'prop', 'light')], 'modern').code, 'new', 'the key light is never a prop');
  assert.equal(lookup({ cat: 'prop', name: 'bench' }, [row('m/bench', 'prop', 'bench', 'modern')], null).code, 'new', 'no era: only what fits any era');
});
