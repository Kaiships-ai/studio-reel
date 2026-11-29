// A Look's coat or vest colour reaches the garment (PR #228 review 3): the catalog's outfit part writes its colour param as
// the string's second arg ('coat::navy' with no style, 'coat:lab:navy' with one), and the wardrobe paints that colour; a
// first arg that is a colour still paints it, and a style alone keeps its uniform colour, as on trunk.
import test from 'node:test';
import assert from 'node:assert/strict';

const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

const { WEAR_PARTS } = await import('../../styles/stick-man/kit/cast/parts/wear.js'), { GARMENTS } = await import('../../styles/stick-man/kit/cast/garments.js');
const { colourOf, UNIFORM } = await import('../../styles/stick-man/kit/cast/palette.js');
// the colour the wardrobe paints a layer string in (kit/cast/wardrobe.js: its key, then two args)
const painted = item => { const [k, a, b] = item.split(':'); return GARMENTS[k].colour(a, b); };

for (const [layer, style, uniform] of [['coat', 'lab', UNIFORM.coat], ['vest', 'hivis', UNIFORM.hivis]]) {
  const P = WEAR_PARTS.find(p => p.name === layer);
  test(`a ${layer}'s colour param is the colour it is painted`, () => {
    assert.equal(P.item({ style: null, colour: 'navy' }), `${layer}::navy`);
    for (const p of [{ style: null, colour: 'navy' }, { style, colour: 'navy' }, { style: 'coral', colour: 'navy' }]) assert.deepEqual(painted(P.item(p)), colourOf('navy'), JSON.stringify(p));
    assert.deepEqual(painted(P.item({ style: 'coral', colour: null })), colourOf('coral'), 'a colour as its first arg');
    assert.deepEqual(painted(P.item({ style, colour: null })), uniform, 'a style alone');
    assert.deepEqual(painted(layer), uniform, 'bare');
  });
}
