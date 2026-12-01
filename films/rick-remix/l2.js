// rick-remix with p1q lane L2's assets (02/12), opt-in by ?try=L2:1 (or globalThis.RR_L2), on top of Set3 way c:
//   SH020 the sculpted kit dragon head (kit/props castle/dragon-head) in place of set3's primitive one; warm motes and a window beam
//   SH110 the kit gothic throne and goblet (castle/throne, castle/goblet); motes, a firm contact shadow
//   SH180 the inventor carries the kit hand lantern (handLantern, hand|handLantern|adult pass in kit/compat.json), its warm pool on the road; fine rain, a depth haze
// Off: nothing here runs.
import { builtGroup } from '/styles/stick-man/kit/props/built.js';
import { atmosphere } from '/styles/stick-man/kit/look/atmosphere.js';
import { B } from '/styles/stick-man/kit/sets/kit.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const L2 = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'L2')?.[1] || globalThis.RR_L2 || null;
const DEG = Math.PI / 180, DRAGON_TURN = -35;   // degrees about up: the face toward SH020's camera

// the head in set3's hero frame (snout +x, y up, cranium at the origin): the prop's sculpt frame, its settle undone
export function l2Dragon(K, g) {
  const d = builtGroup('castle/dragon-head'); d.children[0].position.set(0, 0, 0); d.rotation.y = (90 + (globalThis.RR_CANON || /CANON:1/.test(QS.get('try') || '') ? DRAGON_TURN : 0)) * DEG; K.add(d, g);   // CANON: turned 3/4 to the camera
  const ball = K.sphere([0, 0, 0], 0.092, K.mat([0.62, 0.42, 0.2], 0.3, { metal: 0.8 }), { parent: g }); ball.position.set(0.41, -0.13, 0);
  return { g, ball };
}
export function l2Throne(K, ty) {
  const t = builtGroup('castle/throne'); t.scale.setScalar(1.5); t.position.copy(B(0, ty - 0.05, 0.3)); K.add(t);
  const c = builtGroup('castle/goblet'); c.scale.setScalar(1.5); c.position.copy(B(-0.83, ty - 0.2, 0.3 + 0.74 * 1.5)); K.add(c);
  return t;
}
export function l2AirHall(K, ty, bz) {
  const air = atmosphere(K.root, { seed: 20,
    dust: [{ box: [[-1.2, -1.0, 0.6], [2.4, 3.2, 2.6]], n: 220, size: 0.016, color: [1, 0.8, 0.5], opacity: 0.8 },
      { box: [[-1.6, ty - 3.2, 0.3], [1.6, ty - 0.6, 3.6]], n: 200, size: 0.022, color: [1, 0.9, 0.7], opacity: 0.6 }],
    beams: [{ from: [9, 1.6, 5.2], to: [1.2, 1.2, 0.4], r0: 0.4, r1: 1.2, color: [1, 0.84, 0.56], opacity: 0.16 },
],
    contact: [{ target: 'RR_EMPEROR', r: 0.42, opacity: 0.55, color: [0.1, 0.03, 0.04] }], lamps: true });
  K.anim('l2AirHall', K.group([0, 0, 0]), f => air.update(f));
}
export function l2AirStreet(K) {
  const air = atmosphere(K.root, { seed: 180,
    rain: { box: [[-6, -3, 0], [6, 14, 6]], n: 1100, len: 0.28, speed: 0.42, wind: [0.05, 0], color: [0.7, 0.76, 0.95], opacity: 0.32 },
    haze: [{ at: [0, 20, 0], w: 60, h: 6, color: [0.42, 0.46, 0.78], opacity: 0.3, yaw: 0 }],
    contact: [{ target: 'RR_INVENTOR', r: 0.38, opacity: 0.6, color: [0.04, 0.04, 0.12], ground: 0.02 }],
    lamps: { ground: 0.02, opacity: 0.6, color: [1, 0.66, 0.3] } });   // the road's top is at 0.015: the pool lies on it
  K.anim('l2AirStreet', K.group([0, 0, 0]), f => air.update(f));
}
