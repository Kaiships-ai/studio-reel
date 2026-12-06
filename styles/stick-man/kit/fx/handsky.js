// Kit sky (was a film file): a painted dome, a sun with rays, sculpted cumulus and birds, all riding the lens
// (their group follows the camera, so they read as infinitely far; all of it sits inside the 80 m far plane).
//   make.sky = { kind: 'handsky', dome: { zenith, mid, horizon, glow, glowAz, glowW, wisps }, sun: { az, el, r, ... } | null,
//                clouds: [{ az, el, w, h, n, seed }], cloudLit, cloudShade, cloudRim, birds: { at, n, ... } | null, from, to }
// az: degrees round from +y (into the set), + toward +x; el: degrees above the horizon. Sizes are metres at 70 m.
import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { skyDome, sun as paintedSun, birds as flock } from '#kit/sets/outdoor-sky.js';
import { puffGeo } from '#kit/fx/allout-sculpt.js';
import { puffMaterial } from '#kit/fx/allout-smoke.js';
import { rng } from '#engine/rng.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const DEG = Math.PI / 180, D = 66;   // inside the stage camera's 80 m far plane
const dirAt = (az, el) => [Math.sin(az * DEG) * Math.cos(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG)];
const quiet = o => { o.traverse(x => { if (x.isMesh) { Object.assign(x.userData, { noInk: true, noPrepass: true }); x.castShadow = false; x.receiveShadow = false; x.frustumCulled = false; } }); return o; };

// one cumulus: a flat-bottomed heap of sculpted puffs, the biggest in the middle, lit from the sun's side
function cumulus(o, light) {
  const g = new THREE.Group(), r = rng(o.seed ?? 3), n = o.n ?? 11, w = o.w ?? 26, h = o.h ?? 12;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1), x = (t - 0.5) * w * (0.85 + 0.2 * r()), bump = Math.sin(Math.PI * t);
    const s = (0.22 + 0.5 * bump) * h * (0.75 + 0.45 * r()), y = s * 0.55 + bump * h * 0.25 * r();
    const m = puffMaterial({ light, seed: r() * 50, lit: o.lit, mid: o.mid, shade: o.shade, rim: o.rim, soft: 0.3, rimK: 0.45, brush: 0.3 });
    m.fog = false;
    const p = new THREE.Mesh(puffGeo((o.seed ?? 3) * 7 + i, { lobes: 7, h: 0.2, flat: 0.8 }), m);
    p.position.set(x, y, (r() - 0.5) * w * 0.12); p.scale.set(s * 1.25, s * 0.9, s); p.rotation.y = r() * 6.3; p.renderOrder = -8; g.add(p);
  }
  return quiet(g);
}

MAKE.handsky = (stage, o, ctx) => {
  const ride = new THREE.Group(); ride.name = 'handsky'; ctx.group.add(ride);
  const dome = skyDome({ r: 76, ...o.dome }); ctx.group.add(dome.group);   // the dome rides the lens on its own
  const sunAt = o.sun ? dirAt(o.sun.az, o.sun.el).map(x => x * D) : null;
  const toSun = o.sun ? dirAt(o.sun.az, o.sun.el) : [-0.6, -0.3, 0.6];
  let S = null;
  if (o.sun) { S = paintedSun({ at: [0, 0, 0], r: o.sun.r ?? 5, color: o.sun.color, halo: o.sun.halo, rays: o.sun.rays, rayK: o.sun.rayK ?? 0.5, haloK: o.sun.haloK ?? 0.9, n: o.sun.n ?? 22 });
    S.group.position.copy(B(...sunAt)); ride.add(S.group); }
  for (const c of o.clouds || []) {
    const at = dirAt(c.az, c.el).map(x => x * (c.d ?? D)), g = cumulus({ ...c, lit: c.lit ?? o.cloudLit, mid: c.mid ?? o.cloudMid, shade: c.shade ?? o.cloudShade, rim: c.rim ?? o.cloudRim }, toSun);
    g.position.copy(B(...at)); g.lookAt(0, g.position.y, 0); ride.add(g);
  }
  const F = o.birds ? flock(o.birds) : null; if (F) { quiet(F.group); ctx.group.add(F.group); }
  const live = f => f >= (o.from ?? -1e9) && f <= (o.to ?? 1e9);
  return { obj: ride, apply: (v, f) => { const on = live(f); ride.visible = dome.group.visible = on; if (F) F.group.visible = on; if (!on) return; S?.update(f); F?.update(f); },
    post: p => { ride.position.copy(B(...p)); ride.updateMatrixWorld(true); } };
};
