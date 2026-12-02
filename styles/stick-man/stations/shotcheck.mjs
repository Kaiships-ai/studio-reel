// Station 4's shot check (Kai 02/12, option B): a lookup candidate (stations/lookup.mjs) becomes HAVE for a need only when
// this check passes for THAT need in THAT film. Two layers, both must pass; a check with nothing to read is UNMEASURED,
// never a pass, and only PASS makes HAVE:
//  1. CODE, from the candidate's identity card (stations/identity.json; a station-5 asset carries its own): the film's era
//     is one of the card's (the bible's era must be period or modern: anything else is held); a card bound to one film
//     answers only in it; a size code can measure (the need's real size from spec.mjs REAL_CM against the catalog row's
//     height; a two-hand piece for a hand prop need only when that name is on its card). A row with no card: UNMEASURED.
//  2. THE FILM'S DAILIES (the candidate beside kit figures in the film's look, tools/run/dailies.mjs), judged by
//     stations/judge.mjs against the film's reference frame: distinct judges answer the checklist after the evidence, each
//     read naming the still and the reference by sha256; colour, size and era block (judge.BLOCKING; era asked against the
//     bible's own era words, so "the 90s office" is judged as the 90s). The object question also blocks when the lookup
//     found the row only by its id's word (nobody checked what it is) or the film describes the need (a detail may say it
//     is another thing).
// A record (films/<film>/shotcheck/<need>--<code>.json) keeps the reads, the files they saw, and the bible era, era words
// and need description they answered for (any of them changed: UNMEASURED, check again); the verdict is derived from it
// here every time, with today's cards and bible, never read from a stored state. A station-5 asset is a candidate like any
// row: its acceptance was against its spec sheet, not this need's current words.
//   node styles/stick-man/stations/shotcheck.mjs films/<name> --need '<cat>|<name>' --code <pantry id> --dailies <dir> --ref <frame> (--judge 3 | --reads <json>)
//   -> exit 0 PASS (the need is HAVE on the next order sheet), 1 FAIL (the need is ordered new), 2 UNMEASURED
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, readJson, sha256, imageSize } from './lib.mjs';
import { cardOf, cardNames, needName, described, ERAS, key } from './lookup.mjs';
import { BLOCKING, OBJECT_JUDGES, objectVerdict, askObject } from './judge.mjs';
import { countReads } from './pantry.mjs';
import { sizeOf } from './spec.mjs';

export const DIR = 'shotcheck';
const C = (state, why, value = null) => ({ state, why, value });
// a catalog row's height in cm (catalog sizes are width, depth, height in metres)
const heightCm = row => row.from === 'kit/props/catalog.js' && Array.isArray(row.size) && Number.isFinite(row.size[2]) ? row.size[2] * 100 : null;

// the code layer -> { card, era, film, size, by }
export function codeChecks(need, row, { era, film = null, cards = null } = {}) {
  const card = cardOf(row, cards), { name } = needName(need), by = card && cardNames(card, film).includes(name) ? 'card' : 'id';
  const out = { by, card: card ? C('PASS', card.is) : C('UNMEASURED', 'no identity card: what it is, its era and film are unknown') };
  out.era = !ERAS.includes(era) ? C('UNMEASURED', `the bible's era is not period or modern (${era})`) : !card ? C('UNMEASURED', 'no card')
    : card.era.includes(era) ? C('PASS', `${era} on its card`) : C('FAIL', `a ${card.era.join('/')} piece in a ${era} film`);
  out.film = !card ? C('UNMEASURED', 'no card') : !card.film || card.film === film ? C('PASS', card.film ? `${card.film}'s own piece` : 'any film')
    : C('FAIL', `${card.film}'s own piece, not ${film}'s`);
  const want = need.cat === 'prop' || need.cat === 'handprop' ? sizeOf(need.name) : null, h = heightCm(row);
  if (need.cat === 'handprop' && card?.hands === 2 && by !== 'card') out.size = C('FAIL', `a two-hand piece (${card.is}) for a hand prop found by its id's word`);
  else if (want && h != null) { const lo = want.cm[0] / want.tol, hi = want.cm[1] * want.tol;
    out.size = h >= lo && h <= hi ? C('PASS', `${want.kind} ${want.cm.join('-')} cm`, +h.toFixed(1)) : C('FAIL', `${h.toFixed(0)} cm against a ${want.kind}'s ${want.cm.join('-')} cm`, +h.toFixed(1)); }
  else out.size = C('N/A', 'nothing code can measure: the judges\' size question decides');
  return out;
}
// which judge questions block for this candidate
export const blockFor = (need, by) => by === 'card' && !described(need) ? [...BLOCKING] : ['object', ...BLOCKING];

// a record is data: any file it names that is missing, a folder or unreadable is not kept (review 3 of #269), never a crash
const pic = f => { try { const z = fs.statSync(f).isFile() && imageSize(f); return !!z && z.w >= 64 && z.h >= 64; } catch { return false; } };
const kept = e => { try { const f = e && typeof e.file === 'string' && path.resolve(ROOT, e.file); return !!f && fs.statSync(f).isFile() && sha256(f) === e.sha256; } catch { return false; } };
export const needKey = need => `${need.cat}|${key(need.name)}`;
// only strings count: anything else in a record is a description nobody judged
const detailKey = d => !Array.isArray(d) ? '' : d.every(x => typeof x === 'string') ? d.map(x => x.trim()).filter(Boolean).join(' ; ') : null;
const text = t => t == null ? '' : typeof t === 'string' ? t : null;
// the verdict for one candidate from its record (null: never checked) -> { state, code, judge }
export function verdict(need, row, ctx, rec) {
  const code = codeChecks(need, row, ctx), cs = ['card', 'era', 'film', 'size'].map(k => code[k].state);
  let judge = { state: 'UNMEASURED', why: 'no shot check yet: render the dailies and judge them' };
  if (rec) {
    const files = Array.isArray(rec.dailies) ? [...rec.dailies, rec.ref] : [];
    if (!Array.isArray(rec.dailies) || !rec.dailies.every(d => d && typeof d === 'object') || !rec.ref || typeof rec.ref !== 'object') judge = { state: 'UNMEASURED', why: 'a malformed record' };
    else if (rec.film !== ctx.film || rec.need !== needKey(need) || rec.code !== row.id) judge = { state: 'UNMEASURED', why: 'the record is for another film, need or code' };
    // the judges answered for one bible era and one description of the need: a changed bible or detail is a new check (review 1 of #269)
    else if ((rec.era ?? null) !== (ctx.era ?? null) || text(rec.eraText) === null || text(rec.eraText) !== text(ctx.eraText) || detailKey(rec.detail) === null || detailKey(rec.detail) !== detailKey(need.detail)) judge = { state: 'UNMEASURED', why: 'judged under another bible era or need description: check again' };
    else if (!rec.dailies?.length || !files.every(kept) || !rec.dailies.every(d => pic(path.resolve(ROOT, d.file)))) judge = { state: 'UNMEASURED', why: 'a dailies still or the reference is missing or changed' };
    else {
      const reads = countReads(rec.reads, new Set(rec.dailies.map(d => d.sha256)), new Set([rec.ref.sha256]));
      judge = objectVerdict(reads, OBJECT_JUDGES, blockFor(need, code.by));
    }
  }
  const all = [...cs, judge.state];
  return { state: all.includes('FAIL') ? 'FAIL' : all.includes('UNMEASURED') ? 'UNMEASURED' : 'PASS', code, judge };
}

// a film's records, by need and code
export function loadRecords(filmDir) {
  const d = path.join(filmDir, DIR), out = new Map();
  if (!filmDir || !fs.existsSync(d)) return out;
  for (const f of fs.readdirSync(d).filter(f => f.endsWith('.json'))) { let r; try { r = readJson(path.join(d, f)); } catch { continue; }
    if (r && typeof r.need === 'string' && typeof r.code === 'string') out.set(`${r.need}@${r.code}`, r); }
  return out;
}
// one need, its candidates, the film's records -> { status: 'have' | 'candidate' | 'missing', via, check, checked }
//   have: the first candidate whose check passed; candidate: none passed yet and some still pass the code layer (render
//   their dailies); missing: every candidate failed (the need is ordered new)
export function settle(need, candidates, ctx, records = new Map()) {
  const checked = [];
  for (const c of candidates) {
    // a record that still breaks the check is no check: UNMEASURED, never a crash of the order sheet
    let V; try { V = verdict(need, c.row, ctx, records.get(`${needKey(need)}@${c.id}`)); }
    catch (e) { V = { state: 'UNMEASURED', code: codeChecks(need, c.row, ctx), judge: { state: 'UNMEASURED', why: `an unreadable record: ${String(e?.message).slice(0, 80)}` } }; }
    checked.push({ id: c.id, by: c.by, state: V.state, code: Object.fromEntries(['card', 'era', 'film', 'size'].map(k => [k, V.code[k].state])), why: [...['card', 'era', 'film', 'size'].map(k => V.code[k]).filter(x => x.state === 'FAIL' || x.state === 'UNMEASURED').map(x => x.why), V.judge.state !== 'PASS' ? V.judge.why || `judges: ${V.judge.state}` : null].filter(Boolean) });
    if (V.state === 'PASS') return { status: 'have', via: [c.id], checked };
  }
  // still open: no code check failed (the judges may pass it once its dailies are rendered)
  const open = checked.filter(c => !Object.values(c.code).includes('FAIL') && c.state !== 'FAIL');
  return open.length ? { status: 'candidate', check: open.map(c => c.id), checked } : { status: 'missing', checked };
}

// ---- CLI: run the check for one need and one candidate, write its record
// run after this module has finished loading: breakdown.mjs imports this file, so a top-level await on it would deadlock
if (import.meta.url === `file://${process.argv[1]}`) setImmediate(main);
async function main() {
  const [filmArg, ...rest] = process.argv.slice(2), arg = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
  try {
    const { readBible, eraOf } = await import('./breakdown.mjs'), { loadPantry } = await import('./pantry.mjs');
    const filmDir = path.resolve(filmArg || ''), [cat, name] = String(arg('--need') || '').split('|'), codeId = arg('--code');
    const bfile = [path.join(filmDir, 'bible/WORLD.md'), path.join(filmDir, 'WORLD.md')].find(f => fs.existsSync(f));
    if (!bfile || !cat || !name || !codeId) { console.error('usage: shotcheck.mjs films/<name> --need "<cat>|<name>" --code <id> --dailies <dir> --ref <frame> (--judge 3 | --reads <json>)'); process.exit(2); }
    const B = readBible(bfile), era = eraOf(B), film = (() => { try { return readJson(path.join(filmDir, 'storyboard.json')).film; } catch { return null; } })() || path.basename(filmDir);
    const P = await loadPantry(), row = P.find(p => p.id === codeId);
    // the need as the order sheet reads it (its detail from the bible), unless --detail says otherwise
    const { breakdown } = await import('./breakdown.mjs'), probe = { cat, name };
    const seen0 = (await breakdown(filmDir, { pantry: P }).catch(() => ({ shots: [] }))).shots.flatMap(s => s.needs).find(n => needKey(n) === needKey(probe));
    const need = { cat, name, detail: arg('--detail') != null ? arg('--detail').split(';').filter(Boolean) : seen0?.detail || [] };
    if (!row) { console.error(`no pantry row ${codeId}`); process.exit(2); }
    const D = arg('--dailies') && path.resolve(arg('--dailies')), ref = arg('--ref') && path.resolve(arg('--ref'));
    const stills = D && fs.existsSync(D) ? fs.readdirSync(D).filter(f => /\.(jpe?g|png)$/i.test(f)).sort().map(f => path.join(D, f)) : [];
    const rec = { v: 1, film, need: needKey(need), code: codeId, era, eraText: B.era || B.place || '', detail: need.detail, dailies: stills.map(f => ({ file: path.relative(ROOT, f), sha256: sha256(f) })),
      ref: ref && fs.existsSync(ref) ? { file: path.relative(ROOT, ref), sha256: sha256(ref) } : null, reads: [], at: new Date().toISOString() };
    const seen = stills.find(f => /strip\.(jpe?g|png)$/i.test(f)) || stills[0];
    if (arg('--reads')) { try { rec.reads = readJson(arg('--reads')).reads || []; } catch { rec.reads = []; } }
    else if (+arg('--judge') > 0 && seen && rec.ref) {
      const spec = { name, cat, era: rec.eraText || era, detail: need.detail, size: sizeOf(name) || null };
      rec.reads = await askObject(spec, ref, seen, +arg('--judge'));
    }
    const out = path.join(filmDir, DIR, `${key(`${cat} ${name}`).replace(/ /g, '-')}--${codeId.replace(/[^a-zA-Z0-9]+/g, '-')}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(rec, null, 1));
    const V = verdict(need, row, { era, film, eraText: rec.eraText }, rec);
    console.log(`${V.state} ${needKey(need)} <- ${codeId} (${path.relative(ROOT, out)})`);
    for (const k of ['card', 'era', 'film', 'size']) console.log(`  ${k}: ${V.code[k].state} ${V.code[k].why}`);
    console.log(`  judges: ${V.judge.state} ${JSON.stringify(V.judge.questions || V.judge.why)}`);
    process.exit(V.state === 'PASS' ? 0 : V.state === 'FAIL' ? 1 : 2);
  } catch (e) { console.error(e.message); process.exit(2); }
}
