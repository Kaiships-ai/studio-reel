import test from 'node:test';
import assert from 'node:assert/strict';
import { belongsTo, placeDressOf, DENSE } from '../../styles/stick-man/kit/templates/dressing.js';
import { dressFaults, coverFaults, placedFaults, COVER } from '../../styles/stick-man/tools/run/oneline-dress.mjs';
import { placeRows } from '../../styles/stick-man/tools/run/oneline-crowd.mjs';
import { resolvePlace, placeRows as setRows, showsPart, partOf } from '../../styles/stick-man/stations/places.mjs';

const ARENA = { name: 'city bullring arena', words: ['city bullring', 'bullring arena'] };
const act = (dense, extra = {}) => ({ name: 'ring-sand', setOpts: { world: 'ring-sand', place: ARENA, dense, ...extra } });
const PLAN = { lines: [{ id: 'L1', world: 'ring-sand', hero: 'tablecloth' }], places: [{ id: 'ring-sand', what: 'the sand floor of a village bullring in Spain' }] };

test('a bullring is dressed by its own pieces: bales, a water bucket and a flag, and none of the street scatter', () => {
  const ok = belongsTo({ words: ARENA.words });
  assert.deepEqual([...ok].sort(), ['piece:bales', 'piece:flag', 'piece:water-bucket']);
  for (const id of ['misc/crate', 'street/traffic-cone', 'street/barrier-fixed', 'misc/briefcase']) assert.ok(!ok.has(id), id);
  assert.ok(placeDressOf([], 'the bull gate of a village bullring'));
  assert.equal(placeDressOf(['living room'], 'a cosy living room'), null);
  assert.deepEqual([...belongsTo({ world: 'home' })].sort(), [...new Set([...DENSE.home.fore, ...DENSE.home.mid, ...DENSE.home.back])].sort());
});

test('dressFaults: a crate, a cone or a crate stand in the bullring fails; its own pieces and the line\'s hero pass', () => {
  const own = { against: placeDressOf(ARENA.words).against.map(a => ({ ...a, x: a.dx })) };
  assert.deepEqual(dressFaults([act(own, { heroes: [['bulls/tablecloth', 0, 0, 0, 0]] })], PLAN), []);
  const F = dressFaults([act({ list: { fore: ['misc/crate'], mid: ['street/traffic-cone'], back: [] } }, { heroes: [['misc/crate', 0, 0, 0, 0]] })], PLAN);
  assert.deepEqual(F, ['ring-sand: misc/crate does not belong to city bullring arena', 'ring-sand: street/traffic-cone does not belong to city bullring arena']);
  assert.deepEqual(dressFaults([{ name: 'lounge', setOpts: { world: 'home', dense: { list: { fore: ['misc/books'], mid: [], back: ['street/dumpster'] } } } }], { lines: [], places: [] }), ['lounge: street/dumpster does not belong to home']);
});

test('coverFaults: dressing in front of a face over the share fails, behind it or beside it passes', () => {
  const row = (box, c, f = 5) => ({ f, camera: { pos: [0, -5, 1.3] }, actors: { you: { inFrame: true, head: [100, 100, 200, 200], pos: [0, 0, 0] } }, track: { 'dress:bales#0': { shown: true, box, c } } });
  assert.deepEqual(coverFaults([row([90, 90, 210, 210], [0, -2, 0.5])]), ['f5: dress:bales#0 covers 100 % of you\'s face']);
  assert.deepEqual(coverFaults([row([90, 90, 210, 210], [0, 3, 0.5])]), []);
  const edge = 100 + 100 * (1 - COVER.share) + 5;
  assert.deepEqual(coverFaults([row([edge, 90, 300, 210], [0, -2, 0.5])]), []);
  assert.equal(coverFaults([row([90, 90, 210, 210], [0, -2, 0.5], 5), row([90, 90, 210, 210], [0, -2, 0.5], 6)]).length, 1);
});

test('the crew picks dressing only from what belongs to its place\'s set: none for a bullring, the living room\'s own for home', () => {
  const ring = placeRows({ what: 'the sand floor of a bullring', set: { kind: 'built', place: ARENA } }, 'modern');
  assert.deepEqual(ring, []);
  const home = placeRows({ what: 'a cosy living room', set: { kind: 'kit', world: 'home' } }, 'modern'), H = belongsTo({ world: 'home' });
  assert.ok(home.length > 0 && home.every(r => H.has(r.id)));
});

test('a part of a place stands in a set that shows that part: the bull gate in the gate facade, the sand and the fence in the arena', () => {
  const rows = setRows(), at = what => resolvePlace({ id: 'x', what, era: 'today, a village in Spain' }, rows).slug;
  assert.equal(at('the bull gate of a village bullring in Spain'), 'village-bullring');
  assert.equal(at('the sand floor of a village bullring in Spain'), 'city-bullring');
  assert.equal(at('the fence of a village bullring in Spain'), 'city-bullring');
  assert.equal(at('the arena of a big city bullring in Spain'), 'city-bullring');
  assert.deepEqual(partOf('the sand floor of a village bullring'), ['sand', 'floor']);
  assert.equal(partOf('a cosy living room'), null);
  const village = rows.find(r => r.slug === 'village-bullring');
  assert.ok(!showsPart(village, ['sand', 'floor']) && showsPart(village, ['bull', 'gate']));
});

test('control: with no set of the same kind that shows the part, the named set stays (never a set of another kind)', () => {
  const rows = setRows().filter(r => r.slug !== 'city-bullring');
  assert.equal(resolvePlace({ id: 'x', what: 'the sand floor of a village bullring', era: 'today' }, rows).slug, 'village-bullring');
});

test('control: a part place keeps its other qualifiers: the steps of a river bank never stand in a bank hall that has steps', () => {
  const hall = { id: 'h', kind: 'built', slug: 'bank-hall', phrases: ['bank', 'bank hall'], era: 'modern', time: 'day', place: { about: 'the hall of a city bank: marble steps, counters' } };
  const gate = { id: 'g', kind: 'built', slug: 'bank-gate', phrases: ['river bank'], era: 'modern', time: 'day', place: { about: 'the gate of a river bank: a wooden gate' } };
  assert.equal(resolvePlace({ id: 'x', what: 'the steps of a river bank', era: 'today' }, [gate, hall]).slug, 'bank-gate');
});

test('the foreground layer\'s own objects belong to their kit world; a street lamp in a bullring does not', () => {
  const fg = (world, place) => ({ name: 'a1', setOpts: { world, ...(place ? { place } : {}), heroes: [['street/street-lamp', 1, 2, 0, 0, { during: [0, 9] }]] } });
  assert.deepEqual(dressFaults([fg('city')], { lines: [], places: [] }), []);
  assert.deepEqual(dressFaults([fg('a1', ARENA)], { lines: [], places: [] }), ['a1: street/street-lamp does not belong to city bullring arena']);
});

test('placedFaults: a bullring piece the boundary ray never placed fails; a placed one passes', () => {
  const data = [act({ against: [{ n: 'piece:bales' }, { n: 'piece:flag' }] })];
  const rows = [{ act: 'ring-sand', track: { 'dress:bales#0': { shown: false } } }];
  assert.deepEqual(placedFaults(rows, data), ['ring-sand: dress:flag#1 found no place against the set\'s boundary']);
});

test('a place with no set yet is given no dressing rows', () => {
  assert.deepEqual(placeRows({ what: 'a cosy living room' }, 'modern'), []);
});
