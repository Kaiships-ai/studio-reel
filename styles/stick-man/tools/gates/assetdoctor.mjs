// assetdoctor: every machine condition a kit set prop is held to, run on one prop by one command, each read from the
// code that already holds the catalog to it (never a copy, never a looser number): the tests
// test/unit/stick-props-catalog.test.mjs and stick-props-kit.test.mjs judge every prop with the same functions
// (lib/propmeasure.mjs, kit/props/sizes.js, collide.js, parts.js), and on its dailies the gates handgrip.mjs and
// valuegate.mjs. Each condition carries a control: the same prop broken in the one way the condition must catch, which
// must FAIL (`--controls`; test/unit/assetdoctor.test.mjs runs them all).
//   node styles/stick-man/tools/gates/assetdoctor.mjs <place/slug> [--dailies <dir>] [--json 1]
//   node styles/stick-man/tools/gates/assetdoctor.mjs --controls [--json 1]
// --dailies <dir>: rows.jsonl (shot.mjs --dbg rows of the prop's shot) and dailies.mp4 (its render). Without them the
// dailies conditions are UNMEASURED, never PASS. States: PASS, FAIL, UNMEASURED (what it needs is missing), N/A (the
// condition does not apply to this prop, with why). Exit 1 on any FAIL, else 2 on any UNMEASURED, else 0.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { measureProp, nodeGltf, placeAlone, boxFault, PROPS, WHITE, BLACK, BUDGET, TOL } from './lib/propmeasure.mjs';
import { ANY_SIZE, heightClasses, heightRange, poseFault, NEAR_BLACK, BLACK_OK, DARK, FRONT, NO_FRONT, frontFault, frontSigns, propLuma, blackShare, diagonalSplits } from '#kit/props/sizes.js';
import { resolveProp } from '#kit/props/catalog.js';
import { handgrip, gate as handgripGate } from './handgrip.mjs';
import { valuegate, faults, frameValues, W, H, FPS } from './valuegate.mjs';

const LIST = JSON.parse(fs.readFileSync(path.join(PROPS, 'list.json'), 'utf8')).items;
const totalBytes = () => fs.readdirSync(PROPS, { recursive: true }).map(f => path.join(PROPS, f)).filter(f => fs.statSync(f).isFile()).reduce((s, f) => s + fs.statSync(f).size, 0);
const h = r => r.m.hi[2] - r.m.lo[2];
const dims = r => [0, 1, 2].map(k => r.m.hi[k] - r.m.lo[k]);
const NA = why => ({ state: 'N/A', why });
const UN = why => ({ state: 'UNMEASURED', why });
const fail = why => ({ state: 'FAIL', why });
const pass = why => ({ state: 'PASS', why });
const verdict = (bad, ok) => bad ? fail(bad) : pass(ok);

// a prop record: { name, src, m, v, bytes, row, total, boxes, dailies }; each check reads only what it names
export const CONDITIONS = [
  { id: 'catalog', what: 'the name resolves in the catalog', code: 'kit/props/catalog.js resolveProp',
    check: r => { try { resolveProp(r.name); return pass('in the catalog'); } catch (e) { return fail(e.message); } } },
  { id: 'file', what: 'the .glb parses and holds its manifest triangles, bytes and bounds', code: 'lib/propmeasure.mjs readGlb, assets/props/manifest.json',
    check: r => { if (r.src !== 'glb') return NA('code-built: no file');
      if (r.m.tris !== r.v.tris) return fail(`${r.m.tris} triangles, manifest says ${r.v.tris}`);
      if (r.bytes !== r.v.bytes) return fail(`${r.bytes} bytes, manifest says ${r.v.bytes}`);
      for (let k = 0; k < 3; k++) if (!(Math.abs(r.m.lo[k] - r.v.lo[k]) < TOL.bounds && Math.abs(r.m.hi[k] - r.v.hi[k]) < TOL.bounds)) return fail(`bounds ${'xyz'[k]} ${r.m.lo[k].toFixed(3)}..${r.m.hi[k].toFixed(3)} vs manifest ${r.v.lo[k]}..${r.v.hi[k]}`);
      return pass(`${r.m.tris} triangles, ${r.bytes} bytes`); } },
  { id: 'height', what: 'stands at the real height of exactly one kind (PROP_HEIGHT)', code: 'kit/props/sizes.js PROP_HEIGHT',
    check: r => { const cls = heightClasses(r.name); if (cls.length !== 1) return fail(`in ${cls.length} height classes, want 1`);
      const [lo, hi] = heightRange(r.name); return verdict(!(h(r) >= lo && h(r) <= hi) && `${h(r).toFixed(2)} m tall, want ${lo}-${hi} (${cls[0][0]})`, `${h(r).toFixed(2)} m in ${lo}-${hi} (${cls[0][0]})`); } },
  { id: 'height-x2', what: 'twice or half its size falls out of its kind', code: 'kit/props/sizes.js PROP_HEIGHT, ANY_SIZE',
    check: r => { const cls = heightClasses(r.name); if (cls.length !== 1) return UN('no single height class');
      if (cls[0][0] === ANY_SIZE) return NA(`${ANY_SIZE}`); const [lo, hi] = cls[0][2];
      const k = [2, 0.5].find(k => k * h(r) >= lo && k * h(r) <= hi); return verdict(k && `x${k} (${(k * h(r)).toFixed(2)} m) still passes ${lo}-${hi}`, `x2 and x0.5 fall out of ${lo}-${hi}`); } },
  { id: 'pivot', what: 'its pivot on the floor at its bottom centre', code: 'test/unit/stick-props-catalog.test.mjs (real height test)',
    check: r => { if (Math.abs(r.m.lo[2]) > TOL.floor) return fail(`bottom at z ${r.m.lo[2].toFixed(3)}`);
      for (const k of [0, 1]) { const c = (r.m.lo[k] + r.m.hi[k]) / 2, w = r.m.hi[k] - r.m.lo[k]; if (Math.abs(c) > TOL.centre[0] * w + TOL.centre[1]) return fail(`centre ${'xy'[k]} ${c.toFixed(2)} off the pivot`); }
      return pass('on the floor, centred'); } },
  { id: 'pose', what: 'stands the way the real thing does (PROP_POSE)', code: 'kit/props/sizes.js poseFault',
    check: r => verdict(poseFault(r.name, dims(r)), 'upright, front, handle and flat rules hold') },
  { id: 'near-black', what: 'no base colour near black unless the real thing is black', code: 'kit/props/sizes.js NEAR_BLACK, BLACK_OK',
    check: r => { const c = r.m.colours.find(c => Math.max(...c.srgb) <= NEAR_BLACK); return verdict(c && !BLACK_OK[r.name] && `${c.name}: max channel ${Math.max(...c.srgb).toFixed(3)} sRGB`, BLACK_OK[r.name] ? `black by name: ${BLACK_OK[r.name]}` : `no colour at or under ${NEAR_BLACK}`); } },
  { id: 'white-black', what: 'no near-white or black base colour (valuegate blown object / crushed)', code: 'lib/propmeasure.mjs WHITE, BLACK',
    check: r => { for (const c of r.m.colours) { const mx = Math.max(...c.srgb); if (mx > WHITE) return fail(`${c.name}: ${mx.toFixed(3)} sRGB near-white`); if (mx < BLACK) return fail(`${c.name}: ${mx.toFixed(3)} sRGB black`); }
      return pass(`${r.m.colours.length} colours in ${BLACK}-${WHITE}`); } },
  { id: 'dark', what: 'not too dark as a whole (area-weighted luminance)', code: 'kit/props/sizes.js propLuma, DARK.min',
    check: r => { const l = propLuma(r.m.list); if (l == null) return NA('no flat colour to measure (all painted)'); if (DARK.ok[r.name]) return NA(`DARK.ok: ${DARK.ok[r.name]}`);
      return verdict(l < DARK.min && `${l.toFixed(3)} < ${DARK.min}`, `${l.toFixed(3)} >= ${DARK.min}`); } },
  { id: 'black-area', what: 'no large black part (share of its area under DARK.black)', code: 'kit/props/sizes.js blackShare, DARK.area',
    check: r => { if (DARK.ok[r.name]) return NA(`DARK.ok: ${DARK.ok[r.name]}`); const s = blackShare(r.m.list);
      return verdict(s >= DARK.area && `${(100 * s).toFixed(0)} % under ${DARK.black}`, `${(100 * s).toFixed(0)} % under ${DARK.black} (< ${100 * DARK.area} %)`); } },
  { id: 'front', what: 'faces the front (FRONT, measured, and fails turned 180) or says why it has none (NO_FRONT, measured)', code: 'kit/props/sizes.js FRONT, NO_FRONT, frontFault, frontSigns',
    check: r => { const none = Object.entries(NO_FRONT).filter(([, re]) => re.test(r.name)).map(([k]) => k);
      if (!FRONT[r.name] && !none.length) return fail('in neither FRONT nor NO_FRONT');
      if (none.length + (FRONT[r.name] ? 1 : 0) > 1) return fail('in FRONT and NO_FRONT');
      if (FRONT[r.name]) { const f = frontFault(r.name, r.m.list); if (f) return fail(f);
        const turned = r.m.list.map(t => ({ ...t, v: t.v.map(([x, y, z]) => [-x, -y, z]) }));
        return frontFault(r.name, turned) ? pass(`FRONT ${FRONT[r.name][0]}: holds, and fails turned 180`) : fail('the FRONT row also holds turned 180 (it proves nothing)'); }
      if (['round', 'the same both ways'].includes(none[0])) { const s = frontSigns(r.m.list); return verdict(s.length && `NO_FRONT '${none[0]}', but ${s.join('; ')}`, `NO_FRONT '${none[0]}', measured: nothing tells a front`); }
      return NA(`NO_FRONT '${none[0]}'`); } },
  { id: 'diagonal', what: 'no flat panel split along its diagonal in two colours', code: 'kit/props/sizes.js diagonalSplits',
    check: r => { if (r.src !== 'glb') return NA('code-built: the catalog test measures .glb panels only'); const d = diagonalSplits(r.m.list);
      return verdict(d.length && `${d.length} split panels (largest triangle ${(100 * Math.max(...d)).toFixed(1)} % of the prop)`, 'no split panel'); } },
  { id: 'built-size', what: 'a built prop is as big as its declared size (±15 %)', code: 'kit/props/built.js BUILT[name].size',
    check: r => { if (r.src !== 'code') return NA('a .glb: sized by the importer');
      for (let k = 0; k < 3; k++) { const s = r.m.hi[k] - r.m.lo[k]; if (!(Math.abs(s - r.v.size[k]) <= TOL.size[0] * r.v.size[k] + TOL.size[1])) return fail(`${'wdh'[k]} ${s.toFixed(3)} m, declared ${+r.v.size[k].toFixed(3)}`); }
      return pass(`${r.v.size.join(' x ')} m as declared`); } },
  { id: 'licence', what: 'its list.json row, CC0, the manifest\'s licence and source the row\'s', code: 'assets/props/list.json, tools/run/import_props.py',
    check: r => { if (r.src !== 'glb') return NA('code-built: self-made'); const row = r.row; if (!row) return fail(`${r.v.id} is not in list.json`);
      for (const k of ['id', 'place', 'name', 'size_m', 'source', 'source_url', 'author', 'licence']) if (!row[k]) return fail(`list.json row has no ${k}`);
      if (!/^CC0/.test(row.licence)) return fail(`licence ${row.licence}, want CC0`);
      if (r.v.licence !== row.licence) return fail('the manifest\'s licence is not the row\'s');
      if (r.v.source_url !== row.source_url) return fail('the manifest\'s source_url is not the row\'s');
      return pass(`${row.licence}, ${row.source}`); } },
  { id: 'budget', what: `load budget: a prop (code-built or .glb) <= ${BUDGET.propTris} triangles, a .glb <= ${BUDGET.fileBytes / 1024} KB, assets/props <= ${BUDGET.totalBytes / 2 ** 20} MB`, code: 'props.limits.json via lib/propmeasure.mjs BUDGET',
    check: r => { if (r.total > BUDGET.totalBytes) return fail(`assets/props ${(r.total / 2 ** 20).toFixed(1)} MB`);
      if (r.src === 'glb' && r.bytes > BUDGET.fileBytes) return fail(`${(r.bytes / 1024).toFixed(0)} KB`);
      const cap = BUDGET.shelves.includes(r.name) ? BUDGET.shelfTris : BUDGET.propTris, kb = r.src === 'glb' ? `, ${(r.bytes / 1024).toFixed(0)} KB` : '';
      return verdict(r.m.tris > cap && `${r.m.tris} triangles > ${cap}`, `${r.m.tris} triangles <= ${cap}${kb}`); } },
  { id: 'collide', what: 'few solid boxes (the parts caps) and its surface inside them (97 %, seats aside)', code: 'lib/propmeasure.mjs boxFault on kit/props/collide.js propBoxes',
    check: async r => { if (!r.boxes) return UN('not placed'); if (!r.boxes.C.length) return NA('no solid boxes (lies flat, hangs, or is too thin to be a solid)');
      const f = await boxFault(r.name, r.boxes); return verdict(f, `${r.boxes.C.length} boxes${r.boxes.C.some(b => b.grace > 0) ? ' (a seat)' : ', its surface inside'}`); } },
  { id: 'handgrip', what: 'held, it is on the hand holding it (handgrip gate, GAP_CM)', code: 'tools/gates/handgrip.mjs',
    check: r => { if (!r.dailies) return UN('no dailies (--dailies <dir> with rows.jsonl)'); const rows = r.dailies.rows;
      if (!rows) return UN('dailies have no rows.jsonl'); const slug = r.name.split('/')[1];
      const mine = rows.map(x => ({ ...x, held: (x.held || []).filter(e => e.prop === r.name || e.prop === slug || String(e.prop).endsWith(':' + slug)) }));
      if (!mine.some(x => x.held.length)) return NA('not held in its dailies');
      const v = handgrip(mine.map(({ grips, ...x }) => x)); return v.state === 'FAIL' ? fail(v.faults.slice(0, 2).map(f => `f${f.f} ${f.actor} ${f.side} ${f.cm ?? f.anchor} cm`).join('; ')) : v.state === 'UNMEASURED' ? UN(`${v.unmeasured} rows unmeasured`) : pass(`${v.checked} held frames within the limit`); } },
  { id: 'value', what: 'its dailies: no glare, crushed subject, blown object or light riding a figure (valuegate)', code: 'tools/gates/valuegate.mjs',
    check: r => { if (!r.dailies?.mp4 && !r.dailies?.samples) return UN('no dailies (--dailies <dir> with dailies.mp4)');
      const S = r.dailies.samples, R = S ? { ok: !faults(S).length, faults: faults(S), samples: S.length } : valuegate(r.dailies.mp4, r.dailies.rows || []); return verdict(!R.ok && R.faults.slice(0, 2).map(f => `${f.kind} ${f.from}-${f.to} s`).join('; '), `${R.samples} samples clean`); } },
];

export async function record(name, { dailies } = {}) {
  const r = measureProp(name);
  if (!r) return { name, missing: true };
  r.bytes = r.src === 'glb' ? fs.statSync(path.join(PROPS, r.v.file)).size : null;
  r.row = r.src === 'glb' ? LIST.find(i => i.id === r.v.id) ?? null : null;
  r.total = totalBytes();
  await nodeGltf(); r.boxes = await placeAlone(name);
  if (dailies) { const rows = path.join(dailies, 'rows.jsonl'), mp4 = path.join(dailies, 'dailies.mp4');
    r.dailies = { rows: fs.existsSync(rows) ? fs.readFileSync(rows, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : null, mp4: fs.existsSync(mp4) ? mp4 : null }; }
  return r;
}

export async function doctor(name, opts = {}) {
  const r = await record(name, opts), out = [];
  for (const c of CONDITIONS) out.push({ id: c.id, what: c.what, code: c.code, ...(r.missing ? (c.id === 'catalog' ? await c.check(r) : UN('not in the catalog')) : await c.check(r)) });
  return { prop: name, src: r.src ?? null, results: out, state: out.some(x => x.state === 'FAIL') ? 'FAIL' : out.some(x => x.state === 'UNMEASURED') ? 'UNMEASURED' : 'PASS' };
}

// ---- controls: per condition, a real prop broken in the one way that condition must catch ----
const tint = (list, c) => list.map(t => ({ ...t, c, map: false }));
const scaleZ = (r, k) => ({ ...r, m: { ...r.m, lo: [r.m.lo[0], r.m.lo[1], r.m.lo[2] * k], hi: [r.m.hi[0], r.m.hi[1], r.m.hi[2] * k] } });
const A = [0, 0, 0], B = [1, 0, 0], C = [1, 0, 1], D = [0, 0, 1];
// a night frame (grey 70) with a hot pool (245) round a door, 2 s of valuegate samples: valuegate's own glare case
// (test/unit/stick-valuegate.test.mjs), measured by its frameValues as valuegate measures each frame of an mp4
function glareSamples() {
  const px = new Uint8Array(W * H * 3).fill(70);
  for (let y = 80; y < 170; y++) px.fill(245, 3 * (y * W + 10), 3 * (y * W + 70));
  return Array.from({ length: 2 * FPS }, (_, i) => ({ t: (i + 0.5) / FPS, ...frameValues(px, W, H) }));
}
// each control: the prop it breaks, how, and the reason its condition must give (`expect`): a control that fails for
// another reason proves nothing. Where a condition holds a number, a control sits just past it (`TOL`, `BUDGET`), so a
// looser number lets it through
const shift = (r, k, by) => ({ ...r, m: { ...r.m, lo: r.m.lo.map((v, i) => i === k ? v + by : v), hi: r.m.hi.map((v, i) => i === k ? v + by : v) } });
const colour = (r, srgb) => ({ ...r, m: { ...r.m, colours: [...r.m.colours, { name: 'paint', srgb }] } });
const EPS = 0.002;
export const CONTROLS = {
  catalog: [{ base: 'street/bench', why: 'a misspelt name', expect: /no prop 'street\/benchh'/, make: r => ({ ...r, name: 'street/benchh' }) }],
  file: [
    { base: 'street/bench', why: 'the manifest one byte off the file', expect: /bytes, manifest says/, make: r => ({ ...r, bytes: r.bytes + 1 }) },
    { base: 'street/bench', why: 'a manifest lower bound just past TOL.bounds off the file', expect: /bounds x/, make: r => ({ ...r, v: { ...r.v, lo: r.v.lo.map((v, i) => i === 0 ? v - TOL.bounds - EPS : v) } }) },
    { base: 'street/bench', why: 'the manifest one triangle off the file', expect: /triangles, manifest says/, make: r => ({ ...r, v: { ...r.v, tris: r.v.tris + 1 } }) },
    { base: 'street/bench', why: `a manifest bound just past TOL.bounds off the file`, expect: /bounds z/, make: r => ({ ...r, v: { ...r.v, hi: r.v.hi.map((v, i) => i === 2 ? v + TOL.bounds + EPS : v) } }) },
  ],
  height: [
    { base: 'office/desk-fan', why: 'a name in no height kind', expect: /in 0 height classes/, make: r => ({ ...r, name: 'office/desk-fann' }) },
    { base: 'office/desk-fan', why: 'drawn three times as tall', expect: /m tall, want/, make: r => scaleZ(r, 3) },
    { base: 'office/desk-fan', why: 'just over the top of its kind', expect: /m tall, want/, make: r => scaleZ(r, (heightRange(r.name)[1] + 2 * EPS) / h(r)) },
  ],
  'height-x2': [{ base: 'street/traffic-cone', why: 'a cone at 1.5 m: half of it still passes its kind', expect: /x0\.5 .* still passes/, make: r => scaleZ(r, 1.5 / h(r)) },
    { base: 'street/traffic-cone', why: 'a cone at 0.375 m: twice it still passes its kind', expect: /x2 .* still passes/, make: r => scaleZ(r, 0.375 / h(r)) }],
  pivot: [
    { base: 'street/bench', why: 'lifted just past TOL.floor off the floor', expect: /bottom at z/, make: r => shift(r, 2, TOL.floor + EPS) },
    { base: 'street/bench', why: 'slid along x just past TOL.centre off its pivot', expect: /centre x/, make: r => shift(r, 0, TOL.centre[0] * dims(r)[0] + TOL.centre[1] + EPS) },
  ],
  pose: [{ base: 'misc/smartphone', why: 'the phone lying flat on its back', expect: /upright/, make: r => ({ ...r, m: { ...r.m, lo: [r.m.lo[0], r.m.lo[2], r.m.lo[1]], hi: [r.m.hi[0], r.m.hi[2], r.m.hi[1]] } }) }],
  'near-black': [{ base: 'lab/korean-fire-extinguisher', why: 'a BLACK_OK prop with a black colour passes', want: 'PASS', expect: /black by name/, make: r => colour(r, [0.08, 0.08, 0.08]) },
    { base: 'street/bench', why: 'one colour at NEAR_BLACK', expect: /max channel/, make: r => colour(r, [NEAR_BLACK, NEAR_BLACK, NEAR_BLACK]) }],
  'white-black': [
    { base: 'street/bench', why: 'one colour just over WHITE', expect: /near-white/, make: r => colour(r, [WHITE + EPS, 0.5, 0.5]) },
    { base: 'street/bench', why: 'one colour just under BLACK', expect: /sRGB black/, make: r => colour(r, [BLACK - EPS, BLACK - EPS, BLACK - EPS]) },
  ],
  dark: [{ base: 'street/bench', why: 'all of it the old armchair cloth (36, 34, 39)', expect: /< 0\.24/, make: r => ({ ...r, m: { ...r.m, list: tint(r.m.list, [36, 34, 39].map(v => v / 255)) } }) }],
  'black-area': [{ base: 'street/bench', why: 'exactly DARK.area of it black', expect: /25 % under/, make: r => ({ ...r, m: { ...r.m, list: [{ v: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], c: [0.1, 0.1, 0.1] }, { v: [[0, 0, 0], [3, 0, 0], [0, 1, 0]], c: [0.9, 0.9, 0.9] }] } }) },
    { base: 'street/bench', why: 'all of it at 0.2 sRGB', expect: /100 % under/, make: r => ({ ...r, m: { ...r.m, list: tint(r.m.list, [0.2, 0.2, 0.2]) } }) }],
  front: [{ base: 'street/bench', why: 'a name in neither FRONT nor NO_FRONT', expect: /in neither/, make: r => ({ ...r, name: 'street/benchh' }) },
    { base: 'street/traffic-cone', why: 'a round prop with a red panel facing the front', expect: /NO_FRONT 'round', but/, make: r => ({ ...r, m: { ...r.m, list: [...r.m.list, { v: [[-0.1, -0.2, 0.1], [0.1, -0.2, 0.1], [0, -0.2, 0.3]], c: [0.8, 0.1, 0.1] }, { v: [[-0.1, -0.2, 0.1], [0, -0.2, 0.3], [0.1, -0.2, 0.1]].reverse(), c: [0.8, 0.1, 0.1] }] } }) },
    { base: 'office/laptop', why: 'turned 180: its back to the camera', expect: /faces the front/, make: r => ({ ...r, m: { ...r.m, list: r.m.list.map(t => ({ ...t, v: t.v.map(([x, y, z]) => [-x, -y, z]) })) } }) }],
  diagonal: [{ base: 'street/bench', why: 'a panel split along its diagonal in two colours', expect: /split panels/, make: r => ({ ...r, m: { ...r.m, list: [...r.m.list, { v: [A, B, C], c: [0.4, 0.3, 0.3] }, { v: [A, C, D], c: [0.7, 0.8, 0.7] }] } }) }],
  'built-size': [{ base: 'hospital/iv-stand', why: 'drawn just past TOL.size taller than declared', expect: /h .* declared/,
    make: r => ({ ...r, v: { ...r.v, size: [r.v.size[0], r.v.size[1], (h(r) - TOL.size[1] - EPS) / (1 + TOL.size[0])] } }) }],
  licence: [
    { base: 'street/bench', why: 'a row with no author', expect: /no author/, make: r => ({ ...r, row: { ...r.row, author: '' } }) },
    { base: 'street/bench', why: 'the manifest\'s source_url not the row\'s', expect: /source_url is not/, make: r => ({ ...r, v: { ...r.v, source_url: r.v.source_url + '/x' } }) },
    { base: 'street/bench', why: 'a CC-BY row (the manifest says the same)', expect: /want CC0/, make: r => ({ ...r, row: { ...r.row, licence: 'CC-BY 4.0' }, v: { ...r.v, licence: 'CC-BY 4.0' } }) },
    { base: 'street/bench', why: 'the manifest\'s licence not the row\'s', expect: /not the row's/, make: r => ({ ...r, v: { ...r.v, licence: 'CC0 1.0 (other)' } }) },
    { base: 'street/bench', why: 'no list.json row', expect: /not in list\.json/, make: r => ({ ...r, row: null }) },
  ],
  budget: [
    { base: 'supermarket/shelf-stocked', why: 'a stocked shelf one triangle over BUDGET.shelfTris', expect: new RegExp(`triangles > ${BUDGET.shelfTris}$`), make: r => ({ ...r, m: { ...r.m, tris: BUDGET.shelfTris + 1 } }) },
    { base: 'street/bench', why: 'a .glb one byte over BUDGET.fileBytes', expect: /KB$/, make: r => ({ ...r, bytes: BUDGET.fileBytes + 1 }) },
    { base: 'hospital/iv-stand', why: 'a built prop one triangle over BUDGET.propTris', expect: /triangles >/, make: r => ({ ...r, m: { ...r.m, tris: BUDGET.propTris + 1 } }) },
    { base: 'street/bench', why: 'a .glb one triangle over BUDGET.propTris', expect: /triangles >/, make: r => ({ ...r, m: { ...r.m, tris: BUDGET.propTris + 1 } }) },
    { base: 'street/bench', why: 'assets/props one byte over BUDGET.totalBytes', expect: /assets\/props .* MB/, make: r => ({ ...r, total: BUDGET.totalBytes + 1 }) },
  ],
  collide: [
    { base: 'kitchen-home/table', why: 'one box dropped: coverage between half and TOL.cover', expect: /% of its vertices are in its boxes/, make: r => ({ ...r, boxes: { ...r.boxes, C: r.boxes.C.slice(1) } }) },
    { base: 'kitchen-home/table', why: 'its boxes cut to the first one', expect: /% of its vertices are in its boxes/, make: r => ({ ...r, boxes: { ...r.boxes, C: r.boxes.C.slice(0, 1) } }) },
    { base: 'kitchen-home/table', why: 'more boxes than the parts caps allow', expect: /\d+ boxes$/, make: r => ({ ...r, boxes: { ...r.boxes, C: Array(64).fill(r.boxes.C[0]) } }) },
  ],
  handgrip: [{ base: 'street/bench', why: 'rows where only another prop is held: not held', want: 'N/A', expect: /not held/, make: r => ({ ...r, dailies: { rows: [{ f: 0, held: [{ actor: 'a', prop: 'tin', side: 'R', onScreen: true, gapCm: 0.2, anchor: 'edge' }] }] } }) },
    { base: 'street/bench', why: 'held in rows made before the gate (gapPx only)', want: 'UNMEASURED', expect: /unmeasured/, make: r => ({ ...r, dailies: { rows: [{ f: 0, held: [{ actor: 'a', prop: 'bench', side: 'R', onScreen: true, gapPx: 0 }] }] } }) },
    { base: 'street/bench', why: `handgrip's own control: the prop ${handgripGate.controls.find(c => c.must === 'FAIL').name}`, expect: /cm/,
    make: r => ({ ...r, dailies: { rows: handgripGate.controls.find(c => c.must === 'FAIL').rows.map(x => ({ ...x, held: x.held.map(e => ({ ...e, prop: 'bench' })) })) } }) }],
  value: [{ base: 'street/bench', why: 'valuegate\'s own glare case: a night frame with a hot pool round a door', expect: /glare/, make: r => ({ ...r, dailies: { samples: glareSamples(), rows: [] } }) }],
};

export async function controls() {
  const out = [];
  for (const c of CONDITIONS) {
    if (!CONTROLS[c.id]?.length) { out.push({ id: c.id, base: null, why: 'no control', state: 'MISSING' }); continue; }
    for (const k of CONTROLS[c.id]) {
      const base = await record(k.base), ok = await c.check(base), broken = await c.check(k.make(base));
      const want = k.want ?? 'FAIL';
      out.push({ id: c.id, base: k.base, why: k.why, want, baseState: ok.state, state: broken.state, measured: broken.why, reason: k.expect.test(broken.why ?? '') });
    }
  }
  return out;
}

export const exitOf = V => V.state === 'FAIL' ? 1 : V.state === 'UNMEASURED' ? 2 : 0;
const pad = (s, n) => String(s).padEnd(n);
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const argv = process.argv.slice(2), A = {}; let name = null;
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) A[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; else name = argv[i];
  if (A.controls) {
    const R = await controls(), bad = R.filter(x => x.state !== x.want || x.baseState === 'FAIL' || !x.reason);
    if (A.json) console.log(JSON.stringify(R, null, 1));
    else { console.log(`${pad('condition', 12)} ${pad('control (must FAIL)', 62)} ${pad('base', 6)} control`); for (const x of R) console.log(`${pad(x.id, 12)} ${pad(`${x.base}: ${x.why}`, 62).slice(0, 62)} ${pad(x.baseState, 6)} ${x.state}${x.want !== 'FAIL' ? ` (want ${x.want})` : ''}  ${x.measured ?? ''}`); console.log(`controls: ${R.length - bad.length}/${R.length} end as they must (FAIL, or the state named), each for its own reason`); }
    process.exit(bad.length ? 1 : 0);
  }
  if (!name) { console.error('usage: assetdoctor.mjs <place/slug> [--dailies <dir>] [--json 1] | --controls [--json 1]'); process.exit(2); }
  const V = await doctor(name, { dailies: A.dailies ? path.resolve(A.dailies) : null });
  if (A.json) console.log(JSON.stringify(V, null, 1));
  else { console.log(`${pad('condition', 12)} ${pad('state', 11)} measured`); for (const x of V.results) console.log(`${pad(x.id, 12)} ${pad(x.state, 11)} ${x.why}`); console.log(`assetdoctor ${name} (${V.src ?? 'not in the catalog'}): ${V.state}`); }
  process.exit(exitOf(V));
}
