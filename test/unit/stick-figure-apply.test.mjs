// fig.apply is a transaction: real faults (a patch that throws when read, a Look person() refuses, a part whose shape,
// dress or tuck throws, a costume that throws) leave the figure as it was (test/unit/figure-tx.mjs says what that means).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIGURE, HOOKS, cache, figure, watch } from './figure-tx.mjs';

test.after(() => cache.clear());

test('parse: a patch that throws when read, an unknown part and an opaque Look are refused', t => {
  const f = figure(t);
  f.refuses({ patch: { get parts() { throw new TypeError('boom: parse'); } }, error: /boom: parse/ });
  f.refuses({ patch: { parts: { hair: { part: 'nope' } } }, field: 'parts.hair.part' });
  f.refuses({ patch: { opaque: true }, field: 'opaque' });
  f.refuses({ patch: { opaque: true, parts: { hair: { part: 'legacy:closure' } } }, field: 'opaque' });
  f.swaps();
});

test('check: waivers that are not a list of { pair, why, by } and a job no costume has are refused, by field', t => {
  const f = figure(t);
  f.refuses({ patch: { body: { waivers: 'x' } }, field: 'body.waivers' });
  f.refuses({ patch: { body: { waivers: [{ pair: 'face|child|heavy' }] } }, field: 'body.waivers' });
  f.refuses({ patch: { body: { costume: ['job:unknown'] } }, field: 'body.costume', error: /no such job/ });
  f.swaps();
});

test('shape, dress and tuck: a part that throws in each, on a hair swap and on a figure rebuild', t => {
  const f = figure(t);
  for (const at of ['shape', 'dress', 'tuck']) {
    f.refuses({ patch: { parts: { eyes: { params: { at } } } } });
    f.refuses({ patch: { ...FIGURE, parts: { eyes: { params: { at } } } } });
  }
  f.swaps();
});

test('costume: a costume that throws after it put things on the new figure', t => {
  const f = figure(t);
  const prev = HOOKS.costume; t.after(() => { HOOKS.costume = prev; });
  HOOKS.costume = (S, list, o) => { prev(S, list.filter(x => x !== 'boom'), o); if (list.includes('boom')) throw new Error('boom: costume'); };
  f.refuses({ patch: { body: { costume: ['cap:police', 'boom'] } }, error: /boom: costume/ });
  f.swaps();
});

test('control: the leak check sees a mesh built and never disposed', () => {
  const w = watch(() => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())));
  assert.equal(w.leaks(new Set()).length, 2);
});
