// diffFilm (engine/dirty.js): each edit the studio makes names the nodes it dirtied, and only those.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diffFilm } from '../../styles/stick-man/engine/dirty.js';

const F = JSON.parse(readFileSync(new URL('../../films/bulls-allout/film.json', import.meta.url)));
const edit = fn => { const g = structuredClone(F); fn(g); return diffFilm(F, g); };
const who = Object.keys(F.acts[0].people.cast)[0];

test('no change, no dirty node', () => assert.deepEqual(diffFilm(F, structuredClone(F)), []));
test('light value: one info node', () => assert.deepEqual(edit(g => { g.acts[0].light.light.power = 9; }), [{ act: 0, node: 'light', kind: 'info' }]));
test('light preset note alone dirties nothing', () => assert.deepEqual(edit(g => { g.acts[0].lightEdit = { preset: 'x' }; }), []));
test('costume: that person only', () => assert.deepEqual(edit(g => { g.acts[0].people.cast[who].costume = ['shirt:work']; }), [{ act: 0, node: `cast:${who}`, kind: 'resync' }]));
test('position: acting, not figure', () => assert.deepEqual(edit(g => { g.acts[0].people.cast[who].at = [9, 9, 0]; }), [{ act: 0, node: `acting:${who}`, kind: 'resync' }]));
test('acting keys: acting node', () => assert.deepEqual(edit(g => { (g.acts[0].people.anim ||= {})[who] = [{ f: 1, clip: 'x' }]; }), [{ act: 0, node: `acting:${who}`, kind: 'resync' }]));
test('one effect: that effect only', () => assert.deepEqual(edit(g => { g.acts[0].effects.dust_gate.R = 7; }), [{ act: 0, node: 'fx:dust_gate', kind: 'resync' }]));
test('effect removed: fx node', () => assert.deepEqual(edit(g => { delete g.acts[0].effects.dust_trot; }), [{ act: 0, node: 'fx:dust_trot', kind: 'resync' }]));
test('one thing: that thing only', () => assert.deepEqual(edit(g => { g.acts[0].things.cloth_you.prop = 'bulls/x'; }), [{ act: 0, node: 'thing:cloth_you', kind: 'resync' }]));
test('place: set node', () => assert.deepEqual(edit(g => { g.acts[1].place.set = 'world-x'; }), [{ act: 1, node: 'set', kind: 'resync' }]));
test('camera edit: info node', () => assert.deepEqual(edit(g => { (g.acts[0].camera.edit ||= {}).s = { size: 'ms' }; }), [{ act: 0, node: 'camera', kind: 'info' }]));
test('camera direct: whole act', () => assert.deepEqual(edit(g => { g.acts[0].camera.direct = []; }), [{ act: 0, node: 'act', kind: 'resync' }]));
test('words and the film header: the page reloads', () => {
  assert.deepEqual(edit(g => { g.acts[0].words = { ...g.acts[0].words, lines: [] }; }), [{ act: 0, node: 'film', kind: 'resync' }]);
  assert.deepEqual(edit(g => { g.title = 'x'; }), [{ act: -1, node: 'film', kind: 'resync' }]);
});
