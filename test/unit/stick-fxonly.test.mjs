import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffFilm, fxOnlyNames } from '../../styles/stick-man/engine/dirty.js';
import { applyWorld } from '../../styles/stick-man/studio/world.js';

const base = () => ({ acts: [{ frames: [0, 100], place: { set: 's' }, people: { cast: {} }, camera: {}, effects: { cloth: { kind: 'heldcloth', f: 1 } }, beats: [{ who: 'x', do: 'pulse', f: 3 }] }] });
const through = e => { const a = base(), b = structuredClone(a); applyWorld(b, { act: 0, kind: 'fxAdd', ...e }); return fxOnlyNames(a.acts[0], b.acts[0], diffFilm(a, b).filter(d => d.node !== 'camera')); };

test('adding a dust names only the dust', () => assert.deepEqual(through({ fx: 'dust', f: 40 }), ['dust_40']));
test('adding a smoke names the smoke though its fire beat changes the beats', () => assert.deepEqual(through({ fx: 'smoke', f: 50 }), ['smoke_50']));
test('removing and moving a dust are effect-only', () => {
  const a = base(); applyWorld(a, { act: 0, kind: 'fxAdd', fx: 'dust', f: 40 });
  for (const e of [{ kind: 'fxDel', name: 'dust_40' }, { kind: 'fxMove', name: 'dust_40', d: 5 }]) {
    const b = structuredClone(a); applyWorld(b, { act: 0, ...e });
    assert.deepEqual(fxOnlyNames(a.acts[0], b.acts[0], diffFilm(a, b)), ['dust_40']);
  }
});
test('a change to a held cloth or to another beat is not effect-only', () => {
  const a = base(), b = structuredClone(a); b.acts[0].effects.cloth.f = 9;
  assert.equal(fxOnlyNames(a.acts[0], b.acts[0], diffFilm(a, b)), null);
  const c = structuredClone(a); c.acts[0].beats.push({ who: 'x', do: 'pulse', f: 8 });
  assert.equal(fxOnlyNames(a.acts[0], c.acts[0], diffFilm(a, c)), null);
});
test('a person edit beside a dust is not effect-only', () => {
  const a = base(), b = structuredClone(a); applyWorld(b, { act: 0, kind: 'fxAdd', fx: 'dust', f: 40 }); b.acts[0].people.cast.p = { spec: 'x' };
  assert.equal(fxOnlyNames(a.acts[0], b.acts[0], diffFilm(a, b)), null);
});
