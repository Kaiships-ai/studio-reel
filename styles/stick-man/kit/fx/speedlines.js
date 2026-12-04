import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { pathAt, headingAt, speedAt } from './creature-path.js';

export const STREAKS = 7, STREAK_W = 0.018, FLICKER = 0.15, OPACITY = 0.85;

MAKE.speedlines = (stage, o, ctx) => {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), L = [];
  g.userData.noInk = true; m.userData.noToon = true; ctx.group.add(g);
  for (let i = 0; i < STREAKS; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(STREAK_W, STREAK_W, 1), m);
    s.userData = { noInk: true, noPrepass: true, y: 0.35 + 0.12 * i + 0.05 * (i % 2), side: ((i * 37) % 7 - 3) * 0.11, k: 0.6 + 0.4 * ((i * 53) % 5) / 4 };
    g.add(s); L.push(s);
  }
  const min = o.min ?? 3, full = o.full ?? 5, back = o.back ?? 1;
  return { obj: g, apply: (v, f) => {
    const run = Math.max(0, Math.min(1, (speedAt(o.keys, f, ctx.fps || 30) - min) / (full - min)));
    g.visible = run > 0.02 && f >= (o.from ?? -1e9) && f <= (o.to ?? 1e9); if (!g.visible) return;
    const p = pathAt(o.keys, f), y = headingAt(o.keys, f), fw = [Math.sin(y), -Math.cos(y)], sd = [Math.cos(y), Math.sin(y)];
    m.opacity = OPACITY * run;
    for (const s of L) {
      const u = s.userData, len = (0.5 + 0.9 * run) * u.k, d = back + len / 2 + FLICKER * Math.sin(f * 0.9 + u.y * 10);
      s.position.set(p[0] - fw[0] * d + sd[0] * u.side, u.y, -(p[1] - fw[1] * d + sd[1] * u.side));
      s.scale.set(1, 1, len); s.rotation.set(0, y, 0);
    }
  } };
};
