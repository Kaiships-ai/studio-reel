// A film's cast names (PR #228 review 3): loading the film layer (kit/film.js) registers none of the rail cast's specs,
// poses, hand props or fx, so a film that never loads kit/cast/rail.js may name its own person BOSS, as on trunk, while the
// engine's and the extras' names stay the kit's own; castSpec is the one lookup a tool reads a cast entry's spec through
// (the film's and the engine's first, then the kit's); the extras module still hands out dye; a costume with no catalog
// throws without naming a file the stick-man pack does not ship; and the catalog loads only for a cast that needs it.
import test from 'node:test';
import assert from 'node:assert/strict';

const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

const play = await import('../../styles/stick-man/engine/play.js'), { POSES } = await import('../../styles/stick-man/engine/poses.js');
const { MAKE } = await import('../../styles/stick-man/engine/verbs_fx.js'), { BUILD } = await import('../../styles/stick-man/kit/cast/handprops.js');
const before = { specs: Object.keys(play.SPECS), poses: Object.keys(POSES), make: Object.keys(MAKE), build: Object.keys(BUILD) };
const { castSpec, CAST_SPECS } = await import('../../styles/stick-man/kit/cast/castspecs.js');
const afterSpecs = { specs: Object.keys(play.SPECS), poses: Object.keys(POSES), make: Object.keys(MAKE), build: Object.keys(BUILD) };
const F = await import('../../styles/stick-man/kit/film.js');

test('the kit cast specs register nothing into the engine; the film layer registers none of the rail cast', () => {
  assert.deepEqual(afterSpecs, before);
  const rail = { specs: ['ENGINEER', 'BOSS', 'MAGNATE', 'CONDUCTOR', 'CREW1'], poses: ['saw', 'sip', 'rage', 'gloat'], make: ['ao_drop', 'ao_caliper', 'ao_lower'], build: ['saw', 'cane', 'teacup', 'newspaper'] };
  assert.deepEqual(rail.specs.filter(n => n in play.SPECS), [], 'no rail spec');
  assert.deepEqual(rail.poses.filter(n => n in POSES), [], 'no rail pose');
  assert.deepEqual(rail.make.filter(n => n in MAKE), [], 'no rail fx');
  assert.deepEqual(rail.build.filter(n => n in BUILD), [], 'no rail hand prop');
});

test("a film that never loads rail.js names its own BOSS; the engine's and the extras' names stay the kit's own", () => {
  assert.doesNotThrow(() => F.person({ name: 'BOSS', bald: true }));
  assert.equal(play.SPECS.BOSS.name, 'BOSS');
  for (const name of ['GUARD', 'MABEL']) assert.throws(() => F.person({ name, bald: true }), /the name is taken \(the kit's own\)/, name);
});

test("castSpec: a film's or the engine's spec first, then the kit's (the extras, the rail cast)", () => {
  assert.equal(castSpec(play.SPECS, 'GUARD'), play.SPECS.GUARD);
  assert.equal(castSpec(play.SPECS, 'BOSS'), play.SPECS.BOSS, "the film's BOSS over the rail's");
  assert.equal(castSpec(play.SPECS, 'MABEL'), CAST_SPECS.MABEL);
  assert.equal(castSpec(play.SPECS, 'MAGNATE').name, 'Magnate');
  assert.equal(castSpec(play.SPECS, 'NOBODY'), undefined);
});

test('the extras module still hands out dye', async () => {
  const { dye } = await import('../../styles/stick-man/kit/cast/extras.js'), own = await import('../../styles/stick-man/engine/dye.js');
  assert.equal(dye, own.dye);
});

test('a costume with no catalog throws without naming a kit file the stick-man pack leaves out', () => {
  const kit = play.HOOKS.catalog; play.HOOKS.catalog = null;
  try { assert.throws(() => play.HOOKS.costume({}, ['belt'], { name: 'x' }), e => /a costume needs the kit's catalog/.test(e.message) && !/catalog\.js/.test(e.message)); } finally { play.HOOKS.catalog = kit; }
});

test('the catalog loads only for a cast that wears a costume or names a spec the engine does not hold', () => {
  const { needsCatalog } = play;
  assert.equal(needsCatalog([{ cast: { a: { spec: 'GUARD' }, b: { spec: 'BOSS' } } }, {}]), false);
  assert.equal(needsCatalog([{ cast: { a: { spec: 'GUARD' } } }, { cast: { b: { spec: 'GUARD', costume: ['belt'] } } }]), true);
  assert.equal(needsCatalog([{ cast: { a: { spec: 'MABEL' } } }]), true, 'an extra');
  play.SPECS.HOODED = { ...play.SPECS.GUARD, costume: ['hoodie:grey'] };
  try { assert.equal(needsCatalog([{ cast: { a: { spec: 'HOODED' } } }]), true, "a spec's own costume"); } finally { delete play.SPECS.HOODED; }
});
