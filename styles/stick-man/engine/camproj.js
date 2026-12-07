// where a Blender point lands on screen (0..1, y down) for a { pos, aim, lens } camera; null behind it
export function projUV(c, p, aspect) {
  const f = c.aim.map((x, i) => x - c.pos[i]), fl = Math.hypot(...f); if (!fl) return null; const F = f.map(x => x / fl);
  let R = [F[1], -F[0], 0]; const rl = Math.hypot(...R) || 1; R = R.map(x => x / rl); const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const v = p.map((x, i) => x - c.pos[i]), z = v[0] * F[0] + v[1] * F[1] + v[2] * F[2]; if (z <= 0.01) return null;
  const tv = 18 / c.lens, th = tv * aspect;
  return [0.5 + 0.5 * (v[0] * R[0] + v[1] * R[1] + v[2] * R[2]) / z / th, 0.5 - 0.5 * (v[0] * U[0] + v[1] * U[1] + v[2] * U[2]) / z / tv];
}
