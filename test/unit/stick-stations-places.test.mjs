import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFormat, validate, buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { placesBible, placesBoard, runPlaces } from '../../styles/stick-man/tools/run/oneline-places.mjs';
import { resolvePlace, placeRows, setFaults, readPlace, fetchRef, outsideFaults, requestFaults, setFile } from '../../styles/stick-man/stations/places.mjs';
import { passed } from '../../styles/stick-man/stations/pantry.mjs';
import { accept } from '../../styles/stick-man/stations/accept.mjs';
import { sha256 } from '../../styles/stick-man/stations/lib.mjs';
import { readBible, eraOf, breakdown } from '../../styles/stick-man/stations/breakdown.mjs';
import { LOOKS } from '../../styles/stick-man/looks/ricksclips.js';
import { loadScript } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';
import { specOf, validateSpec, licenceId } from '../../styles/stick-man/stations/spec.mjs';
import { objectPrompt } from '../../styles/stick-man/stations/judge.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FX = path.join(ROOT, 'test/fixtures/s3-world');
const F = readFormat('ricksclips').format, WO = { worlds: true, hero: true };
const BULLS = () => JSON.parse(fs.readFileSync(path.join(FX, 'bulls-r2-places.json'), 'utf8'));
const GOLD = JSON.parse(fs.readFileSync(path.join(FX, 'gold-places.json'), 'utf8')).topics;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'places-'));
const kitRows = () => placeRows(path.join(tmp(), 'pantry.json'));
const PLACE = { name: 'village bullring', words: ['bullring', 'bull ring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5], [6, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const BULLRING = { id: 'accepted/bulls/M01-bullring/bullring.js/v1', kind: 'built', slug: 'bullring', phrases: [...PLACE.words, 'village bullring'], era: 'modern', time: 'day', place: PLACE };
const SET = `import * as THREE from 'three';\nexport const PLACE = ${JSON.stringify(PLACE)};\nexport async function make(c) { c.K.box([-9, 4, 0], [15, 5, 3], c.K.mat([0.9, 0.85, 0.7], 0.9)); }\n`;

test('the bulls script\'s bible says bullring, its era is modern, and the order sheet has one set line for its places', async () => {
  const S = BULLS(), dir = tmp();
  assert.deepEqual(validate(structuredClone(S), F, WO), []);
  assert.equal(loadScript(path.join(FX, 'bulls-r2-places.json'), { auto: true }).error, undefined, 'oneline takes it as written: its hero faces and actions from the hero catalog');
  const bible = path.join(dir, 'WORLD.md'), board = path.join(dir, 'board.json');
  fs.writeFileSync(bible, placesBible(S)); fs.writeFileSync(board, JSON.stringify(placesBoard(S, 'bulls')));
  const B = readBible(bible);
  assert.match(B.place, /bullring/); assert.doesNotMatch(B.place, /Why Bulls/);
  assert.equal(eraOf(B), 'modern');
  assert.deepEqual(B.palette.map(p => p.where.split(' ')[0]), S.places.map(p => p.id));
  const O = await breakdown(dir, { storyboard: board, bible, pantry: [] }), sets = O.missing.filter(l => l.cat === 'set');
  assert.ok(sets.length >= 1 && sets.every(l => /bullring/.test(l.name) && l.status === 'missing'), JSON.stringify(sets.map(l => [l.name, l.status])));
  assert.deepEqual(sets.flatMap(l => l.shots).sort(), S.lines.map(l => l.id));
});

const CATS = {
  title: 'Why Cats Knock Things Off Tables',
  places: [
    { id: 'kitchen', what: 'a small home kitchen, wooden table and tiled floor', era: 'present day, early morning', palette: ['#d8c3a5', '#8a5a44', '#f2e9dc', '#5b7b8c'] },
    { id: 'vet-clinic', what: 'a bright vet clinic, steel counter and plastic chairs', era: 'present day, midday', palette: ['#e8f1f2', '#7aa6b8', '#2f5d7a', '#c9d6d9'] },
    { id: 'study', what: 'a dim home study, wooden desk and bookshelf', era: 'present day, late night', palette: ['#2b2118', '#6b4a2f', '#c8963e', '#1a1a2e'] }],
  lines: [['L01', 'kitchen'], ['L02', 'kitchen'], ['L03', 'vet-clinic'], ['L04', 'study'], ['L05', 'study']].map(([id, world]) => ({ id, world })),
};
async function catsOrder(setsApart) {
  const dir = tmp(), bible = path.join(dir, 'WORLD.md'), board = path.join(dir, 'board.json'), SB = placesBoard(CATS, 'cats');
  fs.writeFileSync(bible, placesBible(CATS)); fs.writeFileSync(board, JSON.stringify(SB));
  fs.mkdirSync(path.join(dir, 'refs')); for (const p of CATS.places) fs.writeFileSync(path.join(dir, 'refs', `${p.id}_m.jpg`), 'jpg');
  const O = await breakdown(dir, { storyboard: board, bible, pantry: [], setsApart });
  return { dir, SB, O, B: readBible(bible), sets: O.missing.filter(l => l.cat === 'set') };
}

test('the place step orders one set line a place: the home kitchen and the home study are two sets, each with its own shots', async () => {
  const { sets } = await catsOrder(true);
  assert.deepEqual(sets.map(l => l.shots).sort(), [['L01', 'L02'], ['L03'], ['L04', 'L05']]);
  assert.ok(sets.find(l => l.shots.includes('L01')).names.every(n => /kitchen/.test(n)), 'the kitchen line names no study');
  const merged = (await catsOrder(false)).sets.find(l => l.shots.includes('L01'));
  assert.deepEqual(merged.shots, ['L01', 'L02', 'L04', 'L05']);
});

test('a set judged on a photo of a real place takes its colour from the place\'s palette, never the photo; a film frame keeps the reference', async () => {
  const { dir, SB, O, B, sets } = await catsOrder(true), kitchen = sets.find(l => l.shots.includes('L01'));
  const S = specOf(kitchen, { filmDir: dir, bible: B, storyboard: SB, era: O.era });
  assert.deepEqual(validateSpec(S, dir), []);
  assert.deepEqual(S.acceptance.object.colour, { from: 'palette', colours: CATS.places[0].palette }, 'the kitchen\'s colours only');
  const P = objectPrompt(S, { close: true });
  assert.match(P, /#d8c3a5 #8a5a44 #f2e9dc #5b7b8c/); assert.match(P, /R's colours are not the order/); assert.doesNotMatch(P, /same colour family as/);
  const frames = { ...SB, shots: SB.shots.map(({ refKind, ...s }) => s) }, F = specOf(kitchen, { filmDir: dir, bible: B, storyboard: frames, era: O.era });
  assert.deepEqual(F.acceptance.object.colour, { from: 'reference' });
  assert.match(objectPrompt(F, { close: true }), /same colour family as the .* in R/);
  assert.match(validateSpec({ ...S, acceptance: { ...S.acceptance, object: { ...S.acceptance.object, colour: { from: 'palette', colours: [] } } } }, dir).join(), /no palette/);
});

test('gold set: a place stands in a kit world only when it names it, at its hour and era; every place one word away from a world builds', () => {
  const rows = kitRows();
  for (const { topic, kind, place, want } of GOLD) {
    const R = resolvePlace(place, rows);
    assert.equal(R.kind === 'kit' ? R.world : R.kind, want, `${kind} ${topic}: ${place.what}: ${R.why}`);
  }
  assert.ok(GOLD.filter(g => g.kind === 'near').length >= 6 && GOLD.filter(g => g.kind === 'names').length >= 4);
  const why = what => resolvePlace(GOLD.find(g => g.place.what === what).place, rows).why;
  assert.match(why('a river bank with reeds'), /"bank" is not "river bank"/);
  assert.match(why('an office at night'), /world\/office is a day set, the place is at night/);
  assert.match(resolvePlace({ id: 'b', what: 'a palace ballroom', era: 'Versailles in 1780' }, rows).why, /world\/hall is named but is modern/);
  for (const p of BULLS().places) assert.equal(resolvePlace(p, rows).kind, 'build', p.what);
});

test('a place is named by its first noun group: "a bank of" counts monitors and "the bank of" a river is not the bank hall; "the lobby of a bank" is', () => {
  const rows = kitRows(), at = (what, era = 'today') => resolvePlace({ id: 'x', what, era }, rows);
  assert.match(at('a bank of monitors in a control room').why, /no set in the pantry names "monitor"/);
  assert.match(at('the bank of the Thames at dusk').why, /"bank" is not "thame bank"/);
  assert.equal(at('a desk in an office').kind, 'build', 'a group after "in" never names the set');
  for (const [what, world] of [['the lobby of a bank', 'hall'], ['a bank lobby at night', 'hall'], ['an open plan office of grey desks', 'office'], ['the edge of the forest', 'nature']]) assert.equal(at(what).world, world, what);
});

test('an era that means now is today, so a kit world stands in it; an era no rule reads still builds', () => {
  const rows = kitRows(), at = era => resolvePlace({ id: 'o', what: 'an office', era }, rows);
  for (const era of ['the present', 'present day', 'today', 'now', 'Nowadays', 'modern', 'contemporary', 'the current day', '', '  ', undefined, null]) assert.equal(at(era).world, 'office', JSON.stringify(era));
  for (const era of ['the Jurassic', 'the 1890s', 'medieval England', 'the far future', 'present-day Kyoto']) assert.equal(at(era).kind, 'build', era);
});

test('a street names no kit world, so it builds; the street set made for it then stands in the next plain street', () => {
  const street = { id: 'built/town-street', kind: 'built', slug: 'town-street', phrases: ['street', 'town street'], era: 'modern', time: 'day', place: { ...PLACE, words: ['street'] } };
  const rows = [...kitRows(), street];
  assert.equal(resolvePlace({ id: 's', what: 'a street in a small town', era: 'today' }, kitRows()).kind, 'build');
  assert.equal(resolvePlace({ id: 's', what: 'a street in a small town', era: 'today' }, rows).slug, 'town-street');
  assert.equal(resolvePlace({ id: 'q', what: 'a quiet street at noon', era: 'today' }, rows).slug, 'town-street');
  assert.equal(resolvePlace({ id: 'n', what: 'a neon city street at night', era: 'today' }, rows).world, 'city');
  assert.equal(resolvePlace({ id: 'r', what: 'a rural road street', era: 'today' }, rows).kind, 'build');
});

test('a set made and accepted for a bullring stands in every bullring place after it, and in nothing else', () => {
  const rows = [...kitRows(), BULLRING];
  const [city, village] = [BULLS().places.filter(p => /big city/.test(p.what)), BULLS().places.filter(p => !/big city/.test(p.what))];
  for (const p of village) assert.deepEqual([resolvePlace(p, rows).kind, resolvePlace(p, rows).slug], ['built', 'bullring'], p.what);
  for (const p of city) assert.match(resolvePlace(p, rows).why, /"bullring" is not "big city bullring"/, 'a village bullring set does not stand in a big city one');
  assert.equal(resolvePlace({ id: 'ring', what: 'a circus ring', era: 'today' }, rows).kind, 'build');
  assert.equal(resolvePlace({ id: 'old-ring', what: 'a bullring', era: 'medieval Spain' }, rows).kind, 'build');
});

test('places in the plan: a line in no place, a place with no line, a bad palette each fail; a place with no set stops the build', () => {
  const S = BULLS(), f = mut => { const P = structuredClone(S); mut(P); return validate(P, F, WO).join('\n'); };
  assert.match(f(P => { P.lines[0].world = 'hall'; }), /L01: world "hall" is not one of the places/);
  assert.match(f(P => { P.places.push({ id: 'moon', what: 'the moon', era: 'today', palette: ['#000000', '#ffffff'] }); }), /place moon: no line happens there/);
  assert.match(f(P => { P.places[0].palette = ['red']; }), /palette must be 2 or more #rrggbb/);
  assert.match(f(P => { delete P.places; P.places = []; }), /places: name each place/);
  const words = S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 4 + i * 0.25, t1: k * 4 + i * 0.25 + 0.2 })));
  assert.throws(() => buildFilm(structuredClone(S), words, 'b', 30, ['world', 'hero', 'camera']), /place ring-gate has no set/);
});

test('a built place builds in its own set module with the look\'s light, never the street and never a kit world', () => {
  const S = BULLS(); for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE };
  const words = S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 4 + i * 0.25, t1: k * 4 + i * 0.25 + 0.2 })));
  const B = buildFilm(S, words, 'b', 30, ['light', 'frame', 'camera', 'set', 'world', 'hero', 'beat', 'surface', 'mood', 'fill']);
  const acts = B.data;
  assert.equal(acts.length, S.places.length);
  for (const A of acts) { assert.equal(A.setOpts.place.module, '/styles/stick-man/kit/sets/places/bullring.js'); assert.equal(A.setModule, '/styles/stick-man/kit/sets/worlds.js'); }
  const all = Object.values(B.files).join('\n');
  assert.equal(all.split(`...${JSON.stringify(LOOKS.day)}`).length - 1, acts.length, 'each act lit by the look\'s own day light');
  assert.doesNotMatch(all, /sets\/street\.js|street-(day|night)|LOOKS\.(home|city|office|nature|hall|ruins|rooftop)\b/);
  assert.ok(B.storyboard.lines.every(l => l.set.startsWith('world-ring') || l.set === 'world-plaza-de-toros'));
});

test('the set contract: a module on it passes; no data line, Math.random, an outside picture, a lamp in the lead\'s lane each fail', () => {
  const dir = tmp(), put = (n, t) => { const f = path.join(dir, `${n}.js`); fs.writeFileSync(f, t); return f; };
  assert.deepEqual(setFaults(put('ok', SET)), []);
  assert.deepEqual(readPlace(put('ok2', SET)), PLACE);
  assert.match(setFaults(put('a', SET.replace(/^export const PLACE.*$/m, ''))).join(), /no data line/);
  assert.match(setFaults(put('b', SET + 'const x = Math.random();\n')).join(), /Math\.random/);
  assert.match(setFaults(put('c', SET + "new THREE.TextureLoader().load('sand.jpg');\n")).join(), /a three\.js loader/);
  assert.match(setFaults(put('d', SET.replace('[[-2,4,2.5]', '[[-2,0.5,2.5]'))).join(), /behind the lead's line/);
  assert.match(setFaults(put('e', SET.replace('export async function make', 'function make'))).join(), /no export async function make/);
});

test('a set\'s licence is its own only when nothing in it can load from outside: each way in fails, the kit\'s own imports pass', () => {
  const at = body => outsideFaults(SET.replace('{ c.K.box', `{ ${body}; c.K.box`)).join('\n');
  assert.equal(at('const m = c.tex(64, 64, g => g.fillRect(0, 0, 8, 8))'), '');
  assert.equal(outsideFaults("import { planks } from '/styles/stick-man/kit/props/craft/textures.js';\nimport {\n  extrude,\n} from '/styles/stick-man/kit/props/craft/mesh.js';\n" + SET).join(), '');
  assert.deepEqual(setFaults(path.join(ROOT, 'styles/stick-man/kit/sets/places/village-bullring.js')), [], 'the accepted bullring set');
  for (const [body, want] of [['const g = await new GLTFLoader().loadAsync(u)', /a three\.js loader \(GLTFLoader\)/], ['const { GLTFLoader } = THREE', /loader/],
    ["c.put('rock.glb', [0, 4, 0])", /a file name \(\.glb\)/], ["const m = 'data:image/png;base64,AAAA'", /data: \/ blob:/],
    ["const M = await import('/styles/stick-man/kit/props/craft/mesh.js')", /a dynamic import/], ["const u = 'https://example.org/sand'", /a URL/],
    ['fetch(u)', /a network call/], ['const i = new Image(); i.src = u', /an image, a URL/], ["THREE['Texture' + 'Load' + 'er']", /computed member/],
    ['globalThis.f(u)', /the page itself/], ['document.body', /the page itself/]]) assert.match(at(body), want, body);
  assert.match(outsideFaults("import { a } from 'https://cdn.example.org/a.js';\n" + SET).join(), /imports https:\/\/cdn\.example\.org\/a\.js/);
  assert.match(outsideFaults("import b from '../../../../elsewhere.js';\n" + SET).join(), /imports \.\.\/\.\.\/\.\.\/\.\.\/elsewhere\.js/);
});

const EVASIONS = {
  'concat URL': "g.canvas.ownerDocument.defaultView['fe' + 'tch']('ht' + 'tp:/' + '/203.0.113.9/sand')",
  atob: "const f = atob('ZmV0Y2g=')", 'constructor.constructor': "({}).constructor.constructor('return this')()",
  'import.meta': 'const u = import.meta.url', createImageBitmap: 'createImageBitmap(g.canvas)', "setAttribute('src')": "el.setAttribute('src', u)",
  innerHTML: "el.innerHTML = '<img>'", 'async constructor': '(async () => {}).constructor', Reflect: "Reflect.get(o, 'k')",
};
test('a set\'s text: each evasion of round 2, a path out of the kit by .., and a kit module that loads files each fail; the bullring set passes', () => {
  const at = body => outsideFaults(SET.replace('{ c.K.box', `{ ${body}; c.K.box`));
  for (const [name, body] of Object.entries(EVASIONS)) if (name !== 'concat URL') assert.ok(at(body).length, name);
  assert.match(outsideFaults("import '/styles/stick-man/kit/../../../etc/x.js';\n" + SET).join(), /by a path with no \.\./);
  assert.match(outsideFaults("import { glbKit } from '/styles/stick-man/kit/sets/glb.js';\n" + SET).join(), /loads files \(styles\/stick-man\/kit\/sets\/glb\.js\)/);
  assert.match(outsideFaults("import { propKit } from '/styles/stick-man/kit/props/catalog.js';\n" + SET).join(), /catalog\.js: it loads files \(styles\/stick-man\/kit\/sets\/glb\.js\)/);
  assert.deepEqual(setFaults(setFile('village-bullring')), []);
});

const O = 'http://127.0.0.1:5000', BULL = setFile('village-bullring'), LOG = (...requests) => ({ origin: O, requests: requests.map(u => u.startsWith('http') || u.startsWith('data:') ? u : O + u) });
test('a set\'s build, measured: a request outside three, the set, its kit modules and catalog props fails; a catalog prop is listed with its licence', () => {
  assert.deepEqual(requestFaults(LOG('/styles/stick-man/kit/sets/places/village-bullring.js', '/styles/stick-man/kit/props/craft/mesh.js', '/node_modules/three/build/three.module.js', '/styles/stick-man/assets/props/street/bench.glb'), BULL),
    { faults: [], props: [{ name: 'street/bench', licence: 'CC0 1.0', author: 'Kay Lousberg' }] });
  for (const [what, u, want] of [['the concat URL\'s fetch', 'http://203.0.113.9/sand', /outside the page's own server/], ['a data: image', 'data:image/png;base64,AAAA', /a data: load/],
    ['a file of the repo', '/package.json', /not three, the set/], ['a .glb outside the catalog', '/styles/stick-man/assets/costume/hoodie.glb', /not three, the set/],
    ['a kit module the set does not import', '/styles/stick-man/kit/sets/glb.js', /not three, the set/], ['a picture by setAttribute', '/styles/stick-man/assets/props-tex/x.jpg', /not three, the set/]])
    assert.match(requestFaults(LOG(u), BULL).faults.join(), want, what);
  assert.match(requestFaults({}, BULL).faults.join(), /no request log/);
});

test('station 5 gives a made set its own licence only from a request log of that very file with nothing outside in it', async () => {
  const kept = path.dirname(path.join(ROOT, JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/stations/pantry.json'), 'utf8')).items.find(i => /village-bullring/.test(i.id)).accepted));
  const film = path.join(tmp(), 'films/bulls'), D = path.join(film, 'dailies');
  fs.cpSync(path.join(kept, 'refs'), path.join(film, 'refs'), { recursive: true }); fs.cpSync(path.join(kept, 'dailies'), D, { recursive: true });
  fs.mkdirSync(path.join(film, 'specs')); fs.copyFileSync(path.join(kept, 'spec.json'), path.join(film, 'specs/M02-village.json'));
  const licence = async log => { if (log) fs.writeFileSync(path.join(D, 'requests.json'), JSON.stringify(log)); else fs.rmSync(path.join(D, 'requests.json'), { force: true });
    const V = await accept(path.join(film, 'specs/M02-village.json'), { set: 'village-bullring', frame: path.join(D, 'still-1.jpg'), dailies: D, store: path.join(film, 'accepted'), pantry: path.join(film, 'pantry.json') });
    return V.checks.find(c => c.name === 'licence'); };
  const sha = sha256(BULL), real = { ...LOG('/styles/stick-man/kit/sets/places/village-bullring.js', '/styles/stick-man/assets/props/street/bench.glb'), sha256: sha };
  const ok = await licence(real);
  assert.equal(ok.state, 'PASS'); assert.equal(ok.value.licence, 'own'); assert.deepEqual(ok.value.props.map(p => [p.name, p.licence]), [['street/bench', 'CC0 1.0']]);
  assert.equal((await licence(null)).state, 'UNMEASURED', 'no log is no licence');
  assert.equal((await licence({ ...real, sha256: '0'.repeat(64) })).state, 'UNMEASURED', 'a log of another version');
  const out = await licence({ ...real, requests: [...real.requests, 'http://203.0.113.9/sand'] });
  assert.equal(out.state, 'FAIL'); assert.match(out.value.requests.join(), /203\.0\.113\.9/);
  const haven = await licence({ ...real, requests: [...real.requests, `${O}/styles/stick-man/assets/props/kitchen-home/wicker-basket-2.glb`] });
  assert.equal(haven.state, 'PASS', 'a Poly Haven prop, whose page states its CC0 1.0 as "CC0"');
  assert.deepEqual(haven.value.props.map(p => [p.name, p.licence]), [['street/bench', 'CC0 1.0'], ['kitchen-home/wicker-basket-2', 'CC0']]);
});

test('a catalog licence reads as the sheet\'s: "CC0" is CC0 1.0, anything else stays itself', () => {
  assert.equal(licenceId('CC0'), 'CC0 1.0');
  for (const l of ['CC0 1.0', 'own', 'CC-BY 4.0', 'CC0 1.0 (other)', 'CC0-ish']) assert.equal(licenceId(l), l);
});

test('a kept set row counts only through its kept request log: a record without one (the old v1 shape) fails, the kept one passes, and a log of another sha, an uncovered request or a licence row without the bench each fail', () => {
  const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/stations/pantry.json'), 'utf8')).items.filter(i => /village-bullring/.test(i.id));
  assert.equal(items.length, 1); const v2 = items[0];
  assert.equal(passed(v2)?.id, v2.id);
  const V = JSON.parse(fs.readFileSync(path.join(ROOT, v2.accepted), 'utf8')), dir = path.dirname(path.join(ROOT, v2.accepted)), log = path.join(ROOT, V.requests.file);
  const mutate = (file, fn, then) => { const orig = fs.readFileSync(file, 'utf8'); try { fs.writeFileSync(file, JSON.stringify(fn(JSON.parse(orig)), null, 1) + '\n'); then(); } finally { fs.writeFileSync(file, orig); } };
  const rebind = fn => mutate(log, fn, () => { const K = { ...V, requests: { ...V.requests, sha256: sha256(log) } }; mutate(path.join(dir, 'verdict.json'), () => K, () => assert.equal(passed({ ...v2, sha256: sha256(path.join(dir, 'verdict.json')) }), null)); });
  mutate(path.join(dir, 'verdict.json'), ({ requests, ...K }) => ({ ...K, checks: K.checks.map(c => c.name === 'licence' ? { ...c, value: { ...c.value, props: undefined, from: 'code-built set: every map a kit canvas, every prop from the kit catalog' } } : c) }),
    () => assert.equal(passed({ ...v2, sha256: sha256(path.join(dir, 'verdict.json')) }), null, 'the old v1 record: a licence sentence and no request log'));
  rebind(L => ({ ...L, sha256: '0'.repeat(64) }));
  rebind(L => ({ ...L, requests: [...L.requests, 'http://203.0.113.9/sand'] }));
  rebind(L => ({ ...L, requests: [...L.requests, L.requests[0].replace(/\/styles.*/, '/styles/stick-man/assets/props/street/bench-b.glb')] }));
  mutate(path.join(dir, 'verdict.json'), K => ({ ...K, checks: K.checks.map(c => c.name === 'licence' ? { ...c, value: { ...c.value, props: [] } } : c) }), () => assert.equal(passed({ ...v2, sha256: sha256(path.join(dir, 'verdict.json')) }), null, 'a licence row that does not list the bench'));
  mutate(log, L => ({ ...L, requests: [...L.requests, L.requests[0].replace(/\/styles.*/, '/styles/stick-man/assets/props/kitchen-home/wicker-basket-2.glb')] }), () => {
    const props = [...V.checks.find(c => c.name === 'licence').value.props, { name: 'kitchen-home/wicker-basket-2', licence: 'CC0', author: null }];
    const K = { ...V, requests: { ...V.requests, sha256: sha256(log) }, checks: V.checks.map(c => c.name === 'licence' ? { ...c, value: { ...c.value, props } } : c) };
    mutate(path.join(dir, 'verdict.json'), () => K, () => assert.equal(passed({ ...v2, sha256: sha256(path.join(dir, 'verdict.json')) })?.id, v2.id, 'a kept set with a Poly Haven prop ("CC0") still counts'));
  });
  assert.equal(passed({ ...v2, sha256: sha256(path.join(dir, 'verdict.json')) })?.id, v2.id, 'restored');
});

test('the reference photo: the first JPEG Wikimedia Commons finds for the place\'s words, written to the film', async () => {
  const asked = [], out = path.join(tmp(), 'refs/ring_m.jpg');
  const fetcher = async url => { asked.push(url); return url.includes('api.php')
    ? { json: async () => ({ query: { pages: { 2: { index: 2, title: 'File:b.png', imageinfo: [{ mime: 'image/png', thumburl: 'https://x/b.png' }] }, 1: { index: 1, title: 'File:a.jpg', imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://x/a.jpg', descriptionurl: 'https://c/a' }] } } } }) }
    : { ok: true, arrayBuffer: async () => new Uint8Array([0xff, 0xd8, 0xff]).buffer }; };
  const r = await fetchRef('the sand floor of a village bullring', out, { fetcher });
  assert.equal(r.url, 'https://c/a'); assert.ok(fs.existsSync(out));
  assert.match(decodeURIComponent(asked[0]), /sand floor village bullring filetype:bitmap/); assert.equal(asked[1], 'https://x/a.jpg');
  const tried = [], none = async url => { tried.push(decodeURIComponent(url).match(/gsrsearch=(.*) filetype/)[1]); return { json: async () => ({}) }; };
  assert.match((await fetchRef('the bull gate of a village bullring in Spain, whitewashed walls', out, { fetcher: none })).error, /no photo/);
  assert.deepEqual(tried, ['bull gate village bullring spain', 'gate village bullring spain', 'village bullring spain', 'bullring spain']);
});

test('no era is written into the plan code: the era of a film is its script\'s', () => {
  const src = fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline-plan.mjs'), 'utf8');
  assert.doesNotMatch(src, /\bera:\s*['"`](?!<)/);
  assert.doesNotMatch(src, /everyone vanished/);
});

// runPlaces with the set maker, the network, the pantry, the render and the stations replaced: no paid call, no render
function placesRun({ places = ['ring-gate', 'ring-fence', 'plaza-de-toros'], maker = 'ok', accept = true, left = null, plan = null } = {}) {
  const S = plan ? structuredClone(plan) : BULLS(), dir = tmp();
  if (plan) places = S.places.map(p => p.id);
  const FILM = path.join(dir, 'film'), sets = path.join(dir, 'sets'), calls = path.join(dir, 'calls.txt'), made = [];
  S.places = S.places.filter(p => places.includes(p.id)); S.lines = S.lines.filter(l => places.includes(l.world));
  fs.mkdirSync(sets, { recursive: true });
  if (left) fs.writeFileSync(path.join(sets, `${left.slug}.js`), SET.replace(JSON.stringify(PLACE), JSON.stringify({ ...PLACE, ...left.place })));
  const bin = path.join(dir, 'claude');
  fs.writeFileSync(bin, `#!/usr/bin/env node
const fs = require('fs'), path = require('path'), brief = process.argv.at(-1);
fs.appendFileSync(${JSON.stringify(calls)}, brief.match(/Write only \\.\\/(\\S+)\\.js /)[1] + '\\n');
fs.appendFileSync(${JSON.stringify(calls)} + '.argv', JSON.stringify({ argv: process.argv.slice(2, -1), cwd: process.cwd() }) + '\\n');
if (${JSON.stringify(maker)} === 'exit1') { console.error('rate limited'); process.exit(1); }
if (${JSON.stringify(maker)} === 'nofile') { console.log('{}'); process.exit(0); }
const P = JSON.parse(brief.match(/Place: (\\{.*?\\})\\. Its/)[1]), file = path.resolve(brief.match(/Write only (\\S+) in your folder/)[1]);
fs.writeFileSync(file, ${JSON.stringify(SET)}.replace(${JSON.stringify(JSON.stringify(PLACE))}, JSON.stringify({ ...${JSON.stringify(PLACE)}, words: [P.what.split(',')[0].split(' of ').at(-1).replace(/ in .*/, '')], era: P.era })));
console.log(JSON.stringify({ total_cost_usd: 1.5, usage: { input_tokens: 10, output_tokens: 5 } }));
`, { mode: 0o755 });
  const fetcher = async url => url.includes('api.php')
    ? { json: async () => ({ query: { pages: { 1: { index: 1, title: 'File:a.jpg', imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://x/a.jpg', descriptionurl: 'https://c/a' }] } } } }) }
    : { ok: true, arrayBuffer: async () => new Uint8Array([0xff, 0xd8, 0xff]).buffer };
  const station = (script, args) => {
    if (script === 'spec.mjs') return { status: 0, stdout: '', stderr: '' };
    if (!accept) return { status: 1, stdout: 'FAIL size', stderr: '' };
    const slug = args[args.indexOf('--set') + 1], P = readPlace(path.join(sets, `${slug}.js`));
    made.push({ id: `accepted/bulls/${slug}/v1`, kind: 'built', slug, phrases: P.words, era: 'modern', time: P.time, place: P });
    return { status: 0, stdout: `PASS -> accepted/bulls/${slug}/v1`, stderr: '' };
  };
  const rendered = [];
  const go = () => runPlaces({ FILM, slug: 'bulls', plan: S, LOG: {}, save: () => {}, claude: maker === 'missing' ? path.join(dir, 'no-such-claude') : bin, fetcher, setsDir: sets,
    rows: () => [...kitRows(), ...made], dailies: s => rendered.push(s), station });
  return { go, S, sets, rendered, FILM, asked: () => (fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : []),
    argv: () => (fs.existsSync(calls + '.argv') ? fs.readFileSync(calls + '.argv', 'utf8').trim().split('\n').map(l => JSON.parse(l)) : []) };
}

test('the place step builds a missing set, accepts it, reuses it for the next place that names it, and builds apart the one it does not', async () => {
  const R = placesRun(), rows = await R.go();
  assert.deepEqual(rows.map(r => [r.place, r.how]), [['ring-gate', 'made'], ['ring-fence', 'have'], ['plaza-de-toros', 'made']]);
  assert.equal(R.asked().length, 2, 'one paid make per new set');
  assert.equal(rows[1].set, rows[0].set, 'the fence stands in the gate\'s set');
  assert.notEqual(rows[2].set, rows[0].set, 'the big city arena gets its own set');
  assert.deepEqual(R.rendered, [rows[0].set, rows[2].set]);
  assert.equal(rows[0].usd, 1.5);
  for (const p of R.S.places) assert.equal(p.set.kind, 'built', p.id);
});

test('the place step makes the cats kitchen and study apart: each its own order line, set and sheet', async () => {
  const R = placesRun({ plan: CATS }), rows = await R.go();
  assert.deepEqual(rows.map(r => [r.place, r.how, r.set]), [['kitchen', 'made', 'home-kitchen'], ['vet-clinic', 'made', 'vet-clinic'], ['study', 'made', 'home-study']]);
  const O = JSON.parse(fs.readFileSync(path.join(R.FILM, 'order.json'), 'utf8'));
  assert.deepEqual(O.missing.filter(l => l.cat === 'set').map(l => l.shots).sort(), [['L01', 'L02'], ['L03'], ['L04', 'L05']], 'one set line a place (control: catsOrder(false) merges the kitchen and the study)');
});

test('the place step stops with the reason: the maker fails, is not installed, or station 5 says no; nothing is made', async () => {
  await assert.rejects(placesRun({ maker: 'exit1' }).go(), /place ring-gate: the set maker ended with exit 1: rate limited/);
  await assert.rejects(placesRun({ maker: 'missing' }).go(), /place ring-gate: the set maker ".*no-such-claude" is not installed or not on PATH \(spawn .* ENOENT\)/);
  const R = placesRun({ accept: false });
  await assert.rejects(R.go(), /place ring-gate: station 5 did not accept the set .*: FAIL size/);
  assert.ok(R.S.places.every(p => !p.set), 'no place got a set');
});

test('a set file a stopped run left is reused only when it is made for this place at its era', async () => {
  const keep = placesRun({ places: ['ring-gate'], left: { slug: 'village-bullring', place: { words: ['village bullring'], era: 'today, a village in Spain' } } });
  const [r] = await keep.go();
  assert.equal(keep.asked().length, 0); assert.match(r.reused, /village-bullring\.js$/);
  for (const place of [{ words: ['village bullring'], era: 'medieval Spain' }, { words: ['village bullring'] }, { words: ['circus ring'], era: 'today' }]) {
    const R = placesRun({ places: ['ring-gate'], left: { slug: 'village-bullring', place } });
    const [x] = await R.go();
    assert.equal(R.asked().length, 1, JSON.stringify(place)); assert.equal(x.reused, undefined);
  }
});

test('the set maker is locked: no shell, no web, no machine settings, its own folder, one file, once a place', async () => {
  const R = placesRun(), rows = await R.go(), runs = R.argv();
  assert.equal(runs.length, 2);
  for (const [k, { argv, cwd }] of runs.entries()) {
    const slug = rows[[0, 2][k]].set, flag = f => argv[argv.indexOf(f) + 1];
    assert.ok(!argv.includes('bypassPermissions') && !argv.includes('--dangerously-skip-permissions'), argv.join(' '));
    assert.equal(flag('--permission-mode'), 'dontAsk');
    assert.equal(flag('--tools'), 'Read,Glob,Grep,Edit,Write');
    assert.equal(flag('--allowedTools'), `Read(/${ROOT}/**),Edit(./${slug}.js),Write(./${slug}.js)`);
    assert.ok(flag('--allowedTools').split(',').every(t => /\(.+\)$/.test(t)), 'every allow names a path: a bare Read, Glob or Grep reads the whole disk');
    assert.equal(flag('--setting-sources'), '');
    assert.equal(flag('--disallowedTools'), `Read(/${ROOT}/**/.env*)`, 'no .env under the repo is readable');
    assert.ok(argv.includes('--strict-mcp-config') && argv.includes('--disable-slash-commands'));
    assert.equal(fs.realpathSync(cwd), fs.realpathSync(path.join(R.FILM, 'stations', 'maker', slug)), 'its cwd is its own folder in the film, never the repo');
    assert.ok(fs.existsSync(path.join(R.sets, `${slug}.js`)), 'the place step copied the one file into the kit');
  }
});

test('control: a maker that writes no file in its folder stops the place', async () => {
  const R = placesRun({ maker: 'nofile' });
  await assert.rejects(R.go(), /place ring-gate: the set maker wrote no .*stations\/maker\/.*\.js/);
});

test('the maker runs at most once a place in a run: the same place listed twice is made once, then found', async () => {
  const R = placesRun({ places: ['ring-gate'] });
  R.S.places.push({ ...R.S.places[0] });
  const rows = await R.go();
  assert.deepEqual(rows.map(r => r.how), ['made', 'have']);
  assert.equal(R.asked().length, 1);
});
