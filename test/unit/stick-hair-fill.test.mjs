// A toon hair's painted map holds the bytes trunk's loop paints: per pixel and channel 255 * (rgb * k + (s > 0 ? 0.06 s : 0)),
// k = 1 + 0.45 s under 0 and 1 + 0.30 s above, capped at 255 and stored in a clamped byte. A hair's every map, dressed in its
// own colour and in others (white, over 1), and painted again in place by hairRecolour, gets exactly those bytes: the map the
// canvas receives is hashed here, as the golden fingerprint hashes it. The hairs: side (a real style; each costs seconds to
// shape) and one whose shade is every pixel value a map can hold (-1 to 1, 0, the ends, half a million at random). girl's two
// buns share one shade, so they wear one map and a slider drag paints it once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const { hairShape, hairDress, hairRecolour } = await import(pathToFileURL(join(ROOT, 'styles/stick-man/kit/cast/hair.js')).href);

const trunk = (px, rgb) => {
  const d = new Uint8ClampedArray(4 * px.length);
  for (let q = 0; q < px.length; q++) { const s = px[q], k = s < 0 ? 1 + 0.45 * s : 1 + 0.30 * s, o = 4 * q;
    for (let n = 0; n < 3; n++) d[o + n] = Math.min(255, 255 * (rgb[n] * k + (s > 0 ? 0.06 * s : 0))); d[o + 3] = 255; }
  return createHash('sha256').update(Buffer.from(d.buffer)).digest('hex').slice(0, 16);
};
// what each map's canvas was last given: [width, height, sha] of its last full putImageData
const painted = g => { const out = []; g.traverse(o => { if (o.userData.hairStyle) out.push(o.material.map.image.__log.filter(([k]) => k === 'putImageData').at(-1)[1].slice(0, 3)); }); return out; };
const want = (sh, rgb) => [sh.scalp, ...sh.buns, ...sh.locks].map(p => [...p.map, trunk(p.shade(), rgb)]);

let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * 2 - 1;
const ANY = Float64Array.from({ length: 1024 * 512 }, (_, i) => [-1, -0.5, 0, -1e-12, 1e-12, 0.5, 1][i] ?? rand());
const part = (w, h, flipY) => ({ geo: new THREE.BufferGeometry(), hull: new THREE.BufferGeometry(), shade: () => ANY.subarray(0, w * h), map: [w, h], flipY });
const SYNTHETIC = { style: 'synthetic', col: [0.42, 0.25, 0.12], scalp: part(1024, 512, true), buns: [], locks: [part(256, 512, false)] };
const HAIRS = () => [hairShape('side'), SYNTHETIC], COLOURS = [null, [1, 1, 1], [1.2, 0.5, 0.01], [0.3721, 0.2104, 0.0917]];

test('every toon hair map is painted, and painted again in place, with trunk\'s bytes', () => {
  for (const sh of HAIRS()) {
    const style = sh.style;
    for (const col of COLOURS) assert.deepEqual(painted(hairDress(sh, col)), want(sh, col || sh.col), `${style} dressed in ${col}`);
    const g = hairDress(sh, null);
    for (const col of [...COLOURS.slice(1), null]) { hairRecolour(g, col); assert.deepEqual(painted(g), want(sh, col || sh.col), `${style} recoloured to ${col}`); }
  }
});

test('girl\'s two buns wear one painted map: a recolour paints each map once, in trunk\'s bytes', () => {
  const sh = hairShape('girl'), g = hairDress(sh, null), maps = new Set(), col = [0.3721, 0.2104, 0.0917];
  g.traverse(o => { if (o.userData.hairStyle) maps.add(o.material.map); });
  assert.equal(maps.size, 2, 'the scalp\'s map and one map both buns wear');
  let puts = 0;
  for (const m of maps) { const x = m.image.getContext('2d'), put = x.putImageData.bind(x); x.putImageData = (...a) => (puts++, put(...a)); }
  hairRecolour(g, col);
  assert.equal(puts, 2, 'each map painted once');
  assert.deepEqual(painted(g), want(sh, col));
});
