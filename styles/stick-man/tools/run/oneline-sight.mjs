// What the lens sees of each body of an act: people, animals and held cloths as boxes on the screen, how much of one a
// nearer one covers, and the gate on it (no lead, other or animal hidden behind another body for SIGHT.hold frames).
import { project } from '../gates/lib/pictures.mjs';
import { pathAt, headingAt, speedAt } from '#kit/fx/creature-path.js';
import { resolveProp } from '#kit/props/catalog.js';
import { ANIMALS, IN, posAt } from './oneline-staging.mjs';

export const BODY = { w: 0.55, d: 0.3, h: 1.95, read: 0.8 };
export const BEAST_W = 0.8;
export const CLOTH_AT = { ahead: 0.3, top: 1.25, w: 1.0 };
export const HEAD = { z0: 1.35, z1: 2.1, w: 0.5 };
export const SIGHT = { max: 0.5, aim: 0.3, hold: 15, step: 1, markSeen: 6, pass: 2.5 };
export const PX = [9, 16];
export const PRINCIPAL = /^(you|p\d+|creature_[a-z]+)$/;

export const lensOf = c => ({ pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI });
const clothOf = name => { try { return resolveProp(name).entry.cloth; } catch { return null; } };

/** every body of act D at frame f: { id, p: [x, y], w (across), d (along its heading), h, z0, yaw } */
export function bodiesAt(D, f) {
  const out = [], where = id => (D.anim?.[id]?.length && posAt(D.anim[id], f)) || D.cast?.[id]?.at || null;
  for (const id of new Set([...Object.keys(D.anim || {}), ...Object.keys(D.cast || {})])) { const p = where(id); if (p) out.push({ id, p, w: BODY.w, d: BODY.d, h: BODY.h, read: BODY.read, z0: 0, yaw: 0 }); }
  for (const [id, m] of Object.entries(D.make || {})) {
    if (m.kind === 'creature' && m.keys?.length && ANIMALS[m.species]) { const A = ANIMALS[m.species]; out.push({ id, p: pathAt(m.keys, f), w: BEAST_W, d: A.len, h: A.h, z0: 0, yaw: headingAt(m.keys, f), v: speedAt(m.keys, f, D.fps || 30) }); }
    if (m.kind === 'heldCloth' && (m.from == null || f >= m.from) && (m.to == null || f <= m.to)) {
      const h = where(m.who), c = clothOf(m.prop);
      if (h && c) out.push({ id, p: [h[0], h[1] - CLOTH_AT.ahead], w: Math.min(c.w, CLOTH_AT.w), d: 0.1, h: CLOTH_AT.top, z0: Math.max(0, CLOTH_AT.top - c.h), yaw: 0, of: m.who });
    }
  }
  return out;
}

/** the screen box [u0, v0, u1, v1] of a body (or of its head: part 'head'), clipped to the frame; null when behind the lens or off frame */
export function boxOf(cam, b, part = null) {
  const L = lensOf(cam), [w, d, z0, z1] = part === 'head' ? [HEAD.w, HEAD.w, HEAD.z0, HEAD.z1] : [b.w, b.d, b.z0 ?? 0, b.h];
  const cy = Math.cos(b.yaw || 0), sy = Math.sin(b.yaw || 0), pts = [];
  for (const a of [-1, 1]) for (const e of [-1, 1]) for (const z of [z0, z1]) { const lx = a * w / 2, ly = e * d / 2; pts.push(project(L, PX, [b.p[0] + lx * cy + ly * sy, b.p[1] - lx * sy + ly * cy, z])); }
  if (pts.some(q => !q)) return null;
  const B = [Math.max(0, Math.min(...pts.map(q => q[0]))), Math.max(0, Math.min(...pts.map(q => q[1]))), Math.min(1, Math.max(...pts.map(q => q[0]))), Math.min(1, Math.max(...pts.map(q => q[1])))];
  return B[2] > B[0] && B[3] > B[1] ? B : null;
}

const far = (cam, b) => Math.hypot(b.p[0] - cam.pos[0], b.p[1] - cam.pos[1]);

/** how much of body `id` (a person from BODY.read up, the part a viewer reads; its head with part 'head') the most-covering nearer body hides: { share 0-1, by, inside (its middle in
 *  frame), at (its middle on the screen) } (share null: no part in frame) */
export function coverOf(cam, bodies, id, part = null) {
  const me = bodies.find(b => b.id === id), box = me && boxOf(cam, part || !me.read ? me : { ...me, z0: me.read }, part);
  if (!box) return { share: null, by: null, inside: false, at: null };
  const q = project(lensOf(cam), PX, [me.p[0], me.p[1], part === 'head' ? HEAD.z0 : ((me.z0 ?? 0) + me.h) / 2]), inside = !!q && q[0] >= IN.u[0] && q[0] <= IN.u[1] && q[1] >= IN.v[0] && q[1] <= IN.v[1];
  const area = (box[2] - box[0]) * (box[3] - box[1]), dMe = far(cam, me);
  let best = { share: 0, by: null, inside, at: q };
  for (const b of bodies) {
    if (b === me || b.of === id || far(cam, b) >= dMe) continue;
    const o = boxOf(cam, b); if (!o) continue;
    const s = Math.max(0, Math.min(box[2], o[2]) - Math.max(box[0], o[0])) * Math.max(0, Math.min(box[3], o[3]) - Math.max(box[1], o[1])) / area;
    if (s > best.share) best = { share: s, by: b.id, inside, at: q };
  }
  return best;
}

/** the gate: a lead, other or animal in frame and more than SIGHT.max covered by one nearer body for SIGHT.hold frames or more; an
 *  animal running past at SIGHT.pass m/s or more is a pass in front (the c golden master's C6), not a body in the way */
export function sightFaults(data) {
  const faults = [];
  for (const D of data) {
    const cams = new Map((D.direct || []).filter(e => e.cam).map(e => [e.at.f, e.cam])), run = {};
    const close = (id, f) => { const r = run[id]; if (r && f - r.f0 >= SIGHT.hold) faults.push({ act: D.name, f: r.f0, kind: 'covered', who: id, by: r.by, frames: f - r.f0, what: `${r.by} covers ${Math.round(r.top * 100)} % of ${id} for ${f - r.f0} frames from f${r.f0}` }); delete run[id]; };
    for (let f = D.frames[0]; f <= D.frames[1]; f += SIGHT.step) {
      const c = cams.get(f); if (!c) continue;
      const B = bodiesAt(D, f).filter(q => !(q.v >= SIGHT.pass));
      for (const b of B.filter(q => PRINCIPAL.test(q.id))) {
        const { share, by } = coverOf(c, B, b.id);
        if (share != null && share > SIGHT.max) { run[b.id] ||= { f0: f, by, top: 0 }; run[b.id].top = Math.max(run[b.id].top, share); } else close(b.id, f);
      }
    }
    for (const id of Object.keys(run)) close(id, D.frames[1] + 1);
  }
  return faults;
}

/** frames of [f, f + n) in which `who`'s head is in frame and at most SIGHT.max covered */
export function headSeen(D, who, f, n) {
  const cams = new Map((D.direct || []).filter(e => e.cam).map(e => [e.at.f, e.cam]));
  let seen = 0;
  for (let g = f; g < f + n && g <= D.frames[1]; g++) {
    const c = cams.get(g); if (!c) continue;
    const { share } = coverOf(c, bodiesAt(D, g), who, 'head');
    if (share != null && share <= SIGHT.max) seen++;
  }
  return seen;
}
