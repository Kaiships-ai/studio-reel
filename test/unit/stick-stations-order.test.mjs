// tier: heavy
// (each CLI case loads the kit catalog, ~2 s: 14-15.5 s on CI, over the fast tier's 15 s a file)
// Station 4, the order sheet (styles/stick-man/stations/breakdown.mjs, STANDARD.md §4): every shot's needs diffed against the
// real pantry index (stations/pantry.mjs). Held on a three-shot film in a temp folder, written like rick-remix's
// (storyboard.json + bible/WORLD.md): a sculpted hero with no pantry piece is missing, a modern piece never dresses a period
// bible, a hand prop with blocked fits rows is blocked (the paper lantern; the one-hand lantern is had by its name), the look layer the kit draws but nobody measured is unproven.
// Controls: the same checks on a pantry with every item marked accepted, or with no era, must fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { breakdown, readBible, needsOf, resolve, eraOf, castOf } = await import('../../styles/stick-man/stations/breakdown.mjs');
const { loadPantry } = await import('../../styles/stick-man/stations/pantry.mjs');
const { loadCards, lookup } = await import('../../styles/stick-man/stations/lookup.mjs');
const { DIR } = await import('../../styles/stick-man/stations/shotcheck.mjs');
const { records, shotRecord } = await import('./stick-stations-shotfix.mjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BIBLE = `# WORLD

## One place

A storybook kingdom. Everything is drawn as a clean 2D cartoon painting: dark-brown ink line on every edge.

## One era

Late-medieval storybook: stone, iron, gold leaf.

## One palette

| Where | Middle frame mean Y | Top colours (share) | Reads as |
|---|---|---|---|
| Hall (S1, S2) | 120 | #574235 23 %, #cfb079 11 % | warm grey, gold |
| Night (S3) | 90 | #5a5d9e 19 % | blue-violet |

Rules: indoors = wine red + gold; night = blue-violet.

## Per-shot build list

### S1 (f 0-30): insert

| | Build |
|---|---|
| Props | gold dragon head: scaled skin, rows of white fangs, two horns; a bronze ball in the mouth |
| Light | warm key from below-left (the brazier) |

### S2 (f 30-60): the king on the throne

| | Build |
|---|---|
| Props | gothic throne: dark gold frame, red quilted (button-tufted) back; a gold chalice on the arm; red curtain at the left edge |
| Light | soft frontal warm |
`;
const SB = { film: 'fixture', shots: [
  { id: 'S1', kind: 'insert', size: 'CU', set: 'palace hall', props: ['gold dragon head', 'brazier flames'], light: 'warm gold highlights from the brazier below', cast: [], panels: ['shots/S1_m.jpg'] },
  { id: 'S2', kind: 'action', size: 'MCU', set: 'throne', props: ['throne', 'red curtains', 'candles'], light: 'soft frontal warm, bright', cast: ['king (red robe with gold sash)'], panels: ['shots/S2_m.jpg'] },
  { id: 'S3', kind: 'action', size: 'WS', set: 'night street before the wall', props: ['castle wall'], light: 'cool blue moon from left', cast: ['walker (sad, with lantern)'], panels: ['shots/S3_m.jpg'] }] };

function film() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stations-order-'));
  fs.mkdirSync(path.join(d, 'bible')); fs.writeFileSync(path.join(d, 'bible/WORLD.md'), BIBLE);
  fs.writeFileSync(path.join(d, 'storyboard.json'), JSON.stringify(SB));
  fs.writeFileSync(path.join(d, 'cast.js'), "export const king = person({}), walker = person({});\n");
  return d;
}
const need = (O, shot, cat, word) => O.shots.find(s => s.id === shot).needs.find(n => n.cat === cat && n.name.includes(word));
const line = (O, cat, word) => O.missing.find(l => l.cat === cat && l.name.includes(word));

// what the order sheet must say about the fixture; throws on the first miss
function checkOrder(O) {
  assert.equal(need(O, 'S1', 'prop', 'dragon head').status, 'missing', 'a sculpted hero with no pantry piece');
  assert.ok(line(O, 'prop', 'dragon head').detail.includes('rows of white fangs'), 'the bible detail rides on the line');
  assert.equal(line(O, 'prop', 'dragon head').hero, true, 'the insert names its hero');
  assert.equal(need(O, 'S2', 'prop', 'curtain').status, 'missing', 'a hospital curtain never dresses a medieval hall');
  assert.equal(need(O, 'S2', 'prop', 'chalice').status, 'missing', 'the bible adds the goblet the storyboard left out');
  assert.equal(need(O, 'S2', 'prop', 'candle').status, 'candidate', "candles are a hard case (street/candles or hall/candelabrum): the film's shot check picks, never the lookup");
  // a bare 'lantern' is neither the kit's paper sky lantern nor its iron candle lantern: their cards name them, never 'lantern'
  assert.equal(need(O, 'S3', 'handprop', 'lantern').status, 'missing', 'a lantern is no sky lantern');
  for (const s of ['S2', 'S3']) assert.equal(need(O, s, 'look', 'contact shadow').status, 'candidate', `${s}: the foot blob is a candidate until the film's shot check passes it`);
  assert.equal(O.shots.flatMap(s => s.needs).filter(n => n.status === 'have').length, 0, 'nothing is had before a shot check');
  for (const s of ['S1', 'S2', 'S3']) assert.equal(need(O, s, 'look', 'atmosphere').status, 'missing', 'a mood word, never the sun shafts look/shafts draws (#262 review 3)');
  assert.equal(need(O, 'S1', 'look', 'contact shadow'), undefined, 'an insert with no one in it needs no foot shadow');
  assert.equal(need(O, 'S1', 'fx', 'fire').status, 'missing', 'the kit has no flame');
  assert.equal(need(O, 'S2', 'light', 'key').status, 'missing', 'a frontal key is a light no card names (#264 review 1: generic lights answer only by name)');
  assert.equal(need(O, 'S2', 'cast', 'king').status, 'film', 'the film designs its own people');
  assert.equal(need(O, 'S2', 'wardrobe', 'robe').status, 'missing');
}

// the pantry this fixture was written for: before #254's medieval castle, hall and farm pieces (now period, so they fit it)
const MEDIEVAL = /^(castle|hall|outdoor)\//;
const before254 = async (o) => (await loadPantry(o)).filter(p => !MEDIEVAL.test(p.id));
// a need resolved after the film's shot check of every candidate, every judge saying yes (stations/shotcheck.mjs): only the
// code layer (the card's era, film and size) can still say no
const judged = (need, P, era, film = 'f', o = {}) => resolve(need, P, era, '', { film, ...o, records: records(film, lookup(need, P, era, { film, cards: o.cards }).candidates.map(c => [need, c.id]), undefined, { era }) });
// the same, written as record files in the film folder (what breakdown reads)
const checkAll = async (d, P, film = 'fixture') => { const O = await breakdown(d, { pantry: P }); fs.mkdirSync(path.join(d, DIR), { recursive: true });
  let i = 0; for (const s of O.shots) for (const n of s.needs) for (const c of lookup(n, P, O.era, { film }).candidates) fs.writeFileSync(path.join(d, DIR, `${i++}.json`), JSON.stringify(shotRecord(film, n, c.id, undefined, { era: O.era, eraText: O.eraText || '' }))); };
// a hand-made row needs a card like any row: a row with no card is never had
const card = (names, era, film = null) => ({ is: names[0], era, names, size: 'furniture', hands: null, film });
const withCards = more => ({ ...loadCards(), ...more });

test('order sheet: the fixture film lists its misses from the real pantry', async () => {
  const d = film(), O = await breakdown(d, { pantry: await before254() });
  checkOrder(O);
  assert.equal(O.era, 'period');
  assert.ok(O.missing.every(l => /^M\d\d-/.test(l.id) && l.shots.length && l.reason), 'every line has an id, its shots and why');
});

test('order sheet: control, the shot check of every candidate passed by its judges turns candidates into HAVE (the sheet above must fail)', async () => {
  const d = film(), P = await before254();
  await checkAll(d, P);
  const O = await breakdown(d, { pantry: P });
  assert.equal(need(O, 'S2', 'look', 'contact shadow').status, 'have', 'its shot check passed');
  assert.equal(need(O, 'S2', 'prop', 'curtain').status, 'missing', 'the code layer still refuses a modern curtain in a medieval hall');
  assert.throws(() => checkOrder(O), { name: 'AssertionError' });
});

test('order sheet: control, without the era check a modern curtain passes (must fail)', async () => {
  const d = film(), curtain = { id: 'x/red-curtain', cat: 'prop', name: 'red curtain', words: ['red', 'curtain'], forms: [['red', 'curtain']], era: 'modern', accepted: 'x' };
  const real = await breakdown(d, { pantry: [...(await before254()), curtain], cards: withCards({ 'x/red-curtain': card(['red curtain'], ['modern']) }) });
  assert.notEqual(need(real, 'S2', 'prop', 'curtain').status, 'have', 'a modern curtain never dresses a medieval hall');
  const C = Object.fromEntries(Object.entries(withCards({ 'x/red-curtain': card(['red curtain'], ['modern']) })).map(([k, c]) => [k, { ...c, era: ['modern', 'period'] }]));
  const bare = { cat: 'prop', name: 'red curtain', detail: [] }, P = [...(await before254()), curtain];
  const cut = judged(bare, P, 'period', 'f', { cards: withCards({ 'x/red-curtain': card(['red curtain'], ['modern']) }) });
  assert.equal(cut.status, 'missing'); assert.match(cut.reason, /x\/red-curtain \(a modern piece in a period film/);
  assert.equal(judged(bare, P, 'period', 'f', { cards: C }).status, 'have', 'with every era on every card the modern curtain dresses the hall');
});

test("order sheet: #254's medieval pieces fit a period film by their card; rick's own pieces answer only in rick-remix", async () => {
  const P = await loadPantry(), via = (name, era = 'period', film = 'other') => judged({ cat: 'prop', name, detail: [] }, P, era, film).via;
  const { codeChecks } = await import('../../styles/stick-man/stations/shotcheck.mjs'), head = { cat: 'prop', name: 'gold dragon head' }, hr = P.find(p => p.id === 'castle/dragon-head');
  assert.equal(codeChecks(head, hr, { era: 'period', film: 'rick-remix' }).film.state, 'PASS', "rick's dragon head in rick's film");
  // its 99 cm is over spec.mjs's dragon head (35-70 cm, Zhang Heng replicas): the same open call as JUDGE.md's M05 sheet, Kai's
  assert.equal(codeChecks(head, hr, { era: 'period', film: 'rick-remix' }).size.state, 'FAIL', 'the size code measures');
  assert.equal(via('gold dragon head'), undefined, "never in another film: it is rick's sculpt");
  const dh = lookup({ cat: 'prop', name: 'dragon head' }, P, 'period', { film: 'rick-remix' }).candidates.find(c => c.id === 'castle/dragon-head');
  assert.equal(dh.by, 'id', 'a word the card does not say is not dropped: found only by its id, so the object judges decide');
  // a bare curtain reaches the 4.4 m red velvet hall curtain only by its id's word: the object judges decide on the film's frame
  const cur = { cat: 'prop', name: 'curtain', detail: [] }, cands = lookup(cur, P, 'period', { film: 'other' }).candidates;
  assert.equal(cands.find(c => c.id === 'hall/curtain')?.by, 'id');
  assert.notEqual(resolve(cur, P, 'period', '', { film: 'other', records: records('other', cands.map(c => [cur, c.id]), { object: 'no' }, { era: 'period' }) }).status, 'have', 'object judges say no: not had');
  assert.equal(judged({ cat: 'prop', name: 'torch', detail: [] }, P, 'modern').status, 'missing', "hm-ep01's torch is no wall torch");
  assert.equal(resolve({ cat: 'prop', name: 'torch', detail: [] }, P, 'period', '').status, 'candidate', 'a bare torch may be a hand torch: the film\'s shot check decides');
  assert.deepEqual(via('wall torch'), ['hall/torch'], 'the wall torch by its card name, in any period film');
  assert.equal(via('wall torch', 'modern'), undefined, 'never in a modern film');
});

test('order sheet: an accepted asset joins the pantry and leaves the list once its shot check passed', async () => {
  const d = film(), P = await loadPantry({ added: path.join(d, 'none.json') }), id = 'accepted/fixture/M01/dragon-head.glb';
  P.push({ id, cat: 'prop', name: 'gold dragon head', words: ['gold', 'dragon', 'head'], era: 'period', accepted: 'specs/M01.verdict.json' });
  const O0 = await breakdown(d, { pantry: P }), n = need(O0, 'S1', 'prop', 'dragon head');
  assert.equal(n.status, 'candidate', 'accepted is not yet this film\'s shot check');
  fs.mkdirSync(path.join(d, DIR)); fs.writeFileSync(path.join(d, DIR, 'dh.json'), JSON.stringify(shotRecord('fixture', n, id, undefined, { era: O0.era, eraText: O0.eraText })));
  const O = await breakdown(d, { pantry: P });
  assert.equal(need(O, 'S1', 'prop', 'dragon head').status, 'have');
  assert.equal(line(O, 'prop', 'dragon head'), undefined);
});

test('order sheet: the CLI writes order.json and holds the film while lines are open (exit 1)', () => {
  const d = film(), r = spawnSync(process.execPath, [path.join(ROOT, 'styles/stick-man/stations/breakdown.mjs'), d], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stderr);
  const O = JSON.parse(fs.readFileSync(path.join(d, 'order.json'), 'utf8'));
  assert.ok(O.missing.length > 0); assert.match(r.stdout, /order lines \(era period\)/);
});

test('order sheet: a person is one the film declares, never a word in a comment (review 1: "kingdom guardrail")', async () => {
  const { castOf } = await import('../../styles/stick-man/stations/breakdown.mjs');
  assert.deepEqual([...castOf("// the kingdom guardrail\nexport const x = 1;\n")], []);
  assert.deepEqual([...castOf("export const EMP = person({ name: 'RR_EMPEROR' }), king = person({});")].sort(), ['emp', 'emperor', 'king', 'rr']);
  const d = film(); fs.writeFileSync(path.join(d, 'cast.js'), "// the kingdom guardrail walker\nexport const x = 1;\n");
  const O = await breakdown(d, { pantry: await loadPantry({ added: path.join(d, 'none.json') }) });
  assert.equal(need(O, 'S2', 'cast', 'king').status, 'missing');
});

test('order sheet: an empty storyboard is UNMEASURED (exit 2), never a clean sheet', () => {
  const d = film(); fs.writeFileSync(path.join(d, 'storyboard.json'), JSON.stringify({ shots: [] }));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'styles/stick-man/stations/breakdown.mjs'), d], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test('a pantry object is the need only when its name says the same thing (review 2: stone wall <- wall clock)', async () => {
  const P = await loadPantry(), via = (name, era = 'modern') => judged({ cat: 'prop', name, detail: [] }, P, era);
  for (const n of ['stone wall', 'lamp', 'chair']) for (const c of lookup({ cat: 'prop', name: n }, P, 'modern').candidates) assert.doesNotMatch(c.id, /clock|table-lamp|high-chair|lounge|desk|office/, `${n} <- ${c.id}`);
  const C = withCards({ 'x/throne': card(['throne'], ['period']), 'x/chair': card(['chair'], ['modern', 'period']) });
  assert.ok((via('chair').via || []).includes('kitchen-home/chair'), 'a chair is still a chair');
  assert.equal(via('bench', 'period').status, 'missing', 'a modern bench never dresses a period film');
  const old = { id: 'x/throne', cat: 'prop', name: 'throne', words: ['throne'], forms: [['throne']], era: 'period', accepted: 'x' };
  const throne = { cat: 'prop', name: 'throne', detail: [] };
  assert.equal(judged(throne, [old], 'modern', 'f', { cards: C }).status, 'missing', "a modern film never takes a period piece by its name (gold set: hm-ep01's torch is no medieval wall torch)");
  assert.equal(judged(throne, [old], 'period', 'f', { cards: C }).status, 'have', 'a period film takes it once its shot check passed');
  assert.equal(resolve(throne, [old], 'period', '', { cards: C }).status, 'candidate', 'before its shot check it is only a candidate');
  assert.notEqual(judged(throne, [old], 'period', 'f').status, 'have', 'with no card it is never had');
  assert.notEqual(judged(throne, [old], null, 'f', { cards: C }).status, 'have', 'no era: never had');
  assert.equal(judged({ cat: 'handprop', name: 'swaddled baby', detail: [] }, P, 'modern').status, 'blocked', 'a blocked fits row is never hidden by a pass');
  assert.equal(P.find(r => r.id === 'handprop/cup').accepted, null, 'a hand prop with no passing fits row is not accepted');
  const bare = await loadPantry({ compat: [] });
  assert.ok(bare.filter(r => r.cat === 'wardrobe' || r.cat === 'handprop').every(r => !r.accepted), 'with no fits rows no garment or hand prop is accepted');
  const chair = { id: 'x/chair', cat: 'prop', name: 'chair', words: ['chair'], forms: [['chair']], era: 'any', accepted: 'x' };
  assert.equal(judged({ cat: 'prop', name: 'chair cushion', detail: [] }, [chair], 'modern', 'f', { cards: C }).status, 'missing', 'an object that says less is not the need');
  assert.notEqual(resolve({ cat: 'wardrobe', name: 'topknot cap', detail: [] }, P, 'modern', '').status, 'have', 'a topknot cap is not a police cap');
  assert.equal(resolve({ cat: 'set', name: 'autumn suburb street', detail: [] }, P, 'modern', '').status !== 'missing', true, 'a set answers to its card names');
  assert.notEqual(resolve({ cat: 'set', name: 'street', detail: [] }, P, 'modern', '').status, 'have', 'a bare street is no autumn suburb until the film\'s shot check says so');
  assert.equal(resolve({ cat: 'set', name: 'night street', detail: [] }, P, 'modern', '').status, 'missing', 'never to a name it does not list (#262 review 2)');
});

test("the bible's era: named eras read, an unknown or empty one is UNMEASURED (exit 2)", () => {
  for (const e of ['Late-medieval storybook', 'Late-medieval storybook: candles. No glass panes, no electric light, no modern props.', 'Middle Ages village', 'feudal Europe', '1350s']) assert.equal(eraOf({ era: e }), 'period', e);
  // #264 review 2: the period cards are a European medieval storybook kit, today's cards are today: any other era is held
  for (const e of ['Viking Age', 'Edo-period Japan', '1890s Old West', 'Renaissance Florence', 'Bronze Age', 'Roman villa', 'Ancient Egypt', 'Stone Age',
    'Mesopotamia, 2000 BC', 'The year 2000', 'Empire State Building rooftop', 'Imperial College lab', 'Han river Seoul cafe', 'Final frontier space opera',
    'Galactic Empire, space opera', 'Knight Rider style highway', '2300 sci-fi future, space station', '22nd century']) assert.equal(eraOf({ era: e }), null, e);
  for (const e of ['Modern city, today', 'Present-day office', '2020s suburb']) assert.equal(eraOf({ era: e }), 'modern', e);
  for (const e of ['', 'Somewhere nice', 'a modern medieval castle']) assert.equal(eraOf({ era: e, place: '' }), null, JSON.stringify(e));
  // #264 review 1: a card's 'modern' is today's object, so a 20th-century film is held, never handed a flat-screen TV
  for (const e of ['1950s America', '1980s office', '1990s office', '1930s Berlin', 'post-war London', '1969', 'mid-century suburb']) assert.equal(eraOf({ era: e }), null, e);
  const d = film(); fs.writeFileSync(path.join(d, 'bible/WORLD.md'), BIBLE.replace('Late-medieval storybook: stone, iron, gold leaf.', 'Hard to say.').replace('A storybook kingdom.', 'A place.'));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'styles/stick-man/stations/breakdown.mjs'), d], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});

test('cast and lights: old copies and strings are not the film, a storyboard with no shots list is UNMEASURED, a torch glow is a torch', async () => {
  assert.deepEqual([...castOf('const s = "const king = person({})";')], [], 'a string literal');
  const d = film(); fs.writeFileSync(path.join(d, 'cast.js'), 'export const x = 1;\n');
  fs.mkdirSync(path.join(d, 'old')); fs.writeFileSync(path.join(d, 'old/cast-v1.js'), 'export const king = person({});\n');
  const O = await breakdown(d, { pantry: await loadPantry({ added: path.join(d, 'none.json') }) });
  assert.equal(need(O, 'S2', 'cast', 'king').status, 'missing', 'old/cast-v1.js is not the film');
  fs.writeFileSync(path.join(d, 'storyboard.json'), '{}');
  assert.equal(spawnSync(process.execPath, [path.join(ROOT, 'styles/stick-man/stations/breakdown.mjs'), d], { encoding: 'utf8' }).status, 2);
  const n = needsOf({ id: 'S9', light: 'torch glow from the left', cast: [] }, { shots: {} });
  assert.ok(n.some(x => x.cat === 'light' && x.practical === 'torch'), JSON.stringify(n));
});

test('bible reader: shot tables, palette rows, era', () => {
  const d = film(), B = readBible(path.join(d, 'bible/WORLD.md'));
  assert.deepEqual(B.palette.map(p => p.shots), [['S1', 'S2'], ['S3']]);
  assert.equal(B.shots.S2.props.find(p => p.name === 'gothic throne').detail[1], 'red quilted (button-tufted) back');
  assert.equal(B.shots.S2.props.find(p => p.name.includes('chalice')).name, 'gold chalice');
  assert.match(B.rules, /^Rules: indoors/);
  const N = needsOf(SB.shots[2], B);
  assert.ok(N.some(n => n.cat === 'handprop' && n.name === 'lantern' && n.hero));
});

test('order sheet: one real thing is one line (brazier, its bowl, flames and light; castle and its battlement wall)', async () => {
  const { mergeLines } = await import('../../styles/stick-man/stations/breakdown.mjs');
  const L = (cat, name, key, shots, detail = []) => ({ cat, name, key, status: 'missing', reason: 'none', shots, detail, hero: false });
  const lines = [L('prop', 'brazier', 'brazier', ['S1'], ['iron']), L('prop', 'brazier flames', 'brazier fire', ['S2']), L('prop', 'brazier bowl', 'brazier bowl', ['S2'], ['three legs']),
    L('light', 'brazier light', 'brazier', ['S2']), L('prop', 'castle wall', 'castle wall', ['S3'], ['crenellations']), L('prop', 'battlement wall', 'crenellation wall', ['S4']),
    L('prop', 'wall torches', 'wall torch', ['S3']), L('prop', 'torches', 'torch', ['S5']), L('prop', 'red wall hanging', 'wall hanging', ['S2']),
    L('wardrobe', 'topknot cap', 'topknot cap', ['S1']), L('wardrobe', 'plumed cap', 'plumed cap', ['S4'])];
  const M = mergeLines(lines), of = w => M.filter(l => l.names.some(n => n.includes(w)));
  assert.equal(of('brazier').length, 1, 'four brazier lines are one');
  assert.deepEqual(of('brazier')[0].shots, ['S1', 'S2']); assert.deepEqual(of('brazier')[0].detail, ['iron', 'three legs']);
  assert.equal(of('brazier')[0].cat, 'prop', 'the object leads, its light rides on it');
  assert.equal(of('castle').length, 1); assert.ok(of('castle')[0].names.includes('battlement wall'));
  assert.equal(of('torch').length, 1, 'a wall torch is a torch'); assert.ok(!of('torch')[0].names.includes('castle wall'));
  assert.equal(of('hanging')[0].names.length, 1, 'a wall hanging is not a wall');
  assert.equal(of('cap').length, 2, 'two caps for two people stay two lines');
  // control: the sheet with no merge keeps the duplicates (must fail the one-line check)
  const raw = lines.map(l => ({ ...l, names: [l.name] }));
  assert.throws(() => assert.equal(raw.filter(l => l.names.some(n => n.includes('brazier'))).length, 1), { name: 'AssertionError' });
});

test('order sheet: a backlight is the engine key, never an object to order', () => {
  const B = { shots: {} }, N = needsOf({ id: 'S9', set: 'hill', props: [], light: 'backlit sunset, orange to purple, warm and glowing', cast: [] }, B);
  const lights = N.filter(n => n.cat === 'light');
  assert.equal(lights.length, 1); assert.equal(lights[0].generic, true); assert.equal(lights[0].practical, undefined);
});

test("the one-hand lantern answers a need that names it: hand|handLantern rows pass (L2, af878a5a)", async () => {
  const P = await loadPantry();
  assert.equal(resolve({ cat: 'handprop', name: 'candle lantern', detail: [] }, P, 'period', '').status, 'candidate');
  assert.equal(judged({ cat: 'handprop', name: 'candle lantern', detail: [] }, P, 'period').status, 'have', 'after its shot check');
});
