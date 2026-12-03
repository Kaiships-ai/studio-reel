// The heroprop layer (ricksclips): a line shows the object its words name, never a catalog stand-in.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';
import { thingFaults, nameThings, needsPlan, itemsOf, placeHeroes, swapFaults, table, refQueries } from '../../styles/stick-man/tools/run/oneline-heroprop.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LAYERS = readRecipe('ricksclips').recipe.layers;
const KIT = { 'ring-gate': 'city', 'ring-fence': 'nature', 'ring-sand': 'hall', 'plaza-de-toros': 'office', 'ring-stands': 'rooftop' };
// Kai's approved bulls script with its places, each place on a kit world (the place step's sets are not in the fast tier)
const bulls = () => { const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of P.places) p.set = { kind: 'kit', world: KIT[p.id] }; return P; };
const words = p => p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2, est: false })));
// what the words name, line by line (the matador's two cloths named apart: the stations' key drops colours)
const THINGS = { L01: ['pink and yellow tablecloth', 'tablecloth'], L02: ['gate', 'gate'], L03: ['red cape', 'cape'], L04: ['pink and yellow tablecloth', 'tablecloth'],
  L05: ['pink and yellow tablecloth', 'tablecloth'], L06: ['pink and yellow tablecloth', 'cloth'], L07: ['pink and yellow tablecloth', 'tablecloth'], L08: ['red cape', 'cape'],
  L09: ['red cape', 'cape'], L10: ['pink and gold capote', 'cape'], L11: ['red cape', 'cloth'], L12: ['pink and yellow tablecloth', 'tablecloth'] };
const lines = () => Object.fromEntries(Object.entries(THINGS).map(([id, [thing, word]]) => [id, { thing, word }]));
// the stations' answer in the test: stand-ins from the catalog, so the build can place them (no made prop in the fast tier)
const ITEMS = { tablecloth: { kit: 'outdoor/laundry-line', via: 'made' }, cape: { kit: 'freeze/bicycle', via: 'made' }, capote: { kit: 'freeze/bistro-chair', via: 'made' }, gate: { kit: 'hall/door', via: 'have' } };

test('a thing is a word of its line (text or see): the bulls things pass; a word the line never says fails', () => {
  const P = bulls();
  assert.deepEqual(thingFaults(P, lines()), []);
  assert.deepEqual(thingFaults(P, { ...lines(), L02: { thing: 'banner', word: 'banner' } }), ['L02: word "banner" is not in the line\'s text or see']);
  assert.deepEqual(thingFaults(P, { ...lines(), L03: { thing: null, word: null } }), [], 'a line that names no object');
  assert.match(thingFaults(P, { L01: lines().L01 }).join(), /L02: no thing/);
  assert.deepEqual(thingFaults(P, { ...lines(), L10: { thing: 'pink and gold cape', word: 'cape' } }), ['"red cape" and "pink and gold cape" are one need to the stations (both "cape"): name the kinds apart']);
});

test('control: today\'s build (the catalog hero) shows a banner for the tablecloth, and the check fails it', () => {
  const P = bulls(), B = buildFilm(structuredClone(P), words(P), 'b', 30, LAYERS.filter(l => l !== 'heroprop'));
  const F = swapFaults(P, B.promises, { lines: lines(), items: ITEMS });
  assert.ok(F.some(f => /^L01: the words name "pink and yellow tablecloth" \("tablecloth"\); the picture shows hall\/banner, not outdoor\/laundry-line$/.test(f)), F.join('\n'));
  assert.ok(F.some(f => /^L07: .*shows hall\/carpet/.test(f)), 'the rug for the dropped tablecloth');
  assert.equal(swapFaults(P, B.promises, { lines: lines(), items: {} }).length, B.promises.filter(p => p.kind === 'prop').length);
});

test('with the stations\' items placed, every line promises its own thing close and nothing else; a world holds one of each thing', () => {
  const P = bulls(), H = { lines: lines(), items: ITEMS };
  assert.deepEqual(placeHeroes(P, H), {});
  const B = buildFilm(P, words(P), 'b', 30, LAYERS);
  assert.deepEqual(swapFaults(P, B.promises, H), []);
  const T = table(P, H, B.promises);
  for (const r of T) assert.deepEqual(r.shown, [ITEMS[r.thing.split(' ').at(-1)].kit], `${r.line} shows its ${r.thing}`);
  const at = id => B.promises.find(p => p.line === id && p.kind === 'prop').at;
  assert.deepEqual(at('L07'), at('L06'), 'L06 and L07 (ring-sand) show the one tablecloth there');
  assert.ok(at('L08')[0] > 0 && at('L06')[0] < 0, 'the second thing of a world stands to the lead\'s right');
});

test('a thing the stations did not give holds its line: no hero, no insert, the reason kept (never the nearest prop)', () => {
  const P = bulls(), H = { lines: lines(), items: { tablecloth: ITEMS.tablecloth } };
  const held = placeHeroes(P, H);
  assert.deepEqual(Object.keys(held), ['L02', 'L03', 'L08', 'L09', 'L10', 'L11']);
  assert.equal(held.L02, 'the stations gave no gate');
  const B = buildFilm(P, words(P), 'b', 30, LAYERS);
  for (const id of Object.keys(held)) assert.ok(!B.promises.some(p => p.line === id && p.kind === 'prop'), `${id} promises no prop`);
  assert.deepEqual(swapFaults(P, B.promises, H), []);
  assert.match(placeHeroes(bulls(), { lines: lines(), items: { ...ITEMS, gate: { kit: 'nope/gate' } } }).L02, /nope\/gate is not in the kit catalog/);
});

test('the stations get each line\'s thing as a prop need; what they gave maps back by the thing\'s key', () => {
  const N = needsPlan(bulls(), lines());
  assert.deepEqual(N.lines[0].must_show.at(-1), { kind: 'prop', name: 'pink and yellow tablecloth' });
  const order = { shots: [{ id: 'SH020', needs: [{ cat: 'prop', name: 'bullring gate', status: 'have', via: ['hall/door'] }, { cat: 'prop', name: 'red cape', status: 'missing' }] },
    { id: 'SH030', needs: [{ cat: 'prop', name: 'fence', status: 'have', via: ['accepted/f/M01/fence.built.json/v1'] }] }] };
  const rows = [{ station: 'pantry', state: 'PASS', kit: 'bulls/red-cape', names: ['red cape', 'pink and gold cape'], note: 'accepted/x' }, { station: 'pantry', state: 'FAIL', kit: 'bulls/tablecloth', names: ['tablecloth'] }];
  const I = itemsOf(rows, order, id => id.includes('fence') ? 'bulls/fence' : null);
  assert.deepEqual(I, { 'bullring gate': { kit: 'hall/door', via: 'have', id: 'hall/door' }, fence: { kit: 'bulls/fence', via: 'have', id: 'accepted/f/M01/fence.built.json/v1' }, cape: { kit: 'bulls/red-cape', via: 'made', id: 'accepted/x' } });
});

test('the things: a plan\'s own are used with no call; else one call, one repair, never a third', () => {
  const P = bulls(), calls = [];
  for (const l of P.lines) l.thing = lines()[l.id];
  assert.deepEqual(nameThings(P, () => { throw new Error('no call'); }), { things: lines(), calls: 0 });
  const Q = bulls(), good = JSON.stringify(lines()), bad = JSON.stringify({ ...lines(), L01: { thing: 'banner', word: 'banner' } });
  assert.deepEqual(nameThings(Q, t => (calls.push(t), calls.length === 1 ? bad : good)), { things: lines(), calls: 2 });
  assert.match(calls[1], /L01: word "banner" is not in the line's text or see/);
  assert.throws(() => nameThings(bulls(), () => bad), /still have faults after one repair/);
});

test('a thing\'s reference searches: its ref words, its own words, one colour at a time with its kind, its kind alone', () => {
  assert.deepEqual(refQueries('pink and yellow tablecloth', 'grandma tablecloth'), ['grandma tablecloth', 'pink and yellow tablecloth', 'pink tablecloth', 'yellow tablecloth', 'tablecloth']);
  assert.deepEqual(refQueries('gate'), ['gate']);
});
