export function diffRgba(g, a) {
  if (a.length !== g.length) return { px: -1 };
  let n = 0, max = 0, sum = 0;
  for (let i = 0; i < g.length; i += 4) {
    const d = Math.max(Math.abs(g[i] - a[i]), Math.abs(g[i + 1] - a[i + 1]), Math.abs(g[i + 2] - a[i + 2]), Math.abs(g[i + 3] - a[i + 3]));
    if (d) { n++; sum += d; if (d > max) max = d; }
  }
  return { px: n, of: g.length / 4, maxDelta: max, meanDelta: n ? +(sum / n).toFixed(2) : 0 };
}
