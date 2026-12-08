// Station 5 input, the spec sheet (STANDARD.md §5): one sheet per order line of films/<name>/order.json, the order for one
// asset: reference frames, real size in cm, style (the bible's look and palette), detail, load budget, licence and the
// acceptance test accept.mjs runs on what gets built.
//   node styles/stick-man/stations/spec.mjs films/<name> [--order <json>] [--only M06,M08]
//   -> films/<name>/specs/<line id>.json + specs/INDEX.json; exit 1 when a sheet fails validateSpec
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, KIT, readJson, core } from './lib.mjs';
import { readBible } from './breakdown.mjs';
import { SIZE_TOL, heightClasses } from '../kit/props/sizes.js';
import { QUESTIONS, BLOCKING, OBJECT_JUDGES } from './judge.mjs';

// Real heights in cm, [smallest, largest] of the real thing as it stands, by kind (the longest name whose words the line
// has wins). Same rule as kit/props/sizes.js PROP_HEIGHT: a kind is narrow, and accept.mjs passes inside
// [lo / SIZE_TOL, hi * SIZE_TOL]. A kind not here gets no size and its sheet is invalid until one is written.
// A kind the kit itself builds reads its height from the kit's class (kit/props/sizes.js PROP_HEIGHT), never a second
// copy here: M05 held rick's sculpted dragon head (99 cm, Kai passed it 02/12) to a 35-70 cm cast ornament written here.
export function kitCm(id) {
  const c = heightClasses(id);
  if (c.length !== 1) throw new Error(`spec.mjs: '${id}' is in ${c.length} kit height classes (PROP_HEIGHT), want 1`);
  const [what, , [lo, hi]] = c[0];
  return [Math.round(lo * 1000) / 10, Math.round(hi * 1000) / 10, `the kit's ${id}, ${what} (kit/props/sizes.js PROP_HEIGHT)`];
}
export const REAL_CM = {
  'dragon head': kitCm('castle/dragon-head'),
  dragon: kitCm('castle/dragon-head'),
  // the Freeze Time film (sp-experiment order E1-E5, 02/12): the kit's own classes, and the one it has not built
  'pocket watch': kitCm('freeze/pocket-watch'),
  'bistro chair': kitCm('freeze/bistro-chair'),
  bicycle: kitCm('freeze/bicycle'),
  doormat: kitCm('freeze/doormat'),
  pigeon: [22, 32, 'a feral pigeon standing, 22-32 cm (Freeze Time order E4)'],
  goblet: [14, 25, 'medieval standing cup / chalice 15-23 cm'],
  throne: [150, 250, 'a high-backed throne chair: Coronation Chair 2.05 m'],
  lantern: [25, 45, 'hand lantern 25-40 cm with its ring'],
  torch: [50, 80, 'a wall torch stave 50-70 cm'],
  'wall torch': [50, 80, 'a wall torch stave 50-70 cm'],
  banner: [150, 400, 'a hanging wall banner'],
  curtain: [250, 450, 'a hall curtain, floor to rail'],
  carpet: [1, 3, 'a rug lies flat: 1-3 cm thick'],
  'wall hanging': [200, 400, 'a tapestry behind a throne'],
  fence: [100, 140, 'a post-and-rail fence'],
  door: [200, 350, 'a gate leaf / town door'],
  'castle wall': [600, 1500, 'curtain wall 6-12 m'],
  tower: [1000, 2500, 'a gatehouse or wall tower'],
  hay: [100, 200, 'a hay stack'],
  bush: [50, 150, 'a round shrub'],
  grave: [50, 100, 'a headstone'],
  brazier: [60, 110, 'a standing fire bowl'],
  candelabrum: [100, 180, 'a floor candelabrum'],
  spear: [180, 260, 'a guard spear'],
  frog: [20, 60, 'a cast toad under a dragon head'],
  'frog statue': [20, 60, 'a cast toad under a dragon head'],
  jar: [150, 250, 'the seismoscope vessel, about man-high'],
  window: [100, 250, 'a lit hall or house window'],
  column: [300, 600, 'a hall column'],
  ball: [5, 12, 'a bronze ball held in a dragon mouth'],
  rod: [40, 100, 'an iron rod'],
  'cooking pot': [20, 40, 'a camp pot'],
  'market stall': [200, 300, 'a market stall with its awning'],
  'hand cart': [80, 140, 'a two-wheel hand cart'],
  table: [70, 80, 'a table top'],
  'wine bowl': [5, 12, 'a shallow wine bowl'],
  balustrade: [90, 110, 'a balcony rail'],
  statue: [150, 400, 'a standing stone statue'],
  archway: [300, 600, 'a town gate arch'],
  bar: [150, 300, 'iron window or gate bars'],
  wall: [300, 1200, 'a stone hall or town wall'],
  lamp: [20, 60, 'an oil lamp'],
  pendulum: [50, 150, 'a seismoscope pendulum inside the vessel'],
  roast: [10, 25, 'a roast on a platter'],
  fire: [30, 80, 'a camp fire, flames and wood'],
  pot: [20, 40, 'a camp pot'],
  laundry: [50, 120, 'clothes on a line'],
};
// far pieces and ground: judged by scale in the style frame, never by a height
export const BACKDROP = new Set('moon sun mountain farm field city rooftop roof castle army bird road path verge debris cloud palace track medallion pattern'.split(' '));
// the kit's load budget, one copy for the sheet, assetdoctor and the make-prop skill: tools/gates/props.limits.json (pinned by
// ledger.mjs). Every prop, code-built or a .glb, holds propTris; a .glb file holds fileBytes. The importer's per-size
// decimation targets in the same file are for downloads, never a sheet's budget (sp-experiment 02/12: the sheet said 800
// for a small prop while the doctor said 6000, and 11 of 15 props failed a number their builders never saw)
export const BUDGET_FILE = path.join(KIT, 'tools/gates/props.limits.json');
const L = readJson(BUDGET_FILE);
export const BUDGET = Object.freeze({ tris: L.propTris, fileKB: L.fileBytes / 1024 });
export const LICENCES = ['CC0 1.0', 'own'];
export const licenceId = l => l === 'CC0' ? 'CC0 1.0' : l;
export const licensed = (sheet, l) => !!sheet?.includes(licenceId(l));
export const SIZED = new Set(['prop', 'handprop']);
const sized = l => SIZED.has(l.cat) && !(core(l.name).some(w => BACKDROP.has(w)) && !sizeOf(l.name));

export function sizeOf(name) {
  const c = core(name); let best = null;
  for (const [k, v] of Object.entries(REAL_CM)) { const kw = k.split(' '); if (kw.every(w => c.includes(w)) && (!best || kw.length > best[0].split(' ').length)) best = [k, v]; }
  return best ? { kind: best[0], cm: best[1].slice(0, 2), source: best[1][2], tol: SIZE_TOL } : null;
}

export function specOf(line, { filmDir, bible, storyboard, era }) {
  const shots = storyboard.shots.filter(s => line.shots.includes(s.id));
  const refs = shots.flatMap(s => ['m', 'a', 'z'].map(k => (s.panels || []).find(p => p.endsWith(`_${k}.jpg`))).filter(Boolean)).map(p => {
    const inFilm = path.join(filmDir, 'refs', path.basename(p)); return path.relative(filmDir, fs.existsSync(inFilm) ? inFilm : path.resolve(filmDir, p)); });
  const pal = bible.palette.filter(p => p.shots.some(id => line.shots.includes(id)));
  const S = sized(line), size = S ? sizeOf(line.name) : null, photo = shots.length > 0 && shots.every(s => s.refKind === 'photo');
  const who = shots.flatMap(s => s.cast || []).map(c => c.split('(')[0].trim())[0] || 'an adult s2 figure, for scale';
  const look = (bible.place.match(/[^.]*\b(drawn|painting|ink)\b[^.]*\./gi) || []).map(s => s.trim());
  return {
    id: line.id, name: line.name, cat: line.cat, status: line.status, why: line.reason, shots: line.shots, hero: line.hero, era,
    standIn: line.standIn || null,
    refs,
    size: S ? size : { applies: false, why: SIZED.has(line.cat) ? 'a far piece or ground: its scale is judged in the style frame' : `a ${line.cat} need has no real height; its scale is judged in the style frame` },
    style: { look, palette: (pal.length ? pal : bible.palette).map(p => ({ where: p.where, colours: p.colours })), rules: bible.rules },
    detail: line.detail,
    budget: SIZED.has(line.cat) ? { tris: BUDGET.tris, fileKB: BUDGET.fileKB, from: path.relative(ROOT, BUDGET_FILE), closeUp: shots.some(s => /^(CU|ECU|MCU|INSERT)$/i.test(s.size)) && line.hero
      ? 'seen in close-up as the hero: the kit budget may not hold its detail; a bigger budget is a Kai call, never taken here' : null } : null,
    licence: LICENCES,
    acceptance: {
      styleFrame: { with: who, light: shots.map(s => `${s.id}: ${s.light}`), frame: '720x1280, the shot\'s camera, the real figure beside the asset' },
      // RIGHT OBJECT (blocks): a yes/no checklist after the evidence, never a 1-10 closeness to rick's painted frame, which
      // marked our 3D toon down for its style and flipped round its bar (PR #265). colourBox: [x, y, w, h] on refs[0]
      // where the asset's main colour shows, written by whoever reads the reference; without it the colour is the judges' only
      // colour: with a photo of any real place of the kind as the reference (the place step), the order's colours are the
      // place's palette, so the judges answer colour against it; otherwise against the reference
      object: { refs, judges: OBJECT_JUDGES, colourBox: null, colour: photo ? { from: 'palette', colours: [...new Set(pal.flatMap(p => p.colours))] } : { from: 'reference' },
        rule: `each question by majority of distinct judges; on ${BLOCKING.join(', ')} a "no" majority fails and no majority either way is unmeasured; ${QUESTIONS.filter(q => !BLOCKING.includes(q)).join(' and ')} are recorded, advisory` },
      // FITS THE LOOK (advisory until it agrees with Kai on a labelled set): pairwise against our own anchors, both orders.
      // Which questions block and how many look judges is code (judge.mjs BLOCKING, LOOK_JUDGES), never the sheet
      look: { anchors: 'an item Kai passed and one he rated worse (accept.mjs --look-anchors)',
        rule: 'not beaten by the passed anchor and beats the worse one, over both orders' },
      height: size ? { cm: size.cm, pass: [+(size.cm[0] / size.tol).toFixed(1), +(size.cm[1] * size.tol).toFixed(1)], tol: size.tol } : null,
      fits: line.cat === 'handprop' ? { rows: [`hand|<built prop>|adult|hand`], need: 'pass or accepted in kit/compat.json (fits.mjs measures it)' } : null,
      catalog: line.cat === 'prop' ? ['test/unit/stick-props-catalog.test.mjs (height class, pivot, base colour, budget) once imported'] : [],
      measures: line.cat === 'look' && /contact/.test(line.key) ? [{ name: 'contactDark', what: 'mean luma in a ring under the feet over the floor 30-60 cm out', pass: '<= 0.8', machine: false }]
        : line.cat === 'look' && /atmosphere/.test(line.key) ? [{ name: 'depthFade', what: 'contrast of the farthest third over the nearest third', pass: '<= 0.7', machine: false }] : [],
    },
  };
}

// a sheet is complete when every field the runner needs is there: [problem]
export function validateSpec(s, filmDir) {
  const bad = [];
  if (!s.refs?.length) bad.push('no reference frames');
  for (const r of s.refs || []) if (filmDir && !fs.existsSync(path.resolve(filmDir, r))) bad.push(`reference frame not found: ${r}`);
  if (SIZED.has(s.cat) && !s.size?.cm && s.size?.applies !== false) bad.push(`no real size for '${s.name}': add its kind to REAL_CM with a source`);
  if (!s.style?.palette?.length) bad.push('no bible palette');
  if (!s.licence?.length || s.licence.some(l => !LICENCES.includes(l))) bad.push(`licence must be within ${LICENCES.join(', ')}`);
  if (!(s.acceptance?.object?.judges > 0) || !s.acceptance.object.refs?.length) bad.push('no right-object check against the reference');
  if (SIZED.has(s.cat) && !(s.budget?.tris > 0)) bad.push('no load budget');
  if (s.acceptance?.object?.colour?.from === 'palette' && !s.acceptance.object.colour.colours?.length) bad.push('a photo reference and no palette to judge the colour against');
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), dir = path.resolve(a[0] || ''), opt = k => { const i = a.indexOf(`--${k}`); return i > 0 ? a[i + 1] : undefined; };
  if (!a[0] || !fs.existsSync(dir)) { console.error('usage: spec.mjs films/<name> [--order f] [--only M01,M02]'); process.exit(2); }
  const O = readJson(opt('order') || path.join(dir, 'order.json')), only = opt('only')?.split(',');
  const ctx = { filmDir: dir, bible: readBible(path.join(ROOT, O.bible)), storyboard: readJson(path.join(ROOT, O.storyboard)), era: O.era };
  const out = path.join(dir, 'specs'); fs.mkdirSync(out, { recursive: true });
  const index = [];
  for (const line of O.missing.filter(l => !only || only.some(o => l.id.startsWith(o)))) {
    const s = specOf(line, ctx), bad = validateSpec(s, dir);
    fs.writeFileSync(path.join(out, `${s.id}.json`), JSON.stringify(s, null, 1));
    index.push({ id: s.id, cat: s.cat, status: s.status, shots: s.shots.length, size: s.size?.cm || null, valid: !bad.length, problems: bad });
  }
  fs.writeFileSync(path.join(out, 'INDEX.json'), JSON.stringify(index, null, 1));
  const nbad = index.filter(i => !i.valid);
  console.log(`spec sheets ${path.relative(process.cwd(), out)}: ${index.length} written, ${index.length - nbad.length} complete, ${nbad.length} incomplete`);
  for (const i of nbad.slice(0, 40)) console.log(`  ${i.id}: ${i.problems.join('; ')}`);
  process.exit(nbad.length ? 1 : 0);
}
