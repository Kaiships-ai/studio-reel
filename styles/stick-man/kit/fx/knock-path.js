export const KNOCK = { g: 9.8, v: 1.0, spin: 9, hop: 0.05, hopS: 0.22, roll: 0.25, rollS: 0.5 };

export function knockAt(K, f, fps = 30) {
  const [x0, y0, z0] = K.at, [dx, dy] = K.dir, v = K.v ?? KNOCK.v, t = (f - K.f) / fps;
  if (t <= 0) return { p: [x0, y0, z0], tilt: 0, landed: false };
  const ts = K.edge / v, along = s => [x0 + dx * s, y0 + dy * s];
  if (t <= ts) return { p: [...along(v * t), z0], tilt: 0, landed: false };
  const tf = t - ts, T = Math.sqrt(2 * z0 / KNOCK.g);
  if (tf <= T) return { p: [...along(K.edge + v * tf), z0 - 0.5 * KNOCK.g * tf * tf], tilt: Math.min(Math.PI / 2, KNOCK.spin * tf), landed: false };
  const ta = tf - T, hop = ta < KNOCK.hopS ? KNOCK.hop * Math.sin(Math.PI * ta / KNOCK.hopS) : 0, u = Math.min(1, ta / KNOCK.rollS);
  return { p: [...along(K.edge + v * T + KNOCK.roll * (1 - (1 - u) * (1 - u))), hop], tilt: Math.PI / 2, landed: true };
}

