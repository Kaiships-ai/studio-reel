import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFormat, validate, buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { placesBible, placesBoard } from '../../styles/stick-man/tools/run/oneline-places.mjs';
import { resolvePlace, placeRows, setFaults, readPlace, fetchRef } from '../../styles/stick-man/stations/places.mjs';
import { readBible, eraOf, breakdown } from '../../styles/stick-man/stations/breakdown.mjs';
import { LOOKS } from '../../styles/stick-man/looks/ricksclips.js';
import { loadScript } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FX = path.join(ROOT, 'test/fixtures/s3-world');
const F = readFormat('ricksclips').format, WO = { worlds: true, hero: true };
const BULLS = () => JSON.parse(fs.readFileSync(path.join(FX, 'bulls-r2-places.json'), 'utf8'));
const GOLD = JSON.parse(fs.readFileSync(path.join(FX, 'gold-places.json'), 'utf8')).topics;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'places-'));
const kitRows = () => placeRows(path.join(tmp(), 'pantry.json'));
const PLACE = { name: 'village bullring', words: ['bullring', 'bull ring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5], [6, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const BULLRING = { id: 'accepted/bulls/M01-bullring/bullring.js/v1', kind: 'built', slug: 'bullring', phrases: PLACE.words, era: 'modern', place: PLACE };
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

test('10-topic gold set: a place stands in a kit world only when it names it, at its era; every other place is built, never the nearest world', () => {
  const rows = kitRows();
  for (const { topic, place, want } of GOLD) {
    const R = resolvePlace(place, rows);
    assert.equal(R.kind === 'kit' ? R.world : R.kind, want, `${topic}: ${R.why}`);
  }
  assert.match(resolvePlace(GOLD.at(-1).place, rows).why, /world\/hall is named but is modern/);
  for (const p of BULLS().places) assert.equal(resolvePlace(p, rows).kind, 'build', p.what);
});

test('a set made and accepted for a bullring stands in every bullring place after it, and in nothing else', () => {
  const rows = [...kitRows(), BULLRING];
  for (const p of BULLS().places) assert.deepEqual([resolvePlace(p, rows).kind, resolvePlace(p, rows).slug], ['built', 'bullring'], p.what);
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
  assert.match(setFaults(put('c', SET + "new THREE.TextureLoader().load('sand.jpg');\n")).join(), /picture from outside/);
  assert.match(setFaults(put('d', SET.replace('[[-2,4,2.5]', '[[-2,0.5,2.5]'))).join(), /behind the lead's line/);
  assert.match(setFaults(put('e', SET.replace('export async function make', 'function make'))).join(), /no export async function make/);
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
