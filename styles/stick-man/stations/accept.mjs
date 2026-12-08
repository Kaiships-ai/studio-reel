// Station 5 acceptance (STANDARD.md §5 "Asset acceptance"): run a spec sheet's acceptance test on a built or found asset.
//   node styles/stick-man/stations/accept.mjs films/<name>/specs/<id>.json --asset <file> --frame <style frame> --dailies <dir>
//        [--reads <reads.json> | --judge 3] [--look <reads.json> | --look-anchors <passed.jpg>,<worse.jpg>]
//        [--source <kit file it was exported from>] [--measures <json>] [--pantry <json>]
//   node styles/stick-man/stations/accept.mjs <spec.json> --built <place/slug> --frame ... --dailies ...   (a code-built prop)
//   node styles/stick-man/stations/accept.mjs <spec.json> --set <slug> --frame ... --dailies ...   (a set made for a place:
//        kit/sets/places/<slug>.js is the asset and its source, so an edit to it is a new version; places.mjs setFaults first;
//        its licence is measured from <dailies>/requests.json, setdailies.mjs's log of the set built alone)
//   -> <spec>.verdict.json; exit 0 PASS (kept in stations/accepted/, a pantry row added), 1 FAIL, 2 UNMEASURED
// A code-built prop (kit/props/built.js BUILT) has no file: it is measured from the kit's own build (lib/propmeasure.mjs
// readBuilt, as assetdoctor and the catalog test measure it): triangles and real size from its THREE group, its identity
// the sha256 of its drawn geometry, written as <slug>.built.json beside the sheet (the asset kept). The file-size check is
// N/A for it: the kit loads it from code, never from an export (sp-experiment 02/12: exported .glb files carried the
// painted canvases as PNG and 4 of 15 went over 400 KB, bytes the film never loads). Its licence is 'own' only when every
// map it paints is a canvas drawn by the kit (no picture loaded from outside).
// Checks: licence (a LICENSES.json row naming the file's sha256), real height against the sheet's cm (kit SIZE_TOL),
// triangles and file size against the kit budget, the fits rows measured on this file, the sheet's look measures, the
// style frame and dailies stills (real pictures), the main colour against the sheet's box on the reference (judge.mjs),
// and the RIGHT OBJECT checklist (judge.mjs): distinct judges see a reference and our dailies (or the style frame) and answer
// object, colour, pattern, size and era yes/no after the evidence they saw, each read naming both pictures by sha256;
// --judge N runs N fresh headless reviewers, --reads reads earlier reads. FITS THE LOOK (pairwise against our own anchors,
// both orders) is advisory: it is recorded in the verdict and never fails it.
// A check with nothing to read is UNMEASURED, never a pass; N/A only where the sheet says why (a set has no height);
// the verdict is PASS only when every check passed. Not a sheet ({}, not JSON) is UNMEASURED (exit 2).
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { ROOT, KIT, sha256, imageSize } from './lib.mjs'; import { readRecord, parseRecord, valueOr } from '../tools/gates/lib/readrecord.mjs';
import { ADDED, STORE, acceptedId, countReads } from './pantry.mjs';
export { STORE };
import { validateSpec, SIZED, licensed } from './spec.mjs';
import { askObject, objectVerdict, colourCheck, askPair, lookVerdict, pairOutcome, sizeCheck } from './judge.mjs';
import { setFile, setFaults, requestFaults } from './places.mjs';



// ---- glTF: bounds (Y up, metres) and triangles, from the file alone
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function trs(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
export function readGltf(file) {
  let J, bytes = fs.statSync(file).size; const missing = [], external = [];
  if (file.endsWith('.glb')) { const b = fs.readFileSync(file), len = b.readUInt32LE(12); J = parseRecord(b.subarray(20, 20 + len).toString('utf8'), 'object'); }
  else J = readRecord(file, 'object');
  if (!J.ok) throw new Error(J.why); J = J.value;
  // every buffer or image the file names outside itself counts toward its size; one that is not there is a broken asset
  for (const x of [...(J.buffers || []), ...(J.images || [])]) if (x.uri && !x.uri.startsWith('data:')) {
    const f = path.resolve(path.dirname(file), decodeURIComponent(x.uri)); external.push(x.uri); if (fs.existsSync(f)) bytes += fs.statSync(f).size; else missing.push(x.uri); }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let tris = 0;
  const walk = (i, M) => { const n = J.nodes[i], W = mul(M, trs(n));
    if (n.mesh != null) for (const p of J.meshes[n.mesh].primitives) {
      // triangles by primitive mode: 4 list n/3, 5 strip and 6 fan n-2, 0-3 points and lines none
      const a = J.accessors[p.attributes.POSITION], k = p.indices != null ? J.accessors[p.indices].count : a.count, mode = p.mode ?? 4;
      tris += mode === 4 ? k / 3 : mode === 5 || mode === 6 ? Math.max(0, k - 2) : 0;
      for (const cx of [a.min[0], a.max[0]]) for (const cy of [a.min[1], a.max[1]]) for (const cz of [a.min[2], a.max[2]]) for (let k = 0; k < 3; k++) {
        const v = W[k] * cx + W[4 + k] * cy + W[8 + k] * cz + W[12 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } }
    for (const c of n.children || []) walk(c, W); };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of (J.scenes?.[J.scene || 0]?.nodes) || J.nodes.map((_, i) => i)) walk(r, I);
  return { size: hi.map((h, k) => +(h - lo[k]).toFixed(4)), height: +(hi[1] - lo[1]).toFixed(4), tris: Math.round(tris), bytes, missing, external };
}
// a code-built prop measured from the kit build: { G (as readGltf: size [x, up, depth] m, height, tris, bytes null), file
// (<slug>.built.json written in dir), maps: every map a kit canvas } or { error }
export async function builtAsset(name, dir) {
  const { readBuilt } = await import('../tools/gates/lib/propmeasure.mjs'), { BUILT, builtGroup } = await import('#kit/props/built.js');
  if (!Object.hasOwn(BUILT, name)) return { error: `${name} is not a code-built prop (kit/props/built.js BUILT)` };
  const m = readBuilt(name), r = v => Math.round(v * 1e5) / 1e5;
  const geometry = createHash('sha256').update(JSON.stringify(m.list.map(t => [t.v.map(p => p.map(r)), t.c && t.c.map(r), t.map]))).digest('hex');
  let outside = 0; builtGroup(name).traverse(o => { for (const mt of [].concat(o.material || [])) for (const k of Object.keys(mt)) if (mt[k]?.isTexture && typeof mt[k].image?.getContext !== 'function') outside++; });
  const size = [m.hi[0] - m.lo[0], m.hi[2] - m.lo[2], m.hi[1] - m.lo[1]].map(x => +x.toFixed(4));
  const G = { size, height: size[1], tris: Math.round(m.tris), bytes: null, missing: [], external: [], built: name, geometry };
  const file = path.join(dir, `${path.basename(name)}.built.json`);
  fs.writeFileSync(file, JSON.stringify({ built: name, from: 'kit/props/built.js BUILT, measured by lib/propmeasure.mjs readBuilt', tris: G.tris, size, geometry, outsideMaps: outside }, null, 1) + '\n');
  return { G, file, outside };
}
// the licence row a pack keeps next to its models (LICENSES.json items[{ id, sha256, licence, source_url }]), searched up
// from the asset. A row is the asset's only when it names the file's sha256: a name, a near name or a folder is another file.
function licenceOf(asset, sha) {
  let unbound = null;
  for (let d = path.dirname(asset), up = 0; up < 6 && d !== path.dirname(d); d = path.dirname(d), up++) {
    const f = path.join(d, 'LICENSES.json'); if (!fs.existsSync(f)) continue;
    const items = readRecord(f, 'object').value?.items;
    if (!Array.isArray(items)) { unbound ??= { from: path.relative(ROOT, f), why: 'LICENSES.json is not { items: [...] }' }; continue; }
    const rows = items.filter(i => i?.sha256 === sha), from = path.relative(ROOT, f);
    if (!rows.length) { if (items.some(i => i?.id === path.basename(asset).replace(/\.(glb|gltf)$/, ''))) unbound ??= { from, why: 'a row names the file but not its sha256' }; continue; }
    if (new Set(rows.map(r => r.licence)).size > 1) return { conflict: rows.map(r => r.licence), from };
    if (!rows[0].licence) return { unbound: { from, why: 'the row has no licence' } };
    return { licence: rows[0].licence, sha256: sha, source: rows[0].source_url || rows[0].source || null, author: rows[0].author || null, from };
  }
  return unbound ? { unbound } : null;
}

function setLicence(SET, sha, dailies) {
  if (SET.faults.length) return null;
  const f = dailies && path.join(path.resolve(dailies), 'requests.json');
  if (!f || !fs.existsSync(f)) return { unbound: { why: 'no requests.json in the dailies: setdailies.mjs measures the set\'s build' } };
  const log = readRecord(f, 'object').value;
  if (!log) return { unbound: { why: 'requests.json cannot be read' } };
  if (log.sha256 !== sha) return { unbound: { why: 'requests.json was measured on another version of the set', log: log.sha256 || null } };
  const R = requestFaults(log, SET.file), base = { licence: 'own', sha256: sha, source: rel(SET.file), author: null, props: R.props,
    from: `measured: ${log.requests.length} requests while the set was built alone (setdailies.mjs probeSet), and its text (places.mjs setFaults)` };
  return R.faults.length ? { ...base, requests: R.faults } : base;
}

const IMG = /\.(jpe?g|png)$/i;
export const CLOSE = /(^|\/)close\.(jpe?g|png)$/i;   // the dailies close-up (dailies.mjs close.jpg)
const rel = f => path.relative(ROOT, f);
const pic = f => { const s = fs.existsSync(f) && imageSize(f); return s && s.w >= 64 && s.h >= 64 ? s : null; };
export async function accept(specFile, o = {}) {
  const checks = [], add = (name, state, value, want) => checks.push({ name, state, value, want });
  const spec = readRecord(specFile).value ?? null;
  const latest = specFile.replace(/\.json$/, '.verdict.json');
  if (!spec?.acceptance?.object || !spec.name || !spec.cat) {   // not a spec sheet ({}, a list, a half file): nothing to measure against
    const V = { spec: rel(specFile), state: 'UNMEASURED', checks: [{ name: 'spec', state: 'UNMEASURED', value: null, want: 'a spec sheet from spec.mjs' }], reads: [], at: new Date().toISOString() };
    fs.writeFileSync(latest, JSON.stringify(V, null, 1)); return V;
  }
  const A = spec.acceptance, filmDir = path.dirname(path.dirname(specFile)), sized = SIZED.has(spec.cat);
  const B = o.built ? await builtAsset(o.built, path.dirname(specFile)) : null;
  if (B?.error) add('asset', 'FAIL', B.error, 'a code-built prop the kit builds');
  const SET = o.set ? { file: setFile(o.set), faults: setFaults(setFile(o.set)) } : null;
  if (SET?.faults.length) add('asset', 'FAIL', SET.faults, 'a set module on its contract (places.mjs setFaults)');
  if (SET) o = { ...o, source: SET.file };
  const asset = B?.file || SET?.file || (o.asset && path.resolve(o.asset)), there = !!asset && fs.existsSync(asset) && fs.statSync(asset).isFile();
  const assetSha = there ? sha256(asset) : null;
  if (!there && !B?.error) add('asset', 'UNMEASURED', o.asset || null, 'a built or found file');
  let G = B?.G || null; if (!B && there && /\.(glb|gltf)$/.test(asset)) { try { G = readGltf(asset); } catch (e) { add('asset', 'FAIL', String(e.message).slice(0, 120), 'a readable glTF'); } }
  if (G?.missing.length) add('asset', 'FAIL', G.missing, 'every buffer and image the file names');
  else if (G?.external.length) add('asset', 'FAIL', G.external, 'one file: a .glb or a .gltf with its data embedded, so the kept copy is the whole asset');
  // the sheet itself: an incomplete sheet never accepts anything
  const bad = validateSpec(spec, filmDir);
  if (bad.length) add('spec', 'FAIL', bad, 'a complete spec sheet (spec.mjs validateSpec)');
  // licence: only a recorded row that names the file's sha256; a flag never stands alone, and one against the row fails
  // a code-built prop: the kit's own code, 'own' when it paints every map itself; a map from outside has no row to read
  const row = B?.G ? (B.outside ? null : { licence: 'own', sha256: assetSha, source: 'kit/props/built.js', author: null, from: 'code-built: every map a kit canvas' })
    : SET && there ? setLicence(SET, assetSha, o.dailies)
    : there ? licenceOf(asset, assetSha) : null;
  if (B?.G && B.outside) add('licence', 'UNMEASURED', { maps: B.outside, why: 'a map not drawn on a kit canvas' }, 'a code-built prop paints its own maps');
  else if (row?.requests) add('licence', 'FAIL', row, 'the set loads only three, its own kit modules and licensed catalog props');
  else if (row?.props?.some(p => !licensed(spec.licence, p.licence))) add('licence', 'FAIL', row, spec.licence);
  else if (row?.conflict) add('licence', 'FAIL', row, 'one licence per asset');
  else if (row?.licence && o.licence && o.licence !== row.licence) add('licence', 'FAIL', { flag: o.licence, row }, 'the flag agrees with the recorded row');
  else if (!row?.licence) add('licence', 'UNMEASURED', row?.unbound || (o.licence ? { flag: o.licence, why: 'a flag is not a record' } : null), 'a LICENSES.json row with the file\'s sha256');
  else {
    const inFilm = !path.relative(filmDir, asset).startsWith('..');
    if (row.licence === 'own' && !inFilm && !B && !SET) add('licence', 'UNMEASURED', row, "'own' only for a file inside the film folder or a code-built kit prop");
    else add('licence', licensed(spec.licence, row.licence) ? 'PASS' : 'FAIL', row, spec.licence);
  }
  // height and budget: a set or a far piece has none (the sheet says why); a sized piece without them is unmeasured
  const none = !sized || spec.size?.applies === false;
  if (!A.height) add('height', none && spec.size?.applies === false ? 'N/A' : 'UNMEASURED', null, spec.size?.why || 'a real height on the sheet');
  else if (!G) add('height', 'UNMEASURED', null, A.height.pass);
  // height, and for a flat piece (its height is its thickness, blind to a rug at half size) the narrower side: judge.mjs sizeCheck
  if (G) for (const c of sizeCheck(spec, G)) if (c.name === 'height' || c.name === 'width') add(c.name, c.state, c.value, c.want);
  if (!spec.budget) add('budget', !sized ? 'N/A' : 'UNMEASURED', null, !sized ? `a ${spec.cat} has no load budget` : 'a load budget on the sheet');
  else if (!G) add('budget', 'UNMEASURED', null, spec.budget);
  else { add('triangles', G.tris <= spec.budget.tris ? 'PASS' : 'FAIL', G.tris, `<= ${spec.budget.tris}`); 
    if (G.built) add('file', 'N/A', null, 'a code-built prop: the kit loads it from code, no file');
    else add('file', G.bytes <= spec.budget.fileKB * 1024 ? 'PASS' : 'FAIL', `${(G.bytes / 1024).toFixed(0)} KB`, `<= ${spec.budget.fileKB} KB`); }
  // a hand prop needs its own fits rows: rows measured on this very file (its sha256), never on a namesake
  if (A.fits) {
    const name = o.fitsName || path.basename(asset || '').replace(/\.(glb|gltf|built\.json)$/, ''), all = (o.compat || readRecord(path.join(KIT, 'kit/compat.json'), v => Array.isArray(v?.rows) || 'no rows list').value?.rows || []).filter(r => r.kind === 'hand' && r.pair.split('|')[1] === name);
    const rows = all.filter(r => assetSha && r.sha256 === assetSha);
    add('fits', !rows.length ? 'UNMEASURED' : rows.every(r => ['pass', 'accepted'].includes(r.verdict)) ? 'PASS' : 'FAIL',
      rows.length ? rows.map(r => `${r.pair} ${r.verdict}`) : all.length ? `${all.length} rows for '${name}', none measured on this file` : null, A.fits.need);
  }
  // look measures the sheet asks for: read from --measures, never invented
  const M = o.measures ? valueOr(readRecord(o.measures, 'object'), {}) : {};
  for (const m of A.measures || []) { const v = M[m.name], [op, lim] = m.pass.split(' '); add(m.name, typeof v !== 'number' || !Number.isFinite(v) ? 'UNMEASURED' : (op === '<=' ? v <= +lim : v >= +lim) ? 'PASS' : 'FAIL', v ?? null, m.pass); }
  // style frame: a real picture
  const frame = o.frame && path.resolve(o.frame), fsz = frame && pic(frame);
  if (!frame || !fs.existsSync(frame)) add('styleFrame', 'UNMEASURED', o.frame || null, A.styleFrame.frame);
  else add('styleFrame', fsz ? 'PASS' : 'FAIL', fsz ? { file: rel(frame), w: fsz.w, h: fsz.h } : rel(frame), 'a PNG or JPEG picture');
  // dailies: the asset rendered in a shot (tools/run/dailies.mjs out folder: stills, and assetdoctor's doctor.json)
  const D = o.dailies && path.resolve(o.dailies), dfr = D && fs.existsSync(D) ? fs.readdirSync(D).filter(f => IMG.test(f)).sort().map(f => path.join(D, f)) : [];
  const doctor = D && fs.existsSync(path.join(D, 'doctor.json')) ? valueOr(readRecord(path.join(D, 'doctor.json'), 'object'), { state: 'unreadable' }) : null;
  if (!dfr.length) add('dailies', 'UNMEASURED', o.dailies || null, 'stills of the asset in a shot');
  else if (dfr.some(f => !pic(f))) add('dailies', 'FAIL', dfr.filter(f => !pic(f)).map(rel), 'every still a PNG or JPEG picture');
  else if (doctor && doctor.state !== 'PASS') add('dailies', 'FAIL', `assetdoctor ${doctor.state}`, 'assetdoctor PASS on the dailies');
  else add('dailies', 'PASS', `${dfr.length} stills${doctor ? ', assetdoctor PASS' : ''}`, 'stills of the asset in a shot');
  // the object image: the dailies strip (or the first still), else the style frame; the reference: the sheet's first that exists
  const refs = (A.object.refs || []).map(r => path.resolve(filmDir, r)).filter(f => fs.existsSync(f)).map(f => ({ path: f, file: rel(f), sha256: sha256(f) }));
  // the dailies close-up (dailies.mjs close.jpg): the asset alone, framed to its size; colour and the object questions read
  // it, the size question the wide strip beside the figures
  // the wide picture is never the close-up: with only a close-up in the dailies, the style frame (figures beside it) is
  const isClose = f => CLOSE.test(f), wides = dfr.filter(f => !isClose(f));
  const seen = wides.find(f => /strip\.(jpe?g|png)$/i.test(f)) || wides[0] || (fsz ? frame : null);
  const close = seen ? dfr.find(isClose) || null : null;
  // with a close-up, a read counts only when its object questions were read on the close-up and its size on this wide one
  const seenShas = close ? new Set([sha256(close)]) : new Set([...dfr, ...(fsz ? [frame] : [])].map(sha256)), wideSha = close ? sha256(seen) : null;
  if (A.object.colourBox && refs.length && seen) { const c = colourCheck(refs[0].path, A.object.colourBox, close || seen); add('colour', c.state, c.value, c.want); }
  // a reads file is data: unreadable, or not { reads: [...] }, reads as no reads (UNMEASURED), never a crash
  let got = null; if (o.reads) { got = valueOr(readRecord(o.reads), {}); if (!Array.isArray(got?.reads)) got = { reads: [] }; }
  if (!got && o.judge > 0 && seen && refs.length) got = { reads: await askObject(spec, refs[0].path, seen, o.judge, undefined, close) };
  const counted = countReads(got?.reads, seenShas, new Set(refs.map(r => r.sha256)), wideSha), O = objectVerdict(counted, A.object.judges);
  add('object', !(A.object.judges >= 1) ? 'UNMEASURED' : O.state, { reads: counted.length, questions: O.questions, advisory: O.advisory || [] }, A.object.rule);
  // fits the look: advisory, pairwise against our own anchors in both orders; recorded, never a fail
  let look = null; if (o.look) { look = valueOr(readRecord(o.look), {}); }
  const anchors = Array.isArray(o.lookAnchors) && o.lookAnchors.length === 2 && o.lookAnchors.every(f => f && fs.existsSync(f)) ? o.lookAnchors : null;
  if (!look && o.judge > 0 && anchors && seen) look = { vsPass: await askPair(seen, anchors[0]), vsWorse: await askPair(seen, anchors[1]) };
  // advisory input never decides the verdict: a malformed look file reads as no votes
  const votes = k => (Array.isArray(look?.[k]) ? look[k] : []).map(r => r?.vote).filter(v => ['candidate', 'anchor', 'same'].includes(v));
  const advisory = look ? { look: { state: lookVerdict(votes('vsPass'), votes('vsWorse')), vsPass: pairOutcome(votes('vsPass')), vsWorse: pairOutcome(votes('vsWorse')), reads: look } } : null;
  const state = checks.some(c => c.state === 'FAIL') ? 'FAIL' : checks.some(c => c.state === 'UNMEASURED') ? 'UNMEASURED' : checks.some(c => c.state === 'PASS') ? 'PASS' : 'UNMEASURED';
  const verdict = { v: 2, spec: rel(specFile), specSha256: sha256(specFile), asset: there ? { file: rel(asset), sha256: assetSha, ...(G?.built ? { built: G.built } : {}), ...(SET ? { set: o.set } : {}) } : null, gltf: G, state, checks, reads: (got?.reads || []).filter(r => r && typeof r === 'object'), advisory, at: new Date().toISOString() };
  fs.writeFileSync(latest, JSON.stringify(verdict, null, 1));   // the latest run, beside the sheet
  if (state === 'PASS') Object.assign(verdict, keep(verdict, { spec, specFile, asset, frame, dfr, doctor: doctor && path.join(D, 'doctor.json'), requests: SET && path.join(D, 'requests.json'), refs, counted, o }));
  return verdict;
}

// A PASS is kept as evidence in git: stations/accepted/<film>/<sheet>/<asset>/v<n>/ holds the asset, the sheet, the style
// frame, the dailies stills, the references the judges saw and verdict.json naming each by sha256. A kept version is never
// edited: a changed asset, sheet or source is a new version, and the pantry gains a row for it (the old row stays).
function keep(V, { spec, specFile, asset, frame, dfr, doctor, requests, refs, counted, o }) {
  const store = o.store || STORE, film = path.basename(path.dirname(path.dirname(specFile))), sheet = path.basename(specFile, '.json'), base = path.basename(asset);
  const top = path.join(store, film, sheet, base), source = o.source && path.resolve(o.source);
  const srcSha = source && fs.existsSync(source) ? sha256(source) : null;
  const vs = fs.existsSync(top) ? fs.readdirSync(top).filter(d => /^v\d+$/.test(d)).map(d => +d.slice(1)).sort((a, b) => a - b) : [];
  const same = vs.find(n => { try { const K = readRecord(path.join(top, `v${n}`, 'verdict.json'), 'object').value; return K.asset.sha256 === V.asset.sha256 && K.specCopy.sha256 === V.specSha256 && (K.source?.sha256 || null) === srcSha
      && JSON.stringify(K.checks.find(c => c.name === 'licence')?.value) === JSON.stringify(V.checks.find(c => c.name === 'licence')?.value); } catch { return false; } });
  const n = same ?? (vs.at(-1) || 0) + 1, dir = path.join(top, `v${n}`), id = acceptedId(film, sheet, base, n);
  if (same == null) {
    const put = (from, to) => { const f = path.join(dir, to); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(from, f); return { file: rel(f), sha256: sha256(f) }; };
    const K = { v: 2, id, state: 'PASS', film, sheet, specCopy: put(specFile, 'spec.json'), asset: { ...put(asset, `asset/${base}`), ...(V.asset.built ? { built: V.asset.built } : {}), ...(V.asset.set ? { set: V.asset.set } : {}) },
      source: srcSha ? { file: rel(source), sha256: srcSha } : null, styleFrame: put(frame, `frame${path.extname(frame).toLowerCase()}`),
      dailies: dfr.map(f => put(f, `dailies/${path.basename(f)}`)), doctor: doctor ? put(doctor, 'dailies/doctor.json') : null, ...(requests ? { requests: put(requests, 'requests.json') } : {}),
      refs: refs.filter(r => counted.some(x => x.refSha256 === r.sha256)).map(r => put(r.path, `refs/${path.basename(r.path)}`)), gltf: V.gltf, checks: V.checks,
      reads: counted.map(({ judge, answers, evidence, refSha256, frameSha256, wideSha256 }) => ({ judge, answers, evidence, refSha256, frameSha256, ...(wideSha256 ? { wideSha256 } : {}) })), advisory: V.advisory, at: V.at };
    fs.writeFileSync(path.join(dir, 'verdict.json'), JSON.stringify(K, null, 1) + '\n');
  }
  const vf = path.join(dir, 'verdict.json'), pf = o.pantry || ADDED;
  const got = fs.existsSync(pf) ? readRecord(pf, v => Array.isArray(v?.items) || 'no items list') : { ok: true, value: { about: 'Assets that passed stations/accept.mjs; breakdown.mjs reads them as the pantry. Rows are only added.', items: [] } };
  if (!got.ok) return { id, kept: rel(vf), pantry: `not added: ${got.why}` };
  const P = { ...got.value, items: got.value.items.filter(i => i && typeof i === 'object') };
  if (!P.items.some(i => i.id === id)) {
    P.items.push({ id, name: spec.name, cat: spec.cat, era: spec.era, accepted: rel(vf), sha256: sha256(vf), file: readRecord(vf, 'object').value?.asset?.file ?? null, import: 'pending' });
    fs.writeFileSync(pf, JSON.stringify(P, null, 1) + '\n');
  }
  return { id, kept: rel(vf) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(`--${k}`); return i > 0 ? a[i + 1] : undefined; };
  if (!a[0] || !fs.existsSync(a[0])) { console.error('usage: accept.mjs <spec.json> (--asset <glb|gltf> | --built <place/slug>) --frame <img> --dailies <dir> [--reads f | --judge 3] [--look f | --look-anchors a,b] [--source <kit file>] [--licence l] [--measures f] [--pantry f] [--store dir]'); process.exit(2); }
  const V = await accept(path.resolve(a[0]), { asset: opt('asset'), frame: opt('frame'), dailies: opt('dailies'), reads: opt('reads'), look: opt('look'), lookAnchors: opt('look-anchors')?.split(','), judge: +opt('judge') || 0, licence: opt('licence'), measures: opt('measures'),
    pantry: opt('pantry'), store: opt('store'), source: opt('source'), fitsName: opt('fits-name'), built: opt('built'), set: opt('set') });
  for (const c of V.checks) console.log(`  ${c.state.padEnd(10)} ${c.name.padEnd(11)} ${JSON.stringify(c.value)}  want ${JSON.stringify(c.want)}`);
  for (const r of V.reads) console.log(`  read ${r?.judge}: ${r?.answers && typeof r.answers === 'object' ? Object.entries(r.answers).map(([q, a]) => `${q} ${a}`).join(', ') : 'no answer'}`);
  if (V.advisory?.look) console.log(`  ADVISORY   look        ${V.advisory.look.state} (vs passed: ${V.advisory.look.vsPass}, vs worse: ${V.advisory.look.vsWorse})`);
  console.log(`${V.state}: ${path.basename(a[0])}${V.state === 'PASS' ? ` -> ${V.id} (${V.kept})` : ''}`);
  process.exit({ PASS: 0, FAIL: 1, UNMEASURED: 2 }[V.state]);
}
