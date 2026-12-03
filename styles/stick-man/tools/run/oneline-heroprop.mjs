// The heroprop layer (the ricksclips recipe): every line shows the one object its words name. The thing comes
// from the line's own words, never from the closed catalog; the asset stations (oneline-stations.mjs) find it in the pantry
// or make it and accept it (station 5); a thing they cannot give holds its line (no hero, logged), never a stand-in.
//   things  { L01: { thing: 'pink and yellow tablecloth', word: 'tablecloth' } }: the line's `thing`, else one model call
//   items   { <stations key of the thing>: { kit, via: 'have' | 'made', id } }: what the stations gave
//   heroes.json { v: 1, lines: things, items }: written into the film; --heroes <file> reads it back instead of the stations
import fs from 'node:fs'; import path from 'node:path';
import { resolveProp } from '#kit/props/catalog.js';
import { key } from '../../stations/lib.mjs';
import { needSlug } from './oneline-stations.mjs';

const norm = s => ` ${String(s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
export const said = (l, word) => !!norm(word).trim() && (norm(l.text).includes(norm(word)) || norm(l.see).includes(norm(word)));

export function thingsPrompt(plan) {
  const lines = plan.lines.map(l => ({ id: l.id, text: l.text, ...(l.see ? { see: l.see } : {}) }));
  return ['For each line of this reel, name the one object its picture shows close: an object the line\'s text or its picture note (see) names.',
    'Never a person, an animal or a place. Never a nearest stand-in: the object the words name.',
    'thing: the object\'s name with the colour or kind the words give it ("pink and yellow tablecloth"); every line that shows the same object uses the same thing, even when its words call it something else ("it", "the red one", "the cloth").',
    'Two different objects never share their last word: name the kind exactly ("pink and gold capote" and "red muleta", never two capes).',
    'word: the word of the line\'s text or see that names the object, copied exactly as written there.',
    'ref: 2-4 words to search Wikimedia Commons for a photo of that real object where the story has it ("umbrella rain street"), never a word with another common meaning on its own.',
    'A line whose words name no object: {"thing": null, "word": null}.',
    `Reply with JSON only, one key per line id: ${JSON.stringify({ L01: { thing: 'red umbrella', word: 'umbrella', ref: 'red umbrella rain' } })}`, '',
    `LINES: ${JSON.stringify(lines)}`].join('\n');
}

export function thingFaults(plan, things) {
  const E = [];
  for (const l of plan.lines) {
    const t = things?.[l.id];
    if (!t || typeof t !== 'object') { E.push(`${l.id}: no thing`); continue; }
    if (t.thing == null && t.word == null) continue;
    if (typeof t.thing !== 'string' || !key(t.thing)) E.push(`${l.id}: thing "${t.thing}" names no object`);
    if (typeof t.word !== 'string' || !said(l, t.word)) E.push(`${l.id}: word "${t.word}" is not in the line's text or see`);
    if (t.ref != null && (typeof t.ref !== 'string' || !t.ref.trim())) E.push(`${l.id}: ref must be search words`);
  }
  const byKey = {};
  for (const l of plan.lines) { const t = things?.[l.id]?.thing; if (typeof t === 'string' && key(t)) (byKey[key(t)] ||= new Set()).add(t); }
  for (const [k, ts] of Object.entries(byKey)) if (ts.size > 1) E.push(`${[...ts].map(t => `"${t}"`).join(' and ')} are one need to the stations (both "${k}"): name the kinds apart`);
  return E;
}

/** a line's own `thing`, else one model call, repaired once */
export function nameThings(plan, ask) {
  const own = Object.fromEntries(plan.lines.filter(l => l.thing !== undefined).map(l => [l.id, l.thing]));
  if (plan.lines.every(l => own[l.id] !== undefined)) { const E = thingFaults(plan, own); if (E.length) throw new Error(`the plan's things: ${E.join('; ')}`); return { things: own, calls: 0 }; }
  const P = thingsPrompt(plan), parse = r => { const s = String(r || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); return JSON.parse(s.slice(a, b + 1)); };
  let reply = ask(P), things = null, E;
  try { things = parse(reply); E = thingFaults(plan, things); } catch (e) { E = [`the reply is not JSON: ${e.message}`]; }
  if (!E.length) return { things, calls: 1 };
  reply = ask(`${P}\n\nYour last reply:\n${reply}\n\nIt has these faults; fix every one and reply with the whole JSON again:\n- ${E.join('\n- ')}`);
  things = parse(reply); E = thingFaults(plan, things);
  if (E.length) throw new Error(`the things still have faults after one repair: ${E.join('; ')}`);
  return { things, calls: 2 };
}

export function needsPlan(plan, things) {
  const P = structuredClone(plan);
  for (const l of P.lines) if (things[l.id]?.thing) l.must_show = [...(l.must_show || []), { kind: 'prop', name: things[l.id].thing }];
  return P;
}

/** a need the shot check settled counts as have; one made and accepted is found again as its pantry row. kitOf maps a
 *  pantry id to the kit name of an accepted code-built row */
export function itemsOf(rows, order, kitOf) {
  const items = {};
  for (const s of order?.shots || []) for (const n of s.needs || [])
    if (n.status === 'have' && (n.cat === 'prop' || n.cat === 'handprop')) { const id = n.via?.[0], kit = id?.startsWith('accepted/') ? kitOf(id) : id;
      if (kit) items[key(n.name)] ??= { kit, via: 'have', id }; }
  for (const r of rows || []) if (r.station === 'pantry' && r.state === 'PASS' && r.kit) for (const n of r.names || []) items[key(n)] ??= { kit: r.kit, via: 'made', id: r.note };
  return items;
}

const exists = kit => { try { resolveProp(kit); return true; } catch { return false; } };
/** Mutates the plan. A line whose thing the stations did not give is held: no hero, no insert, the reason kept. */
export function placeHeroes(plan, { lines, items }) {
  const held = {};
  for (const l of plan.lines) {
    const t = lines[l.id], it = t?.thing && items[key(t.thing)];
    if (it && exists(it.kit)) { l.hero = it.kit; l.insert = true; delete l.held; continue; }
    held[l.id] = !t?.thing ? 'the words name no object' : it ? `${it.kit} is not in the kit catalog` : `the stations gave no ${t.thing}`;
    l.held = held[l.id]; l.insert = false;
  }
  return held;
}

/** any other prop a line promises than the item its thing got is a swap */
export function swapFaults(plan, promises, { lines, items }) {
  const E = [];
  for (const l of plan.lines) {
    const t = lines[l.id], want = t?.thing ? items[key(t.thing)]?.kit : null;
    for (const p of promises.filter(p => p.line === l.id && p.kind === 'prop' && p.name !== want))
      E.push(`${l.id}: the words name ${t?.thing ? `"${t.thing}"` : 'no object'}${t?.word ? ` ("${t.word}")` : ''}; the picture shows ${p.name}${want ? `, not ${want}` : ''}`);
  }
  return E;
}

export const table = (plan, { lines, items }, promises) => plan.lines.map(l => ({ line: l.id, thing: lines[l.id]?.thing ?? null, word: lines[l.id]?.word ?? null,
  shown: [...new Set(promises.filter(p => p.line === l.id && p.kind === 'prop').map(p => p.name))], ...(l.held ? { held: l.held } : {}),
  via: lines[l.id]?.thing ? items[key(lines[l.id].thing)]?.via ?? null : null }));

export const writeHeroes = (FILM, heroes) => fs.writeFileSync(path.join(FILM, 'stations', 'heroes.json'), JSON.stringify({ v: 1, ...heroes }, null, 1) + '\n');
export function readHeroes(file, plan) {
  const H = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (H.v !== 1 || !H.lines || !H.items) throw new Error(`${file}: not a heroes file ({ v: 1, lines, items })`);
  const E = thingFaults(plan, H.lines); if (E.length) throw new Error(`${file} does not fit the script: ${E.join('; ')}`);
  return { lines: H.lines, items: H.items };
}

export const REF_READS = 16;
export const REF_SYSTEM = 'You check reference photos for a prop maker. Answer with one JSON object only.';
const COLOURS = new Set('red blue green yellow pink orange purple violet black white grey gray brown gold golden silver lilac navy'.split(' '));
const coloursOf = thing => String(thing).toLowerCase().split(/[^a-z]+/).filter(w => COLOURS.has(w));
const refAsk = (thing, colours) => `Does this photo show a ${key(thing)}, the object itself, big enough to see its shape and colour` +
  `${colours.length ? `, its main colour one of: ${colours.join(', ')}` : ''}? Its style, era and setting do not matter. Reply exactly: {"why":"<what the photo shows>","shows":"yes|no"}`;
/** the searches for a thing, best first: its ref words, its own words, each of its colours with its kind, its kind alone */
export function refQueries(thing, ref) {
  const k = key(thing);
  return [...new Set([ref, thing, ...coloursOf(thing).map(c => `${c} ${k}`), k].filter(Boolean))];
}
/** reference photos from Wikimedia Commons, searched by refQueries; a photo is kept only when a judge says it shows the thing,
 *  in one of its colours (its setting is station 5's era question). Saved as FILM/stations/herorefs/<need>.jpg */
export async function fetchRefs(FILM, lines, { fetcher, ask } = {}) {
  const { fetchRef } = await import('../../stations/places.mjs'), dir = path.join(FILM, 'stations', 'herorefs'), log = {};
  ask ||= (await import('../review/claude_headless.mjs')).claudeJson;
  const img = f => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(f).toString('base64') } });
  for (const thing of new Set(Object.values(lines).map(t => t?.thing).filter(Boolean))) {
    const out = path.join(dir, `${needSlug(thing)}.jpg`), ref = Object.values(lines).find(t => t?.thing === thing && t.ref)?.ref;
    if (fs.existsSync(out)) continue;
    let f = { error: 'no ref words' }; const reads = [];
    const vet = async (file, title) => { if (reads.length >= REF_READS) return false; const r = await ask([img(file), { type: 'text', text: refAsk(thing, coloursOf(thing)) }], REF_SYSTEM).catch(e => ({ error: String(e.message).slice(0, 200) }));
      reads.push({ title, shows: r.shows ?? null, why: r.why ?? r.error, cost_usd: r.cost_usd ?? 0 }); return r.shows === 'yes'; };
    for (const q of refQueries(thing, ref)) if ((f = await fetchRef(q, out, { colours: true, vet, ...(fetcher ? { fetcher } : {}) })).url) break;
    log[thing] = { q: f.q ?? null, url: f.url ?? null, ...(f.error ? { error: f.error } : {}), reads };
  }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'SOURCES.json'), JSON.stringify(log, null, 1) + '\n');
  return dir;
}
