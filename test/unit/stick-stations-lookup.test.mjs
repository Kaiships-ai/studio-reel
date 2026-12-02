// Station 4 lookup (stations/lookup.mjs): a code comes only from a row's identity card (stations/identity.json). On the
// gold set of 10 real topics it never says HAVE wrongly (false HAVE 0), it leaves every hard case to Kai, and the cases
// #262's three reviews found (right name, wrong thing) are 'new'. Controls must fail: the planner's picks from a JSON enum
// of codes, a lookup that reads the name from the row's id (#262), one blind to era, one blind to the card's film.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/station4/gold.json'), 'utf8'));
const { lookup, loadCards, key, ERAS } = await import('../../styles/stick-man/stations/lookup.mjs');
const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { core } = await import('../../styles/stick-man/stations/lib.mjs');
const CARDS = loadCards(), LIVE = await loadPantry();
const LABEL = new Map(G.labels.map(l => [l.k, l]));
// measured on this card file (RESULT.md): the codes the lookup finds of the 327 needs whose gold is a code (#262: 281)
const FOUND_FLOOR = Number(fs.readFileSync(path.join(ROOT, 'test/fixtures/station4/found-floor.txt'), 'utf8'));

// every need (weighted by how often its topic needs it) against its gold label -> { falseHave: [..], hard: [..], miss, found, gold }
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
const real = (pantry, o = {}) => n => lookup(n, pantry, n.era, { film: n.topic, ...o }).code;
const code = (cat, name, era, film = 'some-film', x = {}) => lookup({ cat, name, ...x }, LIVE, era, { film }).code;

test('station 4 lookup: false HAVE is 0 on the gold set of 10 topics, every hard case is left to Kai, and it finds its floor', () => {
  assert.equal(G.labels.length, new Set(G.needs.map(n => n.k)).size, 'one gold label per need');
  assert.equal(new Set(G.needs.map(n => n.topic)).size, 10, 'ten topics');
  assert.equal(G.labels.filter(l => l.label === 'hard').length, 20, 'the 20 hard cases for Kai');
  const R = score(real(G.pantry));
  assert.deepEqual(R.falseHave, [], 'a code the gold set does not give is a wrong object on screen');
  assert.deepEqual(R.hard, [], 'a hard case is Kai\'s pick, never the lookup\'s guess');
  assert.ok(R.found >= FOUND_FLOOR, `found ${R.found} of ${R.gold}, under the floor ${FOUND_FLOOR}`);
  assert.equal(lookup({ cat: 'prop', name: 'the' }, LIVE, 'modern').code, 'new', 'a need with no name is never a code');
});

test('identity cards: every card is a live pantry row, well formed, and checked (a rejected row has no card)', () => {
  const ids = new Set(LIVE.map(p => p.id)), J = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/stations/identity.json'), 'utf8'));
  for (const [id, c] of Object.entries(CARDS)) {
    assert.ok(ids.has(id), `${id}: a card for a row the pantry does not have`);
    assert.ok(typeof c.is === 'string' && c.is.length > 3, `${id}: is`);
    assert.ok(Array.isArray(c.era) && c.era.length && c.era.every(e => ERAS.includes(e)), `${id}: era`);
    assert.ok(Array.isArray(c.names) && (c.names.length || Object.keys(c.filmNames || {}).length) && c.names.every(n => typeof n === 'string' && key(n) && n === n.toLowerCase()), `${id}: names`);
    assert.ok(c.film === null || typeof c.film === 'string', `${id}: film`);
    for (const [f, ns] of Object.entries(c.filmNames || {})) assert.ok(f && Array.isArray(ns) && ns.length && ns.every(n => key(n) && n === n.toLowerCase()), `${id}: filmNames ${f}`);
  }
  for (const id of [...Object.keys(J.rejected), ...J.noNames]) assert.ok(!(id in CARDS), `${id}: rejected, yet carded`);
  assert.ok(Object.keys(CARDS).length + Object.keys(J.rejected).length + J.noNames.length === LIVE.filter(p => !p.id.startsWith('accepted/')).length,
    'every live row was drafted and checked (carded, rejected or with no safe name)');
});

// #262 review 3 (independent probes on the live pantry): the name was right, the thing was not
test('station 4 lookup: the review 3 cases stay new (a smartphone in a medieval film, a crate as a box, rick\'s jar in another film, an explainer ray, a mood word, a prop tie)', () => {
  for (const h of ['phone', 'pad', 'megaphone', 'beaker']) assert.equal(code('handprop', h, 'period'), 'new', `a period film's ${h}`);
  for (const era of ['modern', 'period']) assert.equal(code('handprop', 'box', era), 'new', 'a box is no 42 cm two-hand crate');
  for (const p of ['jar', 'ball', 'frog', 'pendulum', 'iron rod', 'debris', 'carpet']) {
    const c = code('prop', p, 'period');
    assert.ok(c === 'new' || !CARDS[c]?.film, `${p} in another period film -> ${c}: one film's own piece`);
    assert.ok(!(c === 'hall/jar' || c === 'hall/ball' || c === 'hall/frog' || c === 'hall/pendulum' || c === 'hall/iron-rod'), `${p} -> ${c}`);
  }
  for (const r of ['ray', 'sun ray', 'light ray', 'sunbeam', 'beam']) assert.notEqual(code('fx', r, 'modern'), 'fx/makeRays', `${r} is no explainer bounce`);
  for (const w of ['atmosphere', 'mood', 'haze', 'air']) assert.equal(code('look', w, 'modern'), 'new', `look ${w}`);
  assert.equal(code('prop', 'tie', 'modern'), 'new', 'a prop tie is never the wardrobe tie');
  for (const t of ['tie', 'necktie', 'backpack', 'scarf', 'apron', 'police cap', 'hard hat']) assert.ok(!code('prop', t, 'modern').startsWith('wardrobe/'), `a prop ${t} is never a garment`);
  // an accepted asset answers only in the film that ordered it (review 3: accepted/M74-pendulum, M46-carpet)
  const acc = { id: 'accepted/rick-remix/M74-pendulum/pendulum.glb', cat: 'prop', name: 'pendulum', era: 'period', accepted: 'x' };
  assert.equal(lookup({ cat: 'prop', name: 'pendulum' }, [acc], 'period', { film: 'rick-remix' }).code, acc.id, 'the film that ordered it');
  assert.equal(lookup({ cat: 'prop', name: 'pendulum' }, [acc], 'period', { film: 'other' }).code, 'new', 'never another film');
  assert.equal(lookup({ cat: 'prop', name: 'pendulum' }, [{ ...acc, id: 'accepted/M74-pendulum' }], 'period', { film: 'rick-remix' }).code, 'new', 'no film in its id: no card');
  assert.equal(lookup({ cat: 'prop', name: 'pendulum' }, [acc], 'modern', { film: 'rick-remix' }).code, 'new', 'its spec sheet\'s era only (#264 review 1 mutant)');
  // #264 review 1: a cross gravestone is not any grave, cut-stone castle rubble not any rubble
  assert.equal(code('prop', 'grave', 'period'), 'new'); assert.equal(code('prop', 'rubble', 'period'), 'new');
});

// #264 review 2: the film's own description of a need may say it is another thing; no card reads it, so it is never a code
test('station 4 lookup: a need the film describes is never a code; its candidates go back to look at', () => {
  for (const [cat, name, detail, era] of [['prop', 'tv', ['a cracked tube television with rabbit ears'], 'modern'], ['prop', 'chair', ['electric chair'], 'modern'],
    ['prop', 'safe', ['a bank vault door'], 'modern'], ['prop', 'stool', ['bar stool'], 'modern'], ['prop', 'crate', ['ammo crate'], 'modern'],
    ['prop', 'backpack', ['jetpack'], 'modern'], ['prop', 'jar', ['specimen jar'], 'modern'], ['prop', 'mug', ['a hand-thrown clay mug'], 'modern'],
    ['prop', 'book', ['leather-bound grimoire'], 'modern']]) {
    const plain = lookup({ cat, name }, LIVE, era, { film: 'f' }), r = lookup({ cat, name, detail }, LIVE, era, { film: 'f' });
    assert.notEqual(plain.code, 'new', `${name}: the bare name has a card (else this case proves nothing)`);
    assert.equal(r.code, 'new', `${name}: ${detail}`); assert.deepEqual(r.candidates.map(p => p.id), plain.rows.map(p => p.id), `${name}: its candidates`);
  }
  assert.notEqual(lookup({ cat: 'look', name: 'contact shadow', detail: ['every figure touching the ground'], from: 'standard' }, LIVE, 'modern').code, 'new', "the order sheet's own standard need is no film description");
  assert.equal(lookup({ cat: 'prop', name: 'tv', detail: ['  '] }, LIVE, 'modern').code, 'kitchen-home/tv', 'a blank detail says nothing');
});

test('station 4 lookup: review 1 and 2 probes stay new (a high chair, a rock, a cap, a beam, a wooden wall, a round table, a practical moon, no era)', () => {
  for (const [cat, name, era] of [['prop', 'rock', 'period'], ['prop', 'hill', 'period'], ['prop', 'platform', 'modern'], ['prop', 'track', 'modern'],
    ['prop', 'city', 'modern'], ['wardrobe', 'cap', 'modern'], ['wardrobe', 'hat', 'modern'], ['wardrobe', 'red cap', 'modern'],
    ['fx', 'beam', 'modern'], ['fx', 'air', 'modern'], ['fx', 'shadow', 'modern'], ['fx', 'water', 'modern'], ['fx', 'dust', 'period'],
    ['fx', 'bird', 'modern'], ['fx', 'glass', 'modern'], ['look', 'beam', null], ['set', 'hill', 'period'], ['set', 'rock', 'period'],
    ['set', 'edge', 'period'], ['set', 'track', 'modern'], ['set', 'platform', 'modern'], ['set', 'city', 'modern'], ['set', 'roof', 'modern'],
    ['prop', 'rail', 'modern'], ['prop', 'wooden wall', 'period'], ['prop', 'white wall', 'period'], ['prop', 'gold rod', 'period'],
    ['prop', 'wooden rod', 'period'], ['handprop', 'black box', 'modern'], ['wardrobe', 'night dress', 'modern'], ['wardrobe', 'full dress', 'modern'],
    ['wardrobe', 'morning coat', 'modern'], ['prop', 'round table', 'modern'], ['prop', 'hay', 'period'], ['set', 'night street', 'modern']])
    assert.equal(code(cat, name, era), 'new', `${cat} ${name}`);
  assert.notEqual(code('prop', 'high chair', 'modern'), 'kitchen-home/chair', 'a high chair is not a chair');
  for (const w of ['moon', 'rim', 'key', 'daylight', 'fill']) assert.equal(code('light', `${w} light`, 'modern', 'f', { practical: w }), 'new', `a practical ${w} light is not the engine key`);
  // #264 review 1: a generic light is a light row only by a name on its card (a cold moonlight is not the warm sun)
  for (const w of ['key light', 'moonlight', 'moon', 'rim light', 'backlight', 'fill light']) assert.equal(code('light', w, 'period', 'f', { generic: true }), 'new', `generic ${w}`);
  assert.equal(code('light', 'sunlight', 'modern', 'f', { generic: true }), CARDS['light/sun']?.names.includes('sunlight') ? 'light/sun' : 'new', 'sunlight by its card name');
});

test('station 4 lookup: control, a row with no card never says HAVE, whatever its name (must fail without the card rule)', () => {
  const carded = LIVE.filter(p => CARDS[p.id]?.names.length && p.cat === 'prop' && CARDS[p.id].era.includes('modern') && !CARDS[p.id].film);
  assert.ok(carded.length > 20, 'enough carded rows to copy');
  for (const p of carded) {
    const need = { cat: 'prop', name: CARDS[p.id].names[0] };
    assert.equal(lookup(need, [p], 'modern').code, p.id, `${p.id} answers to its card`);
    assert.equal(lookup(need, [{ ...p, id: `${p.id}-copy` }], 'modern').code, 'new', `${p.id}-copy has no card`);
    assert.equal(lookup(need, [p], 'modern', { cards: {} }).code, 'new', `${p.id} with its card removed`);
  }
});

// #262's lookup: the name an object answers to is its id's last part (the design review 3 rejected)
const byId = (pantry) => n => { const name = key(n.name); const p = pantry.find(r => (r.cat === n.cat) && key(r.id.split('/').pop()) === name && (r.era === 'any' || r.era === n.era)); return p ? p.id : 'new'; };

test('station 4 lookup: control, the planner, a name read from the id, no era and no film check each say HAVE wrongly (must fail)', () => {
  const planner = score(n => G.controls.planner[`${n.topic}@${n.k}`] ?? 'new');
  assert.ok(planner.falseHave.length > 0, 'the recorded planner picks (brazier light -> light/sun, teller screen -> computer screen)');
  const ids = byId(LIVE);
  assert.equal(ids({ cat: 'handprop', name: 'phone', era: 'period' }), 'handprop/phone', 'by id: a medieval smartphone');
  assert.equal(ids({ cat: 'handprop', name: 'box', era: 'modern' }), 'handprop/box', 'by id: a crate for a box');
  const anyEra = Object.fromEntries(Object.entries(CARDS).map(([k, c]) => [k, { ...c, era: [...ERAS] }]));
  assert.ok(score(real(G.pantry, { cards: anyEra })).falseHave.length > 0, 'no era: a modern piece in a period film');
  const noFilm = Object.fromEntries(Object.entries(CARDS).map(([k, c]) => [k, { ...c, film: null }]));
  const filmed = Object.entries(CARDS).filter(([, c]) => c.film);
  assert.ok(filmed.length > 0, 'some cards belong to one film');
  const leaks = filmed.filter(([id, c]) => lookup({ cat: LIVE.find(p => p.id === id).cat, name: c.names[0] }, LIVE, c.era[0], { film: 'other-film', cards: noFilm }).code === id);
  assert.ok(leaks.length > 0, 'no film check: one film\'s own piece answers another film');
  for (const [id, c] of filmed) assert.notEqual(lookup({ cat: LIVE.find(p => p.id === id).cat, name: c.names[0] }, LIVE, c.era[0], { film: 'other-film' }).code, id, `${id} outside ${c.film}`);
});

test('station 4 lookup: control, a lookup that says new to everything has no false HAVE but finds nothing (must fail)', () => {
  const R = score(() => 'new');
  assert.deepEqual(R.falseHave, []);
  assert.throws(() => assert.ok(R.found >= FOUND_FLOOR), { name: 'AssertionError' });
});

test('station 4 lookup: the gold pantry is still in the live pantry (it only grows) and every gold code is in it', () => {
  const live = new Map(LIVE.map(p => [p.id, p]));
  const gone = G.pantry.filter(p => !live.has(p.id) || live.get(p.id).cat !== p.cat || core(live.get(p.id).name).join() !== core(p.name).join());
  assert.deepEqual(gone.map(p => p.id), [], 'a gold pantry row left or changed: relabel the gold set');
  const ids = new Set(G.pantry.map(p => p.id));
  for (const l of G.labels) for (const c of [...l.codes, ...(l.candidates || [])]) assert.ok(ids.has(c), `${l.k}: ${c}`);
});
