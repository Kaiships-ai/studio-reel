const ik = (L, R) => ({ ...(L ? { armL: { ik: L, ikw: 1 } } : {}), ...(R ? { armR: { ik: R, ikw: 1 } } : {}) });
const both = (p, s = 0.3) => ik([p[0] - s, p[1], p[2]], [p[0] + s, p[1], p[2]]);
const one = (s, p) => (s < 0 ? ik(p, null) : ik(null, p));
const swing2 = s => s < 0 ? ik([-1.25, 1.75, 0.15], [-0.30, 1.85, 0.60]) : ik([0.30, 1.85, 0.60], [1.25, 1.75, 0.15]);
const swing1 = s => one(s, [s * 0.85, 2.0, 0.25]);
const scale = (P, k) => JSON.parse(JSON.stringify(P, (key, v) => (key === 'ik' ? [+(v[0] * k).toFixed(3), +(v[1] + 0.1 * (k - 1)).toFixed(3), v[2]] : v)));

export const POSE_SETS = {
  wave: (s, two) => { const S = two ? swing2 : swing1; return [
    [-10, { ...scale(S(-s), 0.6), bob: -0.06, ease: 'out' }],
    [2, { ...scale(S(s), 1.25), spine: { twist: 30 * -s }, bob: 0.02, ease: 'flow' }, 'overshoot'],
    [11, { ...S(s), spine: { twist: 22 * -s } }, 'settle'],
    [24, { ...scale(S(s), 0.9), spine: { twist: 14 * -s, bend: -6 } }, 'follow'],
  ]; },
  point: (s, two) => { const P = (p) => two ? both(p, 0.18) : one(s, p); return [
    [-8, { ...P([s * 0.25, 1.45, 0.1]), bob: -0.04, ease: 'out' }, 'antic'],
    [1, { ...P([s * 1.05, 1.68, 0.7]), spine: { twist: 14 * -s }, ease: 'flow' }, 'overshoot'],
    [8, { ...P([s * 0.95, 1.62, 0.6]), spine: { twist: 10 * -s } }, 'settle'],
    [20, { ...P([s * 0.9, 1.55, 0.55]), spine: { twist: 8 * -s } }, 'follow'],
  ]; },
  throw: (s, two) => { const P = (p) => two ? both(p, 0.22) : one(s, p); return [
    [-12, { ...P([s * 0.35, 2.0, -0.45]), spine: { twist: 20 * s, bend: 6 }, bob: -0.06, ease: 'out' }, 'antic'],
    [0, { ...P([s * 0.4, 1.8, 0.95]), spine: { twist: 25 * -s }, ease: 'flow' }, 'release'],
    [5, { ...P([s * 0.1, 1.2, 0.75]), spine: { twist: 18 * -s, bend: -12 } }, 'follow'],
    [16, { ...P([s * 0.3, 1.15, 0.35]), spine: { bend: -4 } }, 'settle'],
  ]; },
  flinch: (s, two) => [
    [-3, { ...(two ? both([0, 1.45, 0.5], 0.3) : {}), bob: 0.03, ease: 'out' }, 'antic'],
    [1, { ...both([0, 1.75, 0.35], 0.22), spine: { bend: -12 }, bob: -0.08, ease: 'flow' }, 'overshoot'],
    [5, { ...both([0, 1.85, 0.4], 0.25), spine: { bend: -9 } }, 'hit'],
    [14, { ...both([0, 1.55, 0.3], 0.25), spine: { bend: -5 } }, 'settle'],
  ],
  freeze: (s, two) => [
    [0, { ...(two ? both([0, 1.3, 0.4], 0.3) : both([0, 1.0, 0.02], 0.32)), bob: 0.03, ease: 'snap' }, 'hit'],
    [30, { ...(two ? both([0, 1.3, 0.4], 0.3) : both([0, 1.0, 0.02], 0.32)), bob: 0.02 }, 'hold'],
  ],
};

export const RELEASE_F = 20;
export function poseKeys(verb, f, { pos, yaw = 0, side = 1, two = false, props, expr, a = -Infinity, b = Infinity }) {
  const set = POSE_SETS[verb]; if (!set) return null;
  const at = df => Math.max(a, Math.min(b, f + df));
  const ks = set(side < 0 ? -1 : 1, two).map(([df, P], i) => ({ f: at(df), pos: pos.slice(), yaw, ...P, ...(i === 0 && expr ? { expr } : {}), ...(props ? { props } : {}) }))
    .filter((k, i, all) => i === 0 || k.f > all[i - 1].f);
  const end = at(set(1, two).at(-1)[0] + RELEASE_F);
  if ((!two || !props) && end > ks.at(-1).f) ks.push({ f: end, pos: pos.slice(), yaw, armL: { ikw: 0 }, armR: { ikw: 0 }, spine: { twist: 0, bend: 0 } });
  return ks;
}
