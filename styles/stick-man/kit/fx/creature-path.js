const sm = u => u * u * (3 - 2 * u);

export function pathAt(keys, f) {
  const K = keys;
  if (!K?.length) return null;
  if (f <= K[0].f) return K[0].p.slice();
  if (f >= K.at(-1).f) return K.at(-1).p.slice();
  let i = 0; while (K[i + 1].f < f) i++;
  const a = K[i], b = K[i + 1], u = (f - a.f) / Math.max(1, b.f - a.f), e = a.stop && b.stop ? sm(u) : b.stop ? 1 - (1 - u) * (1 - u) : u;
  return [a.p[0] + (b.p[0] - a.p[0]) * e, a.p[1] + (b.p[1] - a.p[1]) * e];
}

export function headingAt(keys, f, yaw0 = 0) {
  let y = yaw0;
  for (let g = keys[0]?.f ?? f; g <= f; g++) {
    const p = pathAt(keys, g - 1), q = pathAt(keys, g + 1);
    if (p && q && Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01) y = Math.atan2(q[0] - p[0], p[1] - q[1]);
  }
  return y;
}

export function speedAt(keys, f, fps = 30) {
  const p = pathAt(keys, f - 1), q = pathAt(keys, f + 1);
  return p && q ? Math.hypot(q[0] - p[0], q[1] - p[1]) / 2 * fps : 0;
}

export function travelled(keys, f) {
  let d = 0;
  for (let g = (keys[0]?.f ?? f) + 1; g <= f; g++) { const p = pathAt(keys, g - 1), q = pathAt(keys, g); d += Math.hypot(q[0] - p[0], q[1] - p[1]); }
  return d;
}

export const JUMP_ARC = 0.3;
export function liftAt(keys, f) {
  if (!Array.isArray(keys)) return keys || 0;
  let i = 0; while (i < keys.length - 1 && keys[i + 1].f <= f) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || a.z === b.z || f <= a.f) return a.z;
  const u = (f - a.f) / (b.f - a.f);
  return a.z + (b.z - a.z) * u * u * (3 - 2 * u) + 4 * JUMP_ARC * u * (1 - u);
}
