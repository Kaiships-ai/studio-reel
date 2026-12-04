import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { toon } from '#engine/look.js';
import { solid } from '#engine/cast.js';
import { pathAt, headingAt, speedAt, travelled, liftAt } from './creature-path.js';
import { toonBull, toonCat, SWIPE_KEYS } from '#kit/cast/animals.js';
import { knockAt } from './knock-path.js';

export const BODIES = { bull: toonBull, cat: toonCat };

const SIZE = { bull: [2.3, 1.5, [0.32, 0.25, 0.22]], cow: [2.2, 1.4, [0.85, 0.82, 0.76]], horse: [2.4, 1.7, [0.48, 0.32, 0.2]], dog: [0.9, 0.6, [0.7, 0.55, 0.36]] };

export function standIn(species) {
  const [len, h, rgb] = SIZE[species] || SIZE.bull, g = new THREE.Group(), body = new THREE.Group(), m = toon(rgb, { rough: 0.8 }), w = toon([0.95, 0.92, 0.84]);
  g.add(body);
  const leg = h * 0.48, box = (sx, sy, sz, x, y, z, par = body, mm = m) => { const b = solid(new THREE.BoxGeometry(sx, sy, sz), mm, 0.012); b.position.set(x, y, z); par.add(b); return b; };
  box(len * 0.32, h * 0.4, len * 0.78, 0, leg + h * 0.2, 0);
  const neck = new THREE.Group(); neck.position.set(0, leg + h * 0.32, len * 0.38); body.add(neck);
  box(len * 0.18, h * 0.28, len * 0.22, 0, 0, len * 0.1, neck);
  if (species === 'bull' || species === 'cow') for (const s of [-1, 1]) { const c = solid(new THREE.ConeGeometry(0.05, 0.28, 8), w, 0.008); c.position.set(s * len * 0.12, h * 0.16, len * 0.1); c.rotation.z = -s * 0.7; neck.add(c); }
  const legs = [];
  for (const [x, z, front] of [[-1, 1, 1], [1, 1, 1], [-1, -1, 0], [1, -1, 0]]) {
    const L = new THREE.Group(); L.position.set(x * len * 0.11, leg, z * len * 0.3); body.add(L);
    box(len * 0.07, leg * 0.55, len * 0.07, 0, -leg * 0.27, 0, L);
    const K = new THREE.Group(); K.position.y = -leg * 0.55; L.add(K);
    box(len * 0.06, leg * 0.45, len * 0.06, 0, -leg * 0.22, 0, K);
    legs.push({ L, K, front });
  }
  const tail = new THREE.Group(); tail.position.set(0, leg + h * 0.35, -len * 0.39); body.add(tail);
  box(0.04, h * 0.35, 0.04, 0, -h * 0.17, 0, tail);
  return { root: g, body, neck, legs, tail, stride: len * 0.55 };
}

export const gazeAt = (keys, f) => { let k = null; for (const q of keys || []) if (q.f <= f) k = q; return k?.knock ? (p => [p[0], p[1], p[2] + 0.05])(knockAt(k.knock, f).p) : k?.at ?? null; };
export const SIT_F = 8, FACE_F = 10;
export const sitAt = (spans, f) => Math.max(0, ...(spans || []).map(([a, b]) => Math.min(1, Math.max(0, (f - a) / SIT_F), Math.max(0, (b - f) / SIT_F))));
export function faceAt(keys, f, yaw) {
  let k = null; for (const q of keys || []) if (q.f <= f) k = q;
  if (!k) return yaw;
  const u = Math.min(1, (f - k.f) / FACE_F), d = Math.atan2(Math.sin(k.yaw - yaw), Math.cos(k.yaw - yaw));
  return yaw + d * u * u * (3 - 2 * u);
}

MAKE.creature = (stage, o, ctx) => {
  const R = (BODIES[o.species] || standIn)(o.species), g = R.root;
  g.name = `creature:${o.species}`; ctx.group.add(g);
  g.traverse(x => { if (x.isMesh) x.castShadow = true; });
  return { obj: g, apply: (v, f) => {
    g.visible = f >= (o.from ?? -1e9) && f <= (o.to ?? 1e9);
    if (!g.visible) return;
    const p = pathAt(o.keys, f), sp = speedAt(o.keys, f, ctx.fps || 30);
    const fk = (o.face || []).filter(q => q.f <= f).at(-1);
    g.position.set(p[0], liftAt(o.lift, f), -p[1]); g.rotation.set(0, fk && sp < 0.15 ? faceAt(o.face, f, headingAt(o.keys, fk.f)) : headingAt(o.keys, f), 0);
    const run = Math.min(1, sp / 4), mov = Math.min(1, sp / 0.5), ph = travelled(o.keys, f) / R.stride * 2 * Math.PI, amp = mov * (0.35 + 0.3 * run);
    const offs = run > 0.5 ? [0, 0.35, Math.PI, Math.PI + 0.35] : [0, Math.PI, Math.PI * 1.5, Math.PI * 0.5];
    R.legs.forEach((l, i) => { l.L.rotation.x = amp * Math.sin(ph + offs[i]); l.K.rotation.x = (l.front ? -1 : 1) * Math.max(0, (l.front ? -1 : 1) * Math.cos(ph + offs[i])) * amp * 1.3; });
    R.body.position.y = mov * (0.02 + 0.06 * run) * Math.abs(Math.sin(ph));
    let down = 0;
    for (const [a, b] of o.charge || []) down = Math.max(down, Math.min(1, Math.max(0, (f - a + 8) / 8)) * Math.min(1, Math.max(0, (b + 10 - f) / 10)));
    R.neck.rotation.x = 0.08 + 0.45 * down;
    if (R.tail) R.tail.rotation.x = 0.2 + 0.6 * run;
    let snort = 0;
    for (const [a] of o.charge || []) { const d = f - a + 10; if (d >= 0 && d < 14) snort = Math.sin(Math.PI * d / 14); }
    const sw = (o.swipe || []).filter(q => f >= q.f + SWIPE_KEYS[0][0]).at(-1);
    R.update?.(f, { run, mov, ph, down, snort, sit: sitAt(o.sit, f), swipe: sw ? f - sw.f : null, side: sw?.side ?? 1 });
    const at = gazeAt(o.gaze, f);
    if (at && R.look) R.look(new THREE.Vector3(at[0], at[2], -at[1]));
  } };
};
