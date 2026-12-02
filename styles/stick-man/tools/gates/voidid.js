// the void pass's id materials (tools/gates/voidpass.html): each mesh drawn as its class (alpha's whole part, + 0.5 on a back
// face) and its world point or object id. The sky (class 1, a back-faced dome drawn first) writes no depth: a dome is a
// backdrop, so a hill or a town past its radius still draws over it (02/12: the stage's 70 m dome hid every building past
// 70 m, read as void; test/unit/stick-voidsky.test.mjs renders it)
import * as THREE from 'three';
export const V = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vW;
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 p = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  vec4 wp = modelMatrix * p; vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp;
}`;
export const F = `uniform float cls, oid, oid2; varying vec3 vW; void main(){ gl_FragColor = vec4(oid < 0.0 ? vW : vec3(oid, oid2, 0.0), cls + (gl_FrontFacing ? 0.0 : 0.5)); }`;
export const SKY = 1;
const mats = new Map();
// opts.skyDepth: the sky writes depth as before 02/12 (only the test's control uses it)
export const idMat = (cls, side, oid = -1, oid2 = 0, { skyDepth = false } = {}) => { const k = cls + ':' + side + ':' + oid + ':' + oid2 + ':' + skyDepth;
  if (!mats.has(k)) mats.set(k, new THREE.ShaderMaterial({ uniforms: { cls: { value: cls }, oid: { value: oid }, oid2: { value: oid2 } }, vertexShader: V, fragmentShader: F, side, depthWrite: skyDepth || cls !== SKY }));
  return mats.get(k); };
