// The pantry index (STANDARD.md §4 "one pantry index the order sheet reads"): every asset the kit already has, read from
// the kit's own data, never from prose. One row per item:
//   { id, cat, name, words, era, accepted: string | null, blocked?: [pair], from }
// cat: prop | set | wardrobe | handprop | fx | look | light. era: 'modern' (built for today's places), 'period' or 'any'.
// accepted names the check that accepted it (a test, the fits table, an acceptance verdict); null means the kit has it
// but nothing ever measured it against a reference (STANDARD.md §8 Atmosphere and FX, Contact shadow: "style frame; Kai").
// Station 5 adds to it: stations/pantry.json holds every asset that passed accept.mjs (the pantry only grows).
import fs from 'node:fs'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KIT, HERE, ROOT, words, core, sha256, imageSize } from './lib.mjs'; import { readRecord } from '../tools/gates/lib/readrecord.mjs';
import { readGltf, builtAsset, CLOSE } from './accept.mjs';
import { requestFaults } from './places.mjs';
import { licensed } from './spec.mjs';
import os from 'node:os';
import { QUESTIONS, objectVerdict, isEvidence } from './judge.mjs';
const ANSWERS = ['yes', 'no', 'unsure'];

export const ADDED = path.join(HERE, 'pantry.json');
export const STORE = path.join(HERE, 'accepted');
// the catalog's places are today's rooms and streets; a few pieces fit any era
const ERA_ANY = new Set(['street/candles', 'street/candle-jar', 'street/jar', 'misc/crate', 'misc/book', 'misc/books', 'street/flowers',
  'street/bouquet', 'supermarket/wicker-basket-2', 'lab/jars', 'kitchen-home/fruit-crate', 'supermarket/crate-of-tomatoes']);
// hand props of any era (a phone, a megaphone, a beaker or a balloon are today's)
const HAND_ANY = new Set(['cup', 'hammer', 'apple', 'chilli', 'medal', 'box', 'baby', 'lantern', 'handLantern', 'drumstick']);
// the medieval pieces (#254: rick-remix's castle, hall and farm) are period; a modern film's 'torch' is not a wall torch
const PLACE_ERA = { castle: 'period', hall: 'period', outdoor: 'period' };
const SET_ERA = { street: 'modern', rail: 'modern', 'canyon-edge': 'any', backdrop: 'modern' };
const SET_WORDS = { street: 'street road pavement', rail: 'rail railway track platform', 'canyon-edge': 'canyon cliff rock edge hill', backdrop: 'skyline city roof' };
// engine and kit effects, by what they draw (kit/fx/*.js exports, engine/look.js passes)
const FX = { makeSmoke: 'smoke', makeExplosion: 'explosion', makeCrack: 'crack', makeShatter: 'shatter glass', makeSparks: 'spark',
  makeSteam: 'steam', makeSplash: 'splash water', makeShock: 'shock dust', makeFlock: 'bird flock', makeRays: 'ray', makeShimmer: 'heat shimmer' };

function src(rel) { return fs.readFileSync(path.join(KIT, rel), 'utf8'); }
const exportsOf = (rel, re) => [...src(rel).matchAll(re)].map(m => m[1]);

// the pantry id of an accepted asset: its film, its spec sheet, the asset file and the kept version (two films' M01 never collide)
export const acceptedId = (film, sheet, asset, n) => `accepted/${film}/${sheet}/${asset}/v${n}`;
const kept = e => e && typeof e.file === 'string' && typeof e.sha256 === 'string' && fs.existsSync(path.resolve(ROOT, e.file)) && sha256(path.resolve(ROOT, e.file)) === e.sha256;
// a station-5 row counts only through its kept evidence (accept.mjs keep): the verdict file has the row's sha256, names
// the row's id and file, and every file it names (asset, sheet, style frame, dailies, references, the kit source the asset
// came from) is there with its sha256; the licence row names the asset's sha256; the reads come from distinct judges on
// that frame and those references. What the row is (name, cat, era, words) comes from the kept sheet -> row | null
// store: the folder kept versions must sit in (stations/accepted/ beside stations/pantry.json)
// built: { <place/slug>: builtAsset(...) } measured now for the code-built rows (loadPantry); a code-built row without its
// measure is not counted
export function passed(a, store = STORE, built = {}) {
  const f = typeof a.accepted === 'string' && path.resolve(ROOT, a.accepted);
  if (!f || !fs.existsSync(f) || typeof a.sha256 !== 'string' || sha256(f) !== a.sha256) return null;
  const V = readRecord(f, 'object').value; let S; if (!V) return null;
  if (V.v !== 2 || V.state !== 'PASS' || V.id !== a.id || V.asset?.file !== a.file) return null;
  // every kept file sits in this version's own folder, and the folder is the id's film/sheet/asset/v<n>
  const dir = path.dirname(f), inside = e => !!e && typeof e.file === 'string' && path.resolve(ROOT, e.file).startsWith(dir + path.sep);
  // the version folder is the store's <film>/<sheet>/<asset>/v<n> of the row's id: evidence anywhere else is outside the CI store check
  if (!a.id.startsWith('accepted/') || dir !== path.join(path.resolve(store), ...a.id.slice('accepted/'.length).split('/'))) return null;
  const files = [V.asset, V.specCopy, V.styleFrame, ...(V.dailies || []), ...(V.refs || []), ...(V.doctor ? [V.doctor] : [])];
  if (!files.every(e => inside(e) && kept(e)) || !V.dailies?.length || !V.refs?.length) return null;
  if (V.source && !kept(V.source)) return null;   // the kit code it was exported from changed: re-accept, a new version
  S = readRecord(typeof V.specCopy?.file === 'string' ? path.resolve(ROOT, V.specCopy.file) : null, 'object').value; if (!S) return null;
  if (!S.acceptance?.object || !(S.acceptance.object.judges >= 1)) return null;
  // every check the sheet asks for is in the verdict and passed (N/A only where the sheet has nothing to hold it to)
  const C = new Map((Array.isArray(V.checks) ? V.checks : []).map(c => [c.name, c.state]));
  if ([...C.values()].some(st => st !== 'PASS' && st !== 'N/A')) return null;
  for (const [name, na] of requiredChecks(S, { built: !!V.asset.built })) if (!(C.get(name) === 'PASS' || (na && C.get(name) === 'N/A'))) return null;
  if (C.get('licence') !== 'PASS' || V.checks.find(c => c.name === 'licence').value?.sha256 !== V.asset.sha256) return null;
  if (V.asset.set && !setRequestsHold(V, S, inside)) return null;
  // what the kept files are, measured again, never read from the verdict: the frame and dailies are real pictures,
  // assetdoctor said PASS, and the kept asset itself holds the sheet's height and budget
  const pic = e => { const z = imageSize(path.resolve(ROOT, e.file)); return !!z && z.w >= 64 && z.h >= 64; };
  if (!pic(V.styleFrame) || !V.dailies.every(pic)) return null;
  if (V.doctor && readRecord(typeof V.doctor.file === 'string' ? path.resolve(ROOT, V.doctor.file) : null, 'object').value?.state !== 'PASS') return null;
  if (path.basename(f) !== 'verdict.json') return null;
  const af = path.resolve(ROOT, V.asset.file);
  if (/\.(glb|gltf)$/.test(af)) {
    let G; try { G = readGltf(af); } catch { return null; }
    if (G.external.length) return null;
    const H = S.acceptance.height?.pass, cm = G.height * 100;
    if (H && !(cm >= H[0] && cm <= H[1])) return null;
    const Wd = S.acceptance.width?.pass, w = Math.min(G.size[0], G.size[2]) * 100;
    if (Wd && !(w >= Wd[0] && w <= Wd[1])) return null;
    if (S.budget && !(G.tris <= S.budget.tris && G.bytes <= S.budget.fileKB * 1024)) return null;
  } else if (V.asset.built) {
    // a code-built prop: the kit builds it again now, and its drawn geometry must be the one accepted (accept.mjs builtAsset)
    const K = readRecord(af).value; if (!K) return null;
    const B = Object.hasOwn(built, V.asset.built) ? built[V.asset.built] : null;
    if (!B || B.error || B.outside || K.built !== V.asset.built || B.G.geometry !== K.geometry) return null;
    const H = S.acceptance.height?.pass, cm = B.G.height * 100;
    if (H && !(cm >= H[0] && cm <= H[1])) return null;
    const Wd = S.acceptance.width?.pass, w = Math.min(B.G.size[0], B.G.size[2]) * 100;
    if (Wd && !(w >= Wd[0] && w <= Wd[1])) return null;
    if (S.budget && !(B.G.tris <= S.budget.tris)) return null;
  } else if (S.acceptance.height || S.budget) return null;   // a sized sheet needs a measurable file
  if (!licensed(S.licence, V.checks.find(c => c.name === 'licence').value?.licence)) return null;
  // the reads again: one per judge, on a kept picture (the style frame or a dailies still) and a kept reference, and the
  // checklist they answer still passes every question
  // with a kept close-up, the reads are on it and name the wide still the run read the size on (accept.mjs, the same rule)
  const closeK = V.dailies.find(e => CLOSE.test(e.file)), wides = V.dailies.filter(e => !CLOSE.test(e.file)), wideK = wides.find(e => /strip\.(jpe?g|png)$/i.test(e.file)) || wides[0] || V.styleFrame;
  const reads = closeK ? countReads(V.reads, new Set([closeK.sha256]), new Set(V.refs.map(r => r.sha256)), wideK.sha256)
    : countReads(V.reads, new Set([V.styleFrame, ...V.dailies].map(e => e.sha256)), new Set(V.refs.map(r => r.sha256)));
  if (objectVerdict(reads, S.acceptance.object.judges).state !== 'PASS') return null;
  return { id: a.id, cat: S.cat === 'light' ? 'prop' : S.cat, name: S.name, words: words(S.name), forms: [core(S.name)], era: S.era, accepted: a.accepted, file: a.file, size: V.gltf?.size || null };
}
function setRequestsHold(V, S, inside) {
  if (!inside(V.requests) || !kept(V.requests) || !V.source) return false;
  const log = readRecord(path.resolve(ROOT, V.requests.file), 'object').value; if (!log) return false;
  if (log.sha256 !== V.asset.sha256) return false;
  const R = requestFaults(log, path.resolve(ROOT, V.source.file)), row = V.checks.find(c => c.name === 'licence').value, names = a => JSON.stringify((a || []).map(p => `${p.name} ${p.licence}`).sort());
  return !R.faults.length && names(row.props) === names(R.props) && R.props.every(p => licensed(S.licence, p.licence));
}
// the code-built rows' measures, from the kit build now (accept.mjs builtAsset): what passed() compares a kept
// code-built row with. Every caller of passed() on rows that may be code-built passes this map
export async function builtMeasures(items) {
  const built = {};
  for (const a of items || []) { const n = readRecord(typeof a?.accepted === 'string' ? path.resolve(ROOT, a.accepted) : null, 'object').value?.asset?.built;
    if (typeof n === 'string' && !Object.hasOwn(built, n)) { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pantry-built-')); built[n] = await builtAsset(n, tmp); fs.rmSync(tmp, { recursive: true, force: true }); } }
  return built;
}
// the checks a sheet asks for -> [[name, N/A allowed]]: a set has no height and no budget
// built: a code-built prop, which has no file to weigh (its file check is N/A)
export function requiredChecks(S, { built = false } = {}) {
  const sized = S.cat === 'prop' || S.cat === 'handprop', A = S.acceptance || {};
  const out = [['licence', false], ['styleFrame', false], ['dailies', false], ['object', false]];
  out.push(A.height ? ['height', false] : ['height', !sized || S.size?.applies === false]);
  if (S.budget) out.push(['triangles', false], ['file', built]); else out.push(['budget', !sized]);
  if (A.width) out.push(['width', false]);
  if (A.object?.colourBox) out.push(['colour', false]);
  if (A.fits) out.push(['fits', false]);
  for (const m of A.measures || []) out.push([m.name, false]);
  return out;
}
// the reads that count: a full checklist (every question yes, no or unsure, each after its evidence) from a named judge (ids compared trimmed,
// case-folded) who saw one of these pictures and one of the sheet's references, one read per judge -> [read]
// wideSha: with a dailies close-up, the wide picture each read must also name (its size question was read there)
export function countReads(reads, frameShas, refShas, wideSha = null) {
  const seen = new Set(), id = r => `${r.judge ?? ''}`.trim().toLowerCase(), frames = frameShas instanceof Set ? frameShas : new Set([frameShas]);
  return (Array.isArray(reads) ? reads : []).filter(r => r && QUESTIONS.every(q => ANSWERS.includes(r.answers?.[q]) && isEvidence(r.evidence?.[q])) && (typeof r.judge === 'string' || Number.isInteger(r.judge)) && id(r) !== ''
    && frames.has(r.frameSha256) && refShas.has(r.refSha256) && (!wideSha || r.wideSha256 === wideSha) && !seen.has(id(r)) && seen.add(id(r))).map(r => ({ ...r, judge: id(r) }));
}
// the pantry only grows: every row of before is in after, unchanged -> faults
export function pantryGrows(before, after) {
  const now = new Map((after.items || []).map(i => [i.id, JSON.stringify(i)]));
  return (before.items || []).filter(i => now.get(i.id) !== JSON.stringify(i)).map(i => `${i.id} ${now.has(i.id) ? 'changed' : 'removed'}`);
}
// every kept evidence file the base branch has is in the tree, byte for byte (git blob ids) -> faults
export function storeKept(base, { cwd = ROOT, dir = path.relative(ROOT, path.join(HERE, 'accepted')), env = process.env } = {}) {
  const git = (...a) => spawnSync('git', a, { cwd, env, encoding: 'utf8' });
  const ls = git('ls-tree', '-r', base, '--', dir);
  if (ls.status !== 0) return [`cannot read ${base}: ${ls.stderr.trim()}`];
  const out = [];
  for (const l of ls.stdout.split('\n').filter(Boolean)) {
    const [, blob, file] = l.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/) || [];
    if (!file) continue;
    if (!fs.existsSync(path.join(cwd, file))) { out.push(`${file} removed`); continue; }
    if (git('hash-object', file).stdout.trim() !== blob) out.push(`${file} changed`);
  }
  return out;
}
export async function loadPantry({ added = ADDED, compat = readRecord(path.join(KIT, 'kit/compat.json'), v => Array.isArray(v?.rows) || 'no rows list').value?.rows ?? [] } = {}) {
  // the catalog builds code props with a canvas; a canvas that draws nothing is enough to list them
  const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const { catalog } = await import('../kit/props/catalog.js');
  const rows = [];
  for (const p of catalog()) {
    const [place, s] = p.name.split('/');
    const nm = p.source === 'glb' ? readRecord(path.join(KIT, 'assets/props/manifest.json'), 'object').value?.props?.[s]?.name || s : s;
    rows.push({ id: p.name, cat: 'prop', name: p.name, words: [...new Set([...words(s), ...words(nm)])], forms: [words(s), words(nm)], era: ERA_ANY.has(p.name) ? 'any' : PLACE_ERA[place] || 'modern',
      accepted: 'test/unit/stick-props-catalog.test.mjs', place, size: p.size, from: 'kit/props/catalog.js' });
  }
  for (const f of fs.readdirSync(path.join(KIT, 'kit/sets'))) {
    const s = f.replace(/\.js$/, ''); if (!(s in SET_ERA)) continue;
    rows.push({ id: `set/${s}`, cat: 'set', name: s, words: words(`${s} ${SET_WORDS[s]}`), era: SET_ERA[s], accepted: null, from: `kit/sets/${f}` });
  }
  // wardrobe: garments, items, hats; accepted when the fits table holds a standing row for it
  const passOf = n => compat.some(r => (r.verdict === 'pass' || r.verdict === 'accepted') && r.pair.split('|').some(x => x.split(/[:+]/).includes(n)));
  const gsrc = src('kit/cast/garments.js');
  const block = name => { const i = gsrc.indexOf(`export const ${name} = {`); return gsrc.slice(i, gsrc.indexOf('\n};', i)); };
  const garments = [...block('GARMENTS').matchAll(/^ {2}([a-z]+):/gm), ...block('ITEMS').matchAll(/^ {2}([a-z]+)[:(]/gm)].map(m => m[1]);
  for (const g of new Set(garments)) rows.push({ id: `wardrobe/${g}`, cat: 'wardrobe', name: g, words: words(g), era: 'modern', accepted: passOf(g) ? 'kit/compat.json' : null, from: 'kit/cast/garments.js' });
  const { HAT_KINDS } = await import('../kit/cast/hats.js');
  for (const [k, v] of Object.entries(HAT_KINDS)) rows.push({ id: `wardrobe/hat-${k}`, cat: 'wardrobe', name: `${k} ${v.word}`, words: words(`${k} ${v.word}`), era: 'modern', accepted: passOf(k) ? 'kit/compat.json' : null, from: 'kit/cast/hats.js' });
  // hand props: usable only through a fits row that passes for the hand (kit/film.js must())
  for (const h of exportsOf('kit/cast/handprops.js', /^ {2}([a-zA-Z]+)\(\) \{/gm)) {
    const hand = compat.filter(r => r.kind === 'hand' && r.pair.split('|')[1] === h);
    const ok = hand.filter(r => r.verdict === 'pass' || r.verdict === 'accepted');
    rows.push({ id: `handprop/${h}`, cat: 'handprop', name: h, words: words(h.replace(/([A-Z])/g, ' $1')), forms: [words(h.replace(/([A-Z])/g, ' $1'))], era: HAND_ANY.has(h) ? 'any' : 'modern', accepted: ok.length ? 'kit/compat.json' : null,
      blocked: hand.filter(r => r.verdict === 'blocked').map(r => `${r.pair} ${r.verdict} (${r.number} ${r.unit.split(',')[0]})`), from: 'kit/cast/handprops.js' });
  }
  const fxsrc = fs.readdirSync(path.join(KIT, 'kit/fx')).map(f => src(`kit/fx/${f}`)).join('\n');
  for (const [fn, w] of Object.entries(FX)) if (fxsrc.includes(`export function ${fn}(`))
    rows.push({ id: `fx/${fn}`, cat: 'fx', name: w, words: words(w), era: 'any', accepted: null, from: 'kit/fx' });
  // the look layer the engine draws for every film
  const look = src('engine/look.js'), cast = src('engine/cast.js');
  if (look.includes('ShaftPass')) rows.push({ id: 'look/shafts', cat: 'look', name: 'haze light shafts', words: words('atmosphere haze air shaft beam volumetric'), era: 'any', accepted: null, from: 'engine/look.js ShaftPass' });
  if (cast.includes('export function contactTex')) rows.push({ id: 'look/contact', cat: 'look', name: 'contact shadow blob', words: words('contact shadow'), era: 'any', accepted: null, from: 'engine/cast.js contactTex' });
  if (look.includes('castShadow = true')) rows.push({ id: 'light/sun', cat: 'light', name: 'key light with shadow', words: words('key fill sun moon moonlight daylight backlight rim top front light'), era: 'any', accepted: 'engine/look.js', from: 'engine/look.js sun' });
  // station 5: every asset accept.mjs passed
  const items = readRecord(added, v => Array.isArray(v?.items) || 'no items list').value?.items.filter(i => i && typeof i === 'object') ?? [], built = await builtMeasures(items);
  for (const a of items) { const r = passed(a, path.join(path.dirname(added), 'accepted'), built); if (r && !rows.some(x => x.id === r.id)) rows.push({ ...r, from: path.relative(KIT, added) }); }
  return rows;
}
