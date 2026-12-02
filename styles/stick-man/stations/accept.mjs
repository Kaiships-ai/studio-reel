// Station 5 acceptance (STANDARD.md §5 "Asset acceptance"): run a spec sheet's acceptance test on a built or found asset.
//   node styles/stick-man/stations/accept.mjs films/<name>/specs/<id>.json --asset <file.glb|file.gltf> --frame <style frame>
//        [--blind <reads.json> | --judge 3] [--licence 'CC0 1.0'] [--measures <json>] [--pantry <json>]
//   -> <spec>.verdict.json; exit 0 PASS (and the asset joins the pantry), 1 FAIL, 2 UNMEASURED
// Checks: licence (the asset's own LICENSES.json row or --licence), real height against the sheet's cm (kit SIZE_TOL),
// triangles and file size against the kit budget, the fits rows a hand prop needs, the sheet's look measures, and the blind
// read: judges see the reference frame and the style frame (the asset beside a figure in the shot's light) and score
// closeness; --judge N runs N fresh headless reviewers (tools/review/claude_headless.mjs), --blind reads earlier reads.
// A check with nothing to read is UNMEASURED, never a pass; the verdict is PASS only when every check passed.
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, KIT, readJson } from './lib.mjs';
import { ADDED, acceptedId } from './pantry.mjs';
import { validateSpec } from './spec.mjs';

// ---- glTF: bounds (Y up, metres) and triangles, from the file alone
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function trs(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
export function readGltf(file) {
  let J, bytes = fs.statSync(file).size;
  if (file.endsWith('.glb')) { const b = fs.readFileSync(file), len = b.readUInt32LE(12); J = JSON.parse(b.subarray(20, 20 + len).toString('utf8')); }
  else { J = readJson(file); for (const x of [...(J.buffers || []), ...(J.images || [])]) if (x.uri && !x.uri.startsWith('data:')) { const f = path.resolve(path.dirname(file), decodeURIComponent(x.uri)); if (fs.existsSync(f)) bytes += fs.statSync(f).size; } }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let tris = 0;
  const walk = (i, M) => { const n = J.nodes[i], W = mul(M, trs(n));
    if (n.mesh != null) for (const p of J.meshes[n.mesh].primitives) {
      const a = J.accessors[p.attributes.POSITION]; tris += (p.indices != null ? J.accessors[p.indices].count : a.count) / 3;
      for (const cx of [a.min[0], a.max[0]]) for (const cy of [a.min[1], a.max[1]]) for (const cz of [a.min[2], a.max[2]]) for (let k = 0; k < 3; k++) {
        const v = W[k] * cx + W[4 + k] * cy + W[8 + k] * cz + W[12 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } }
    for (const c of n.children || []) walk(c, W); };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of (J.scenes?.[J.scene || 0]?.nodes) || J.nodes.map((_, i) => i)) walk(r, I);
  return { size: hi.map((h, k) => +(h - lo[k]).toFixed(4)), height: +(hi[1] - lo[1]).toFixed(4), tris: Math.round(tris), bytes };
}
// the licence row a CC0 pack keeps next to its models (LICENSES.json items[{ id, licence }]), searched up from the asset
function licenceOf(asset) {
  const id = path.basename(asset).replace(/\.(glb|gltf)$/, '');
  for (let d = path.dirname(asset), up = 0; up < 6 && d !== path.dirname(d); d = path.dirname(d), up++) {
    const f = path.join(d, 'LICENSES.json'); if (!fs.existsSync(f)) continue;
    const rows = (readJson(f).items || []).filter(i => i.id === id), row = rows[0];   // the file's own id only: a near name or its folder is another asset
    if (rows.length > 1 && new Set(rows.map(r => r.licence)).size > 1) return { conflict: rows.map(r => r.licence), from: path.relative(ROOT, f) };
    if (row && !row.licence) return null;
    if (row) return { licence: row.licence, source: row.source_url, from: path.relative(ROOT, f) };
  }
  return null;
}

async function judge(spec, specDir, frame, n) {
  const { claudeJson } = await import('../tools/review/claude_headless.mjs');
  const img = f => ({ type: 'image', source: { type: 'base64', media_type: /\.png$/i.test(f) ? 'image/png' : 'image/jpeg', data: fs.readFileSync(f).toString('base64') } });
  const ref = path.resolve(path.dirname(path.dirname(specDir)), spec.acceptance.blind.refs[0]);   // refs are relative to the film folder, the sheet sits in specs/
  const sys = 'You compare two frames of animation. Answer with one JSON object only: {"score": <1-10>, "why": "<one sentence>"}.';
  const reads = [];
  for (let i = 0; i < n; i++) {
    const r = await claudeJson([{ type: 'text', text: 'Image R:' }, img(ref), { type: 'text', text: 'Image X:' }, img(frame),
      { type: 'text', text: `${spec.acceptance.blind.question} Look at the ${spec.name} above all. 10 = the same film, 1 = nothing alike.` }], sys);
    reads.push({ judge: i + 1, score: Number(r.score), why: r.why, ref: path.relative(ROOT, ref) });
  }
  return { reads };
}

export async function accept(specFile, o = {}) {
  const spec = readJson(specFile), A = spec.acceptance, checks = [];
  const add = (name, state, value, want) => checks.push({ name, state, value, want });
  const asset = o.asset && path.resolve(o.asset);
  if (!asset || !fs.existsSync(asset)) add('asset', 'UNMEASURED', o.asset || null, 'a built or found file');
  const G = asset && fs.existsSync(asset) && /\.(glb|gltf)$/.test(asset) ? readGltf(asset) : null;
  // the sheet itself: an incomplete sheet never accepts anything
  const filmDir = path.dirname(path.dirname(specFile)), bad = validateSpec(spec, filmDir);
  if (bad.length) add('spec', 'FAIL', bad, 'a complete spec sheet (spec.mjs validateSpec)');
  // licence: the asset's own recorded row wins; a flag that disagrees with it is a FAIL; 'own' only for a file the film made
  const row = asset ? licenceOf(asset) : null;
  if (row?.conflict) add('licence', 'FAIL', row, 'one licence per asset');
  else if (row && o.licence && o.licence !== row.licence) add('licence', 'FAIL', { flag: o.licence, row }, 'the flag agrees with the recorded row');
  else {
    const lic = row || (o.licence ? { licence: o.licence, from: '--licence' } : null);
    const inFilm = asset && !path.relative(filmDir, asset).startsWith('..');
    if (!lic) add('licence', 'UNMEASURED', null, spec.licence);
    else if (lic.licence === 'own' && !inFilm) add('licence', 'UNMEASURED', lic, "'own' only for a file inside the film folder");
    else add('licence', spec.licence.includes(lic.licence) ? 'PASS' : 'FAIL', lic, spec.licence);
  }
  // height and budget
  if (!A.height) add('height', 'UNMEASURED', null, 'a real height on the sheet');
  else { if (!G) add('height', 'UNMEASURED', null, A.height.pass); else { const cm = G.height * 100; add('height', cm >= A.height.pass[0] && cm <= A.height.pass[1] ? 'PASS' : 'FAIL', +cm.toFixed(1), A.height.pass); } }
  if (!spec.budget) add('budget', 'UNMEASURED', null, 'a load budget on the sheet');
  else {
    if (!G) add('budget', 'UNMEASURED', null, spec.budget);
    else { add('triangles', G.tris <= spec.budget.tris ? 'PASS' : 'FAIL', G.tris, `<= ${spec.budget.tris} (${spec.budget.class})`); add('file', G.bytes <= spec.budget.fileKB * 1024 ? 'PASS' : 'FAIL', `${(G.bytes / 1024).toFixed(0)} KB`, `<= ${spec.budget.fileKB} KB`); }
  }
  // a hand prop needs its own fits rows
  if (A.fits) { const name = o.fitsName || path.basename(asset || '').replace(/\.(glb|gltf)$/, ''); const rows = readJson(path.join(KIT, 'kit/compat.json')).rows.filter(r => r.kind === 'hand' && r.pair.split('|')[1] === name);
    add('fits', !rows.length ? 'UNMEASURED' : rows.every(r => ['pass', 'accepted'].includes(r.verdict)) ? 'PASS' : 'FAIL', rows.map(r => `${r.pair} ${r.verdict}`), A.fits.need); }
  // look measures the sheet asks for: read from --measures, never invented
  const M = o.measures ? readJson(o.measures) : {};
  for (const m of A.measures || []) { const v = M[m.name], [op, lim] = m.pass.split(' '); add(m.name, typeof v !== 'number' || !Number.isFinite(v) ? 'UNMEASURED' : (op === '<=' ? v <= +lim : v >= +lim) ? 'PASS' : 'FAIL', v ?? null, m.pass); }
  // style frame and blind read
  const frame = o.frame && path.resolve(o.frame);
  if (!frame || !fs.existsSync(frame)) add('styleFrame', 'UNMEASURED', o.frame || null, A.styleFrame.frame);
  else add('styleFrame', 'PASS', path.relative(ROOT, frame), A.styleFrame.frame);
  let blind = o.blind ? readJson(o.blind) : null;
  if (!blind && o.judge > 0 && frame && fs.existsSync(frame)) blind = await judge(spec, specFile, frame, o.judge);
  const scores = (blind?.reads || []).map(r => r.score).filter(x => Number.isFinite(x) && x >= 1 && x <= 10);   // a read is 1-10
  if (!(A.blind.judges >= 1) || scores.length < A.blind.judges) add('blind', 'UNMEASURED', scores, `${A.blind.judges} reads`);
  else { const mean = scores.reduce((t, x) => t + x, 0) / scores.length; add('blind', mean >= A.blind.target && Math.min(...scores) >= A.blind.target - 2 ? 'PASS' : 'FAIL', +mean.toFixed(2), A.blind.rule); }
  const state = checks.some(c => c.state === 'FAIL') ? 'FAIL' : checks.some(c => c.state === 'UNMEASURED') ? 'UNMEASURED' : checks.length ? 'PASS' : 'UNMEASURED';
  const verdict = { spec: path.relative(ROOT, specFile), asset: asset && path.relative(ROOT, asset), gltf: G, state, checks, reads: blind?.reads || [], at: new Date().toISOString() };
  fs.writeFileSync(specFile.replace(/\.json$/, '.verdict.json'), JSON.stringify(verdict, null, 1));   // the latest run
  if (state === 'PASS') {   // the pantry only grows: one row per accepted asset, its PASS verdict kept in its own file, never rewritten
    const id = acceptedId(verdict.spec, verdict.asset), keep = specFile.replace(/\.json$/, `.${path.basename(asset)}.accepted.json`);
    if (!fs.existsSync(keep)) fs.writeFileSync(keep, JSON.stringify(verdict, null, 1));
    const pf = o.pantry || ADDED, P = fs.existsSync(pf) ? readJson(pf) : { about: 'Assets that passed stations/accept.mjs; breakdown.mjs reads them as the pantry. Import the file into assets/props with tools/run/import_props.py.', items: [] };
    if (!P.items.some(i => i.id === id)) P.items.push({ id, name: spec.name, accepted: path.relative(ROOT, keep), file: verdict.asset, import: 'pending' });
    fs.writeFileSync(pf, JSON.stringify(P, null, 1) + '\n');
  }
  return verdict;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(`--${k}`); return i > 0 ? a[i + 1] : undefined; };
  if (!a[0] || !fs.existsSync(a[0])) { console.error('usage: accept.mjs <spec.json> --asset <glb|gltf> --frame <img> [--blind f | --judge 3] [--licence l] [--measures f] [--pantry f]'); process.exit(2); }
  const V = await accept(path.resolve(a[0]), { asset: opt('asset'), frame: opt('frame'), blind: opt('blind'), judge: +opt('judge') || 0, licence: opt('licence'), measures: opt('measures'), pantry: opt('pantry'), fitsName: opt('fits-name') });
  for (const c of V.checks) console.log(`  ${c.state.padEnd(10)} ${c.name.padEnd(11)} ${JSON.stringify(c.value)}  want ${JSON.stringify(c.want)}`);
  for (const r of V.reads) console.log(`  read ${r.judge}: ${r.score} ${r.why || ''}`);
  console.log(`${V.state}: ${path.basename(a[0])}${V.state === 'PASS' ? ' -> joined the pantry' : ''}`);
  process.exit({ PASS: 0, FAIL: 1, UNMEASURED: 2 }[V.state]);
}
