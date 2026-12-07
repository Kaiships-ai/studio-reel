import crypto from 'node:crypto';

export class KitFail extends Error { constructor(msg, dump) { super(msg); this.name = 'KitFail'; this.dump = dump ?? null; } }
export class KitStuck extends Error { constructor(waitedOn, dump) { super(`stuck: ${waitedOn}`); this.name = 'KitStuck'; this.waitedOn = waitedOn; this.dump = dump ?? null; } }
export class KitBlocked extends Error { constructor(reason) { super(`blocked: ${reason}`); this.name = 'KitBlocked'; this.reason = reason; } }

export const statusOfError = e => e instanceof KitStuck ? 'stuck' : e instanceof KitBlocked ? 'blocked' : 'fail';
export const runStatus = (checks, err) => err ? statusOfError(err) : checks.every(c => c.pass) ? 'pass' : 'fail';
const ORDER = ['blocked', 'stuck', 'fail', 'pass'];
export const verdictStatus = runs => runs.length ? ORDER.find(s => runs.some(r => r.status === s)) : 'blocked';
export const exitCode = status => status === 'pass' ? 0 : 1;
export const exitCodeOf = verdicts => verdicts.every(v => v.status === 'pass') && verdicts.length ? 0 : 1;

const canon = v => Array.isArray(v) ? `[${v.map(canon).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}` : JSON.stringify(v);
const short = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 6);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const pick = (e, fields) => fields.filter(k => e?.[k] !== undefined).map(k => `${k}=${typeof e[k] === 'object' ? canon(e[k]) : e[k]}`);

export function identity(name, parent, e) {
  if (!isObj(e)) return null;
  if (name === 'acts') return Array.isArray(e.frames) ? `@${e.frames[0]}` : null;
  if (parent === 'anim') return e.f !== undefined ? `[f=${e.f}]` : null;
  let p = null;
  if (name === 'beats') p = pick(e, ['who', 'do', 'key', 'f']);
  else if (name === 'cues' || name === 'effects') p = pick(e, [e.who !== undefined ? 'who' : 'name', 'f']);
  else if (name === 'direct') p = pick(e, ['at', 'why']);
  return p?.length ? `[${p.join(',')}]` : null;
}

export function filmDiffEx(a, b) {
  const changes = [], warnings = [];
  const walk = (x, y, path, name, parent) => {
    if (x === undefined && y === undefined) return;
    if (x === undefined) return void changes.push({ path, op: 'add', to: y });
    if (y === undefined) return void changes.push({ path, op: 'remove', from: x });
    if (canon(x) === canon(y)) return;
    if (Array.isArray(x) && Array.isArray(y)) {
      const entries = [...x, ...y];
      if (!entries.some(isObj)) { for (let i = 0; i < Math.max(x.length, y.length); i++) walk(x[i], y[i], `${path}/${i}`, name, parent); return; }
      const rx = x.map(e => identity(name, parent, e)), ry = y.map(e => identity(name, parent, e));
      const count = new Map(); for (const l of [...rx, ...ry]) if (l !== null) count.set(l, 0);
      for (const list of [rx, ry]) { const seen = new Map(); for (const l of list) if (l !== null) seen.set(l, (seen.get(l) ?? 0) + 1); for (const [l, n] of seen) if (n > 1) count.set(l, 1); }
      const lab = (l, e) => l === null ? null : count.get(l) ? `${l}~${short(canon(e))}` : l;
      const kx = x.map((e, i) => lab(rx[i], e)), ky = y.map((e, i) => lab(ry[i], e));
      const dup = ks => new Set(ks).size !== ks.length;
      if (kx.includes(null) || ky.includes(null) || dup(kx) || dup(ky)) {
        warnings.push(`${path}: array has no content key, matched by index`);
        for (let i = 0; i < Math.max(x.length, y.length); i++) walk(x[i], y[i], `${path}/${i}`, name, parent);
        return;
      }
      const mx = new Map(kx.map((k, i) => [k, x[i]])), my = new Map(ky.map((k, i) => [k, y[i]]));
      for (const k of new Set([...mx.keys(), ...my.keys()])) walk(mx.get(k), my.get(k), `${path}${k}`, name, parent);
      return;
    }
    if (isObj(x) && isObj(y)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], path ? `${path}/${k}` : k, k, name); return; }
    changes.push({ path, op: 'change', from: x, to: y });
  };
  walk(a, b, '', '', '');
  return { changes, warnings };
}
export const filmDiff = (a, b) => filmDiffEx(a, b).changes;

const globRe = g => new RegExp('^' + g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
export const outsideGlobs = (changes, globs) => { const res = globs.map(globRe); return changes.filter(c => !res.some(r => r.test(c.path))); };

export function diffBuf(a, b, w, mask = null) {
  if (a.length !== b.length) return { px: -1, max: -1, inside: -1, outside: -1, bbox: null };
  let px = 0, max = 0, inside = 0, outside = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]));
    if (!d) continue;
    px++; if (d > max) max = d;
    const x = (i / 4) % w, y = Math.floor(i / 4 / w);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (mask && x >= mask[0] && x <= mask[2] && y >= mask[1] && y <= mask[3]) inside++; else outside++;
  }
  return { px, max, inside, outside, bbox: px ? [x0, y0, x1, y1] : null };
}

export function floorCheck(floor, f, pair, d) {
  const fl = floor?.frames?.[f]?.[pair];
  if (!fl) return { ok: false, bar: `no control floor for f${f} ${pair}: add the frame to the control line` };
  return { ok: d.px >= 0 && d.px <= fl.px && d.max <= fl.max, bar: `<= ${fl.px} px, max <= ${fl.max} (control floor ${pair})` };
}

export const shortSha = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10);

export function mdLine(v) {
  const first = v.runs.flatMap(r => r.checks.filter(c => !c.pass).map(c => `${c.name}: ${JSON.stringify(c.measured)} vs ${c.bar}`))[0];
  const why = v.runs.find(r => r.stuck)?.stuck.waitedOn ?? v.runs.find(r => r.blocked)?.blocked ?? v.runs.find(r => r.error)?.error;
  return [v.line, v.status.toUpperCase(), v.head, `port ${v.port}`, `cacheLeft ${v.cache?.cacheLeft ?? 'n/a'}`, `${v.runs.filter(r => r.status === 'pass').length}/${v.runs.length} runs`,
    ...(first ? [first] : []), ...(why ? [why] : []), ...(v.repro ? [`repro: ${v.repro}`] : []), `film ${v.cache?.filmPath ?? 'n/a'} tag ${v.cache?.filmTag ?? 'n/a'}`,
    `chromes at start ${v.chromesAtStart ?? 'n/a'}`, `restored ${v.restored ? 'yes' : 'NO'}`, `evidence: ${v.evidence}`].join(' · ');
}
