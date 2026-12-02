// Outdoor sky pieces (p1q all-out lane A1, 02/12): rick's painted sun, moon, clouds and birds, as objects in the set.
//   sun()     a self-lit disc, a warm halo with a faint ring, and a fan of long soft rays turning slowly round it; it faces the
//             lens every frame (it is far: a card that turns reads as a disc from any side)
//   moon()    a pale disc with painted craters and a cool halo
//   cloud()   a painted cloud: a row of puffs, lit on top, a tinted underside, a soft ink edge; faces the lens
//   birds()   a small flock of two-stroke birds that flap and drift; update(f) poses them for frame f (seeded, no Math.random)
// Each returns { group, update(f) } (update may do nothing). Blender metres; `at` is the centre.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, css, glowMap, glowMat, bare, mix, INK } from './outdoor-paint.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const facing = m => { m.onBeforeRender = (r, s, cam) => { m.quaternion.copy(cam.quaternion); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld); }; return m; };
const plane = (w, h, mat) => facing(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));

// a fan of n soft rays from the centre, alternating with gaps, fading out from the middle
function rayMap(n = 22, seed = 4) {
  return texOf(canvas(1024, 1024, (g, w, h) => { const r = rng(seed), cx = w / 2, cy = h / 2;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.1, da = (Math.PI / n) * (0.45 + 0.5 * r()), L = w * (0.38 + 0.12 * r());
      const gr = g.createRadialGradient(cx, cy, w * 0.06, cx, cy, L); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, L, a - da / 2, a + da / 2); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, w * 0.19, 0, 7); g.stroke();   // the faint ring round the disc
  }), { repeat: false });
}
export function sun({ at = [0, 300, 40], r = 12, color = [1, 0.95, 0.72], halo = [1, 0.62, 0.34], rays = [1, 0.8, 0.55], rayK = 0.55, haloK = 0.9, spin = 0.0008, n = 22, seed = 4 } = {}) {
  const g = new THREE.Group(); g.name = 'a1-sun'; g.position.copy(B(...at));
  const disc = plane(2 * r, 2 * r, glowMat(color, 1.5, { map: glowMap(256, 0.25) })); disc.renderOrder = -5; g.add(disc);
  const core = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 64), glowMat(color, 1.6)); facing(core); core.renderOrder = -4; g.add(core);
  const h = plane(r * 7, r * 7, glowMat(halo, haloK, { map: glowMap(256, 1.6), additive: true })); h.renderOrder = -6; g.add(h);
  const ry = plane(r * 16, r * 16, glowMat(rays, rayK, { map: rayMap(n, seed), additive: true })); ry.renderOrder = -7; g.add(ry);
  bare(g); g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, update: f => { ry.material.rotation = f * spin; ry.material.map.center.set(0.5, 0.5); ry.material.map.rotation = f * spin; } };
}
// the moon: a pale disc, grey-blue craters, a cool halo
function moonMap(seed = 6) {
  return texOf(canvas(256, 256, (g, w, h) => { const r = rng(seed); g.clearRect(0, 0, w, h); const gr = g.createRadialGradient(w * 0.42, h * 0.4, 4, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fbfbf4'); gr.addColorStop(0.8, '#e6ecf2'); gr.addColorStop(1, '#c9d4e4'); g.fillStyle = gr; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) { const a = r() * 7, d = r() * w * 0.32, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, s = 8 + 22 * r(); g.fillStyle = 'rgba(150,165,190,0.45)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,135,165,0.4)'; g.lineWidth = 2; g.stroke(); }
  }), { repeat: false });
}
export function moon({ at = [0, 200, 60], r = 5, halo = [0.62, 0.72, 1], haloK = 0.7 } = {}) {
  const g = new THREE.Group(); g.name = 'a1-moon'; g.position.copy(B(...at));
  const d = plane(2 * r, 2 * r, glowMat([1, 1, 1], 1.15, { map: moonMap() })); d.renderOrder = -4; g.add(d);
  const h = plane(r * 6, r * 6, glowMat(halo, haloK, { map: glowMap(256, 2.0), additive: true })); h.renderOrder = -6; g.add(h);
  bare(g); g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  return { group: g, update: () => {} };
}
// a painted cloud: puffs along a flat bottom, top lit, underside tinted (sunset pink, night blue), soft ink edge
function cloudMap({ top = [1, 0.95, 0.92], under = [0.78, 0.52, 0.7], seed = 8, puffs = 7, flat = 1 } = {}) {
  return texOf(canvas(512, 192, (g, w, h) => { const r = rng(seed), P = [];
    for (let i = 0; i < puffs; i++) { const t = (i + 0.5) / puffs, x = w * (0.12 + 0.76 * t), s = h * flat * (0.18 + 0.22 * Math.sin(Math.PI * t) + 0.08 * r()); P.push([x, h * 0.66 - s * 0.55, s]); }
    const shape = (grow = 0) => { g.beginPath(); for (const [x, y, s] of P) { g.moveTo(x + s + grow, y); g.arc(x, y, s + grow, 0, 7); } g.rect(w * 0.1 - grow, h * 0.55 - grow, w * 0.8 + 2 * grow, h * 0.2 + 2 * grow); };
    g.fillStyle = css(INK, 1, 0.3); shape(3); g.fill();   // the ink edge: the cloud's shape a little larger, under it
    g.save(); shape(); g.clip(); const gr = g.createLinearGradient(0, h * 0.15, 0, h * 0.78); gr.addColorStop(0, css(top)); gr.addColorStop(0.55, css(mix(top, under, 0.4))); gr.addColorStop(1, css(under));
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = css(top, 1.05, 0.5); for (const [x, y, s] of P) { g.beginPath(); g.ellipse(x - s * 0.2, y - s * 0.35, s * 0.5, s * 0.25, -0.3, 0, 7); g.fill(); } g.restore();
  }), { repeat: false });
}
export function cloud({ at = [0, 200, 60], w = 40, top, under, seed = 8, k = 1, puffs = 7, flat = 1 } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: cloudMap({ top, under, seed, puffs, flat }), transparent: true, depthWrite: false, fog: false, color: new THREE.Color(k, k, k) });
  m.userData.noToon = true; m.userData.light = true;
  const c = plane(w, w * 0.375, m); c.position.copy(B(...at)); c.renderOrder = -3; c.frustumCulled = false; bare(c);
  return { group: c, update: () => {} };
}
// a flock: n birds round `at` in a spread box, each a body and two wing strokes that beat; drift: m per frame along +x
export function birds({ at = [0, 60, 30], n = 7, spread = [12, 4, 5], size = 0.9, color = [0.2, 0.14, 0.16], drift = [0.06, 0, 0.01], seed = 12 } = {}) {
  const g = new THREE.Group(); g.name = 'a1-birds'; const r = rng(seed), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace), side: THREE.DoubleSide, fog: true });
  mat.userData.noToon = true; mat.userData.light = true;
  const wingGeo = new THREE.BufferGeometry(); wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.06, 0, 0.46, 0.14, 0, 0.98, 0.18, 0], 3)); wingGeo.setIndex([0, 1, 2, 1, 3, 2]);
  const B0 = [];
  for (let i = 0; i < n; i++) { const b = new THREE.Group(), L = new THREE.Mesh(wingGeo, mat), R = new THREE.Mesh(wingGeo, mat); R.scale.x = -1; b.add(L, R); b.scale.setScalar(size * (0.8 + 0.4 * r()));
    B0.push({ b, L, R, o: [(r() - 0.5) * spread[0], (r() - 0.5) * spread[1], (r() - 0.5) * spread[2]], ph: r() * 6.28, sp: 0.32 + 0.08 * r() }); g.add(b); }
  bare(g);
  // each bird turns its body to the lens just before it draws (its wings beat in that plane): seen side-on against the sky
  g.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = false;
    o.onBeforeRender = (rd, sc, cam) => { const p = o.parent; p.quaternion.copy(cam.quaternion); p.updateMatrixWorld(true); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); }; });
  const update = f => { for (const q of B0) { const p = [at[0] + q.o[0] + drift[0] * f, at[1] + q.o[1] + drift[1] * f, at[2] + q.o[2] + drift[2] * f + 0.3 * Math.sin(f * 0.05 + q.ph)];
    q.b.position.copy(B(...p)); const a = 0.55 * Math.sin(f * q.sp + q.ph); q.L.rotation.z = a; q.R.rotation.z = -a; } };
  update(0);
  return { group: g, update };
}

// a painted sky dome that rides the lens (as toonSky does: a back-faced sphere drawn first, no depth, no fog): a three-stop
// gradient, a warm glow on the horizon under the sun's azimuth (glowAz deg, 0 = straight ahead +y), long thin wisps, stars
function domeMap({ zenith, mid, horizon, top = 0.35, midAt = 0.72, glow = null, glowAz = 0, glowW = 0.25, wisps = 0, wisp = [1, 0.85, 0.85], stars = 0, seed = 21 }) {
  return texOf(canvas(2048, 1024, (g, w, h) => { const q = rng(seed), gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, css(zenith)); gr.addColorStop(top, css(zenith)); gr.addColorStop(midAt, css(mid)); gr.addColorStop(1, css(horizon));
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = css(horizon); g.fillRect(0, h / 2, w, h / 2);
    if (glow) { const u = ((0.75 - glowAz / 360) % 1 + 1) % 1; for (const dx of [-w, 0, w]) { const x = u * w + dx, rg = g.createRadialGradient(x, h / 2, 0, x, h / 2, w * glowW);
      rg.addColorStop(0, css(glow, 1, 0.9)); rg.addColorStop(1, css(glow, 1, 0)); g.fillStyle = rg; g.fillRect(x - w * glowW, 0, 2 * w * glowW, h); } }
    for (let i = 0; i < stars; i++) { const x = q() * w, y = q() * h * 0.4, s = q() < 0.08 ? 2.6 : 1.3; g.fillStyle = `rgba(255,250,235,${0.4 + 0.6 * q()})`; g.fillRect(x - s / 2, y - s / 2, s, s); }
    g.lineCap = 'round'; for (let i = 0; i < wisps; i++) { const x = q() * w, y = h * (0.2 + 0.26 * q()), L = 60 + 160 * q(); g.strokeStyle = css(wisp, 1, 0.35 + 0.3 * q()); g.lineWidth = 4 + 8 * q(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + (q() - 0.5) * 6); g.stroke(); }
  }), { repeat: false });
}
export function skyDome(o = {}) {
  const m = new THREE.MeshBasicMaterial({ map: domeMap(o), side: THREE.BackSide, depthWrite: false, fog: false }); m.userData.noToon = true; m.userData.light = true;
  const d = new THREE.Mesh(new THREE.SphereGeometry(o.r ?? 300, 48, 24), m); d.name = 'a1-sky'; d.frustumCulled = false; d.renderOrder = -10; Object.assign(d.userData, { noPrepass: true, noInk: true, a1: 'sky' });
  d.onBeforeRender = (rd, sc, cam) => { d.position.copy(cam.position); d.updateMatrixWorld(); d.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, d.matrixWorld); };
  return { group: d, update: () => {} };
}
