// Station 4, two layers (Kai 02/12, option B): stations/lookup.mjs only SUGGESTS candidates (never HAVE); a candidate is
// HAVE only after the film's shot check passes for that need (stations/shotcheck.mjs: the identity card's era, film and
// size by code, then the film's dailies judged on colour, size and era by stations/judge.mjs; the object question too for
// a row found only by its id's word). The wrong objects #262's and #264's third reviews found may come back as candidates
// and must end NOT HAVE after the check, even when every judge says yes; with the check skipped they would be HAVE
// (control). On the 10-topic gold set the check leaves false HAVE 0.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/station4/gold.json'), 'utf8'));
const { lookup, loadCards, key, ERAS } = await import('../../styles/stick-man/stations/lookup.mjs');
const { codeChecks, settle, verdict } = await import('../../styles/stick-man/stations/shotcheck.mjs');
const { eraOf, resolve } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { core } = await import('../../styles/stick-man/stations/lib.mjs');
const { records, shotRecord } = await import('./stick-stations-shotfix.mjs');
const CARDS = loadCards(), LIVE = await loadPantry();
const LABEL = new Map(G.labels.map(l => [l.k, l]));
// measured on this card file: the gold codes found after the check (#262: 281 with no check, #264: 110)
const FOUND_FLOOR = Number(fs.readFileSync(path.join(ROOT, 'test/fixtures/station4/found-floor.txt'), 'utf8'));
const OPEN = ['PASS', 'N/A'];

// the gold set has no dailies: model the judges. 'card': colour, size and era pass (code cannot see them), the object
// question is unknown (UNMEASURED) where it blocks; 'all': every judge says yes to everything (the upper bound on HAVE)
const judged = (n, c, judges) => { const k = codeChecks(n, c.row, { era: n.era, film: n.topic });
  return ['card', 'era', 'film', 'size'].every(x => OPEN.includes(k[x].state)) && (judges === 'all' || (k.by === 'card' && !(n.detail || []).some(d => String(d).trim()))); };
const afterCheck = (pantry, judges) => n => { const L = lookup(n, pantry, n.era, { film: n.topic }); assert.ok(['CANDIDATE', 'NEW'].includes(L.state)); assert.equal(L.code, undefined, 'the lookup never names a code');
  return L.candidates.find(c => judged(n, c, judges))?.id ?? 'new'; };
const skipCheck = pantry => n => lookup(n, pantry, n.era, { film: n.topic }).candidates[0]?.id ?? 'new';

// every need (weighted by how often its topic needs it) against its gold label
function score(pick) {
  const R = { falseHave: [], hard: [], miss: 0, found: 0, gold: 0 };
  for (const n of G.needs) {
    const g = LABEL.get(n.k); assert.ok(g, `no gold label for ${n.k}`);
    const c = pick(n);
    if (g.label === 'hard') { if (c !== 'new') R.hard.push(`${n.topic} ${n.k} -> ${c}`); continue; }
    if (g.label === 'code') { R.gold += n.n; if (g.codes.includes(c)) R.found += n.n; else if (c === 'new') R.miss += n.n; else R.falseHave.push(`${n.topic} ${n.k} -> ${c} (gold ${g.codes})`); }
    else if (c !== 'new') R.falseHave.push(`${n.topic} ${n.k} -> ${c} (gold new)`);
  }
  return R;
}

test('gold set (judges modelled, no real read): after the check false HAVE is 0, every hard case stays Kai\'s, and it finds its floor', () => {
  assert.equal(G.labels.length, new Set(G.needs.map(n => n.k)).size, 'one gold label per need');
  assert.equal(new Set(G.needs.map(n => n.topic)).size, 10, 'ten topics');
  assert.equal(G.labels.filter(l => l.label === 'hard').length, 20, 'the 20 hard cases for Kai');
  const R = score(afterCheck(G.pantry, 'card'));
  assert.deepEqual(R.falseHave, [], 'a code the gold set does not give is a wrong object on screen');
  assert.deepEqual(R.hard, [], 'a hard case is Kai\'s pick');
  assert.ok(R.found >= FOUND_FLOOR, `found ${R.found} of ${R.gold}, under the floor ${FOUND_FLOOR}`);
  // the upper bound: judges who say yes to the object question too find more, and the fence is what they must refuse
  const U = score(afterCheck(G.pantry, 'all'));
  assert.ok(U.found >= R.found);
  assert.deepEqual(U.falseHave, ['hm-ep01 prop|fence|modern -> outdoor/fence (gold new)', 'bulls prop|fence|modern -> outdoor/fence (gold new)'],
    'only the object judges stand between a modern film\'s fence and rick\'s rustic one (a row found by its id\'s word: object blocks)');
});

test('gold set: control, with the check skipped the first candidate is a false HAVE (must fail)', () => {
  const R = score(skipCheck(G.pantry));
  assert.ok(R.falseHave.length > 0, 'candidates are suggestions: some are the wrong thing');
  assert.throws(() => assert.deepEqual(R.falseHave, []), { name: 'AssertionError' });
});

// the third reviews' wrong objects, each a candidate, each NOT HAVE after the check even when every judge says yes
const WRONG = [
  // [what, need, film era, film, the wrong code it may get]
  ['a smartphone in a medieval film', { cat: 'handprop', name: 'phone' }, 'period', 'f', 'handprop/phone'],
  ['a smartphone prop in a medieval film', { cat: 'prop', name: 'smartphone' }, 'period', 'f', 'misc/smartphone'],
  ['a flat TV in a medieval film', { cat: 'prop', name: 'tv' }, 'period', 'f', 'kitchen-home/tv'],
  ['a flat TV in a 90s office', { cat: 'prop', name: 'tv' }, eraOf({ era: 'the 90s office' }), 'f', 'kitchen-home/tv'],
  ['a flat TV in a Y2K office', { cat: 'prop', name: 'tv' }, eraOf({ era: 'Y2K office' }), 'f', 'kitchen-home/tv'],
  ['a flat TV in a retro office', { cat: 'prop', name: 'tv' }, eraOf({ era: 'retro office' }), 'f', 'kitchen-home/tv'],
  ['the 42 cm two-hand crate as a hand box', { cat: 'handprop', name: 'box' }, 'modern', 'f', 'handprop/box'],
  ['the 42 cm two-hand crate as a medieval hand box', { cat: 'handprop', name: 'box' }, 'period', 'f', 'handprop/box'],
  ["rick's gothic oak door in medieval Japan", { cat: 'prop', name: 'door' }, eraOf({ era: 'Medieval Japan' }), 'f', 'hall/door'],
  ["rick's gothic oak door in medieval China", { cat: 'prop', name: 'door' }, eraOf({ era: 'medieval China, a Song dynasty town' }), 'f', 'hall/door'],
  ["rick's seismoscope jar as a generic jar", { cat: 'prop', name: 'jar' }, 'period', 'other', 'hall/jar'],
  ["rick's bronze ball as a ball", { cat: 'prop', name: 'ball' }, 'period', 'other', 'hall/ball'],
  ["rick's toad as a frog", { cat: 'prop', name: 'frog' }, 'period', 'other', 'hall/frog'],
  ["rick's dragon head in another film", { cat: 'prop', name: 'gold dragon head' }, 'period', 'other', 'castle/dragon-head'],
  ['a megaphone in a medieval film', { cat: 'handprop', name: 'megaphone' }, 'period', 'f', 'handprop/megaphone'],
  ['a balloon in a medieval film', { cat: 'handprop', name: 'balloon' }, 'period', 'f', 'handprop/balloon'],
  ['a modern bench in a period film', { cat: 'prop', name: 'bench' }, 'period', 'f', 'street/bench'],
];

test('review 3 wrong objects (#262, #264): each may be a candidate, each ends NOT HAVE after the check though every judge says yes', () => {
  for (const [what, need, era, film, wrong] of WRONG) {
    const L = lookup(need, LIVE, era, { film });
    assert.ok(L.candidates.some(c => c.id === wrong), `${what}: ${wrong} is a candidate (the lookup only suggests)`);
    const R = records(film, L.candidates.map(c => [need, c.id]), undefined, { era });   // every candidate checked, every judge saying yes
    const S = settle(need, L.candidates, { era, film }, R);
    assert.ok(!(S.status === 'have' && S.via[0] === wrong), `${what}: ${wrong} is HAVE after the check`);
    assert.ok(S.checked.find(c => c.id === wrong).state !== 'PASS', `${what}: ${wrong}'s check passed`);
    // through the order sheet's resolve too
    const r = resolve({ ...need, detail: [] }, LIVE, era, '', { film, records: R });
    assert.ok(!(r.status === 'have' && r.via[0] === wrong), `${what}: resolve says ${r.status} ${r.via}`);
  }
});

// the wrong codes that end HAVE when the candidates are settled this way (every candidate checked, every judge yes)
const wrongHave = settleBy => WRONG.filter(([, need, era, film, wrong]) => { const L = lookup(need, LIVE, era, { film });
  const S = settleBy(need, L.candidates, { era, film }, records(film, L.candidates.map(c => [need, c.id]), undefined, { era }));
  return S.status === 'have' && S.via[0] === wrong; }).map(w => w[0]);
const skip = (need, C) => ({ status: 'have', via: [C[0].id] });
test('review 3 wrong objects: control, the same candidates with the check skipped are HAVE (must fail)', () => {
  assert.deepEqual(wrongHave(settle), []);
  const S = wrongHave(skip);
  assert.ok(S.length >= WRONG.length - 4, `with the check skipped most of them are HAVE: ${S.length} of ${WRONG.length}`);
  assert.throws(() => assert.deepEqual(S, []), { name: 'AssertionError' });
  // a check that only asks the judges (cards blind to era, film and hands) lets the code-caught ones through
  const blind = Object.fromEntries(Object.entries(CARDS).map(([k, c]) => [k, { ...c, era: [...ERAS], film: null, hands: 1 }]));
  const judgesOnly = WRONG.filter(([, need, era, film, wrong]) => verdict(need, LIVE.find(p => p.id === wrong), { era: era || 'period', film, cards: blind }, shotRecord(film, need, wrong, undefined, { era: era || 'period' })).state === 'PASS');
  assert.ok(judgesOnly.length > 0, 'without the card\'s era, film and hands the judges alone pass some of them');
});

test('the judges are the second layer: era and colour block, object blocks for a row found by its id\'s word or a described need', () => {
  const tv = { cat: 'prop', name: 'tv' }, row = LIVE.find(p => p.id === 'kitchen-home/tv');
  const ctx = { era: 'modern', film: 'f' };
  assert.equal(verdict(tv, row, ctx, shotRecord('f', tv, row.id)).state, 'PASS', 'a card-named TV in a modern film, judges yes');
  assert.equal(verdict(tv, row, ctx, null).state, 'UNMEASURED', 'no shot check yet: never HAVE');
  for (const q of ['era', 'colour', 'size']) assert.equal(verdict(tv, row, ctx, shotRecord('f', tv, row.id, { [q]: 'no' })).state, 'FAIL', `${q} no blocks`);
  // "the 90s office" read as modern by a phrase the code list missed still meets a judge asked the bible's own words
  assert.equal(verdict(tv, row, ctx, shotRecord('f', tv, row.id, { era: 'no' })).state, 'FAIL', 'the era judge stops a flat TV the code let through');
  assert.equal(verdict(tv, row, ctx, shotRecord('f', tv, row.id, { object: 'no' })).state, 'PASS', 'object is advisory for a card name (judge.mjs: it said no to the pendulum Kai passed)');
  assert.equal(verdict({ ...tv, detail: ['a cracked tube television'] }, row, ctx, shotRecord('f', { ...tv, detail: ['a cracked tube television'] }, row.id, { object: 'no' })).state, 'FAIL', 'a described need: object blocks');
  const fence = { cat: 'prop', name: 'fence' }, frow = LIVE.find(p => p.id === 'outdoor/fence');
  assert.equal(codeChecks(fence, frow, ctx).by, 'id', 'a bare fence is not on the rustic fence\'s card');
  assert.equal(verdict(fence, frow, ctx, shotRecord('f', fence, frow.id, { object: 'no' })).state, 'FAIL', 'found by its id: the object judges block');
  assert.equal(verdict(fence, frow, ctx, shotRecord('f', fence, frow.id, { object: 'unsure' })).state, 'UNMEASURED', 'no majority is never a pass');
});

test('a record counts only for its film, need and code, on the files it saw, from distinct judges; its verdict is derived, never read', () => {
  const tv = { cat: 'prop', name: 'tv' }, row = LIVE.find(p => p.id === 'kitchen-home/tv'), ctx = { era: 'modern', film: 'f' };
  const ok = shotRecord('f', tv, row.id);
  assert.equal(verdict(tv, row, ctx, { ...ok, film: 'g' }).judge.state, 'UNMEASURED', 'another film\'s check');
  assert.equal(verdict(tv, row, ctx, { ...ok, code: 'office/tv' }).judge.state, 'UNMEASURED', 'another code\'s check');
  assert.equal(verdict({ cat: 'prop', name: 'television' }, row, ctx, ok).judge.state, 'UNMEASURED', 'another need\'s check');
  const moved = shotRecord('f', tv, row.id); fs.appendFileSync(moved.dailies[0].file, 'changed');
  assert.equal(verdict(tv, row, ctx, moved).judge.state, 'UNMEASURED', 'a still changed after the judges saw it');
  const one = shotRecord('f', tv, row.id); one.reads = one.reads.map(r => ({ ...r, judge: 'same' }));
  assert.equal(verdict(tv, row, ctx, one).judge.state, 'UNMEASURED', 'one judge three times');
  const blind = shotRecord('f', tv, row.id); blind.reads = blind.reads.map(r => ({ ...r, frameSha256: 'f'.repeat(64) }));
  assert.equal(verdict(tv, row, ctx, blind).judge.state, 'UNMEASURED', 'reads of another picture');
  assert.equal(verdict(tv, row, { ...ctx, era: 'period' }, ok).judge.state, 'UNMEASURED', 'judged under another bible era (review 1 of #269)');
  assert.equal(verdict(tv, row, { ...ctx, eraText: 'the 90s office' }, ok).judge.state, 'UNMEASURED', 'judged under other era words');
  assert.equal(verdict({ ...tv, detail: ['a cracked tube television'] }, row, ctx, ok).judge.state, 'UNMEASURED', 'judged for another description');
  assert.equal(verdict(tv, row, { ...ctx, eraText: 'today' }, shotRecord('f', tv, row.id, undefined, { eraText: 'today' })).state, 'PASS', 'the same words pass');
  const stamped = { ...shotRecord('f', tv, row.id, { era: 'no' }), state: 'PASS', verdict: 'PASS' };
  assert.equal(verdict(tv, row, ctx, stamped).state, 'FAIL', 'a stored PASS is not read');
  const nopic = shotRecord('f', tv, row.id); fs.writeFileSync(nopic.dailies[0].file, 'x'); nopic.dailies[0].sha256 = crypto.createHash('sha256').update(fs.readFileSync(nopic.dailies[0].file)).digest('hex');
  assert.equal(verdict(tv, row, ctx, nopic).judge.state, 'UNMEASURED', 'a still that is not a picture');
});

test('code layer: era from the card, held when the bible says neither; a film\'s own piece only in it; no card is never HAVE; an accepted asset needs its check too', () => {
  const ctx = (era, film = 'f') => ({ era, film });
  const goblet = { cat: 'prop', name: 'gold goblet' }, g = LIVE.find(p => p.id === 'castle/goblet');
  assert.equal(codeChecks(goblet, g, ctx('period')).era.state, 'PASS');
  assert.equal(codeChecks(goblet, g, ctx('modern')).era.state, 'FAIL');
  assert.equal(codeChecks(goblet, g, ctx(null)).era.state, 'UNMEASURED', 'a held era is never a pass');
  const head = { cat: 'prop', name: 'gold dragon head' }, h = LIVE.find(p => p.id === 'castle/dragon-head');
  assert.equal(codeChecks(head, h, ctx('period', 'rick-remix')).film.state, 'PASS');
  assert.equal(codeChecks(head, h, ctx('period', 'other')).film.state, 'FAIL');
  const copy = { ...g, id: 'castle/goblet-copy' };
  assert.equal(verdict(goblet, copy, ctx('period'), shotRecord('f', goblet, copy.id, undefined, { era: 'period' })).state, 'UNMEASURED', 'a row with no card, judges yes: still not HAVE');
  assert.equal(verdict(goblet, g, ctx('period'), shotRecord('f', goblet, g.id, undefined, { era: 'period' })).state, 'PASS', 'its carded original passes');
  // a code-measurable size: the need's real size (spec.mjs REAL_CM) against the catalog row's height
  const torch = { cat: 'prop', name: 'wall torch' }, t = LIVE.find(p => p.id === 'hall/torch');
  const tall = { ...t, size: [t.size[0], t.size[1], 3] };
  assert.equal(codeChecks(torch, tall, ctx('period')).size.state, 'FAIL', 'a 3 m wall torch');
  // an accepted station-5 asset was judged on its own film's dailies: HAVE there, never in another film
  const acc = { id: 'accepted/rick-remix/M74-pendulum/pendulum.glb/v1', cat: 'prop', name: 'pendulum', era: 'period', accepted: 'x' };
  const pend = { cat: 'prop', name: 'pendulum' };
  assert.equal(resolve({ ...pend, detail: [] }, [acc], 'period', '', { film: 'rick-remix' }).status, 'candidate', 'an accepted asset is a candidate until this film\'s shot check');
  assert.equal(resolve({ ...pend, detail: [] }, [acc], 'period', '', { film: 'rick-remix', records: records('rick-remix', [[pend, acc.id]], undefined, { era: 'period' }) }).status, 'have');
  // review 2 of #269: a malformed record is UNMEASURED, never a crash
  for (const bad of [5, { length: 1 }, 'x', [null]]) assert.equal(verdict(pend, acc, { era: 'period', film: 'rick-remix' }, { ...shotRecord('rick-remix', pend, acc.id, undefined, { era: 'period' }), dailies: bad }).judge.state, 'UNMEASURED', JSON.stringify(bad));
  assert.equal(eraOf({ era: 'the 2000s office' }), null, 'the 2000s are held');
  // review 3 of #269: a folder as a still or reference, an object as era words or description
  const base = () => shotRecord('rick-remix', pend, acc.id, undefined, { era: 'period' }), dir = path.dirname(base().ref.file), C0 = { era: 'period', film: 'rick-remix' };
  for (const [what, mut] of [['dailies dir', r => { r.dailies = [{ file: dir, sha256: 'x' }]; }], ['ref dir', r => { r.ref = { file: dir, sha256: 'x' }; }],
    ['detail object', r => { r.detail = [{ toString: null }]; }], ['eraText object', r => { r.eraText = { toString: null }; }]]) {
    const r = base(); mut(r);
    assert.equal(verdict(pend, acc, C0, r).judge.state, 'UNMEASURED', what);
    assert.equal(settle(pend, [{ id: acc.id, row: acc, by: 'card' }], C0, new Map([[`prop|pendulum@${acc.id}`, r]])).status, 'candidate', `${what}: settle`);
  }
  assert.equal(resolve({ ...pend, detail: [] }, [acc], 'period', '', { film: 'other' }).status, 'missing', 'another film: its film check fails');
  assert.equal(resolve({ ...pend, detail: [] }, [acc], 'modern', '', { film: 'rick-remix' }).status, 'missing', 'its spec sheet\'s era only');
});

test('lookup: candidates best first (a card name before an id name, a fitting card first), never a code; review 1-2 near words are no candidates', () => {
  const L = lookup({ cat: 'prop', name: 'jar' }, LIVE, 'modern', { film: 'f' });
  assert.equal(L.state, 'CANDIDATE'); assert.equal(L.candidates[0].id, 'street/jar', 'the kitchen jar by its card name first');
  assert.ok(L.candidates.findIndex(c => c.id === 'hall/jar') > 0, "rick's jar only by its id's word, after");
  assert.equal(lookup({ cat: 'prop', name: 'the' }, LIVE, 'modern').state, 'NEW', 'a need with no name is no candidate');
  for (const [cat, name] of [['prop', 'high chair'], ['prop', 'round table'], ['wardrobe', 'cap'], ['wardrobe', 'hat'], ['fx', 'beam'], ['prop', 'wooden wall'],
    ['wardrobe', 'night dress'], ['set', 'rock'], ['set', 'hill'], ['fx', 'ray'], ['look', 'atmosphere'], ['look', 'haze'], ['look', 'mood']])
    assert.ok(!lookup({ cat, name }, LIVE, 'modern', { film: 'f' }).candidates.some(c => c.id === 'kitchen-home/chair' || c.id === 'kitchen-home/table' || c.id.startsWith('wardrobe/hat-') || c.id === 'look/shafts' || c.id === 'fx/makeRays' || c.id === 'set/canyon-edge' || c.id === 'wardrobe/dress'), `${cat} ${name}`);
  for (const t of ['tie', 'necktie', 'backpack', 'scarf', 'apron', 'police cap']) assert.ok(!lookup({ cat: 'prop', name: t }, LIVE, 'modern').candidates.some(c => c.id.startsWith('wardrobe/')), `a prop ${t} is never a garment`);
  for (const w of ['key light', 'moonlight', 'moon', 'rim light']) assert.equal(lookup({ cat: 'light', name: w, generic: true }, LIVE, 'period').state, 'NEW', `generic ${w}: a light only by its card name`);
});

test('identity cards: every card is a live pantry row, well formed, and checked (a rejected row has no card)', () => {
  const ids = new Set(LIVE.map(p => p.id)), J = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/stations/identity.json'), 'utf8'));
  for (const [id, c] of Object.entries(CARDS)) {
    assert.ok(ids.has(id), `${id}: a card for a row the pantry does not have`);
    assert.ok(typeof c.is === 'string' && c.is.length > 3, `${id}: is`);
    assert.ok(Array.isArray(c.era) && c.era.length && c.era.every(e => ERAS.includes(e)), `${id}: era`);
    assert.ok(Array.isArray(c.names) && (c.names.length || Object.keys(c.filmNames || {}).length) && c.names.every(n => typeof n === 'string' && key(n) && n === n.toLowerCase()), `${id}: names`);
    assert.ok(c.film === null || typeof c.film === 'string', `${id}: film`);
  }
  for (const id of [...Object.keys(J.rejected), ...J.noNames]) assert.ok(!(id in CARDS), `${id}: rejected, yet carded`);
  assert.ok(Object.keys(CARDS).length + Object.keys(J.rejected).length + J.noNames.length === LIVE.filter(p => !p.id.startsWith('accepted/')).length,
    'every live row was drafted and checked (carded, rejected or with no safe name)');
});

test('the gold pantry is still in the live pantry (it only grows) and every gold code is in it', () => {
  const live = new Map(LIVE.map(p => [p.id, p]));
  const gone = G.pantry.filter(p => !live.has(p.id) || live.get(p.id).cat !== p.cat || core(live.get(p.id).name).join() !== core(p.name).join());
  assert.deepEqual(gone.map(p => p.id), [], 'a gold pantry row left or changed: relabel the gold set');
  const ids = new Set(G.pantry.map(p => p.id));
  for (const l of G.labels) for (const c of [...l.codes, ...(l.candidates || [])]) assert.ok(ids.has(c), `${l.k}: ${c}`);
});
