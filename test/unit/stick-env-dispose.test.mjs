import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fakeGL } from './fakegl.mjs';

const { envMap } = await import('../../styles/stick-man/kit/sets/kit.js');
const gl = fakeGL(), renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl });
const held = () => ({ ...renderer.info.memory });

test('a set\'s light map holds one texture while it is worn and nothing once it is disposed', () => {
  const base = held();
  const panels = [{ dir: [0, 1, 0], size: 2, color: [1, 1, 1] }, { dir: [1, 0, 0], size: 2, color: [1, 1, 1] }];
  for (let i = 0; i < 3; i++) {
    const tex = envMap(renderer, { panels });
    assert.equal(held().geometries, base.geometries, `build ${i}: the map's small room stays on the GPU`);
    assert.ok(held().textures > base.textures, `build ${i}: the map is on the GPU while worn`);
    tex.dispose();
    assert.deepEqual(held(), base, `build ${i}: disposing the map frees all it held`);
  }
});
