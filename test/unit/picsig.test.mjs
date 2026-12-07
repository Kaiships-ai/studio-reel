import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picKey, roughKey, momentFrame, restamp } from '../../styles/stick-man/engine/picsig.js';

const film = () => ({ acts: [{ frames: [0, 99], fps: 30, camera: { direct: [{ why: 'a' }] }, place: { id: 'bar' } }, { frames: [100, 199], camera: {}, place: { id: 'street' } }] });

test('the same film and frame always give the same key, shaped <sig>-<frame>', () => {
  assert.equal(picKey(film(), 40), picKey(film(), 40));
  assert.match(picKey(film(), 40), /^[0-9a-z]+-40$/);
  assert.notEqual(picKey(film(), 40), picKey(film(), 41));
});

test('a changed act gives another key for its frames and the same key far from it', () => {
  const edited = film(); edited.acts[0].camera.edit = { a: { size: 'wide' } };
  assert.notEqual(picKey(edited, 40).split('-')[0], picKey(film(), 40).split('-')[0]);
  assert.equal(picKey(edited, 190).split('-')[0], picKey(film(), 190).split('-')[0]);
});

test('a place, a caption setting or a dissolve neighbour changes the key', () => {
  const sig = fj => picKey(fj, 40).split('-')[0], base = sig(film());
  const place = film(); place.acts[0].place = { id: 'roof' }; assert.notEqual(sig(place), base);
  const caps = film(); caps.acts[0].words = { captions: { size: 'L' } }; assert.notEqual(sig(caps), base);
  const next = film(); next.acts[1].place = { id: 'roof' };
  assert.equal(sig(next), base);   // act 1 starts at 100: 40 is outside its dissolve window
  assert.notEqual(picKey(next, 90).split('-')[0], picKey(film(), 90).split('-')[0]);   // 90 is within 16 f of act 1
});

test('a moment picture is a second in, or the middle of a short moment', () => {
  assert.equal(momentFrame(0, 300), 60);
  assert.equal(momentFrame(100, 120), 110);
  assert.equal(momentFrame(100, 101), 100);
});

test('a rough picture has its own key, still shaped <sig>-<frame>, never equal to the exact one', () => {
  const k = picKey(film(), 40);
  assert.notEqual(roughKey(k), k);
  assert.match(roughKey(k), /^[0-9a-z]{3,16}-40$/);
});

test('an edit of one act restamps only the pictures whose frames it decides, and keeps the others untouched', () => {
  const fj = film(), pics = [{ f: 0 }, { f: 60 }, { f: 150 }, { f: 195 }].map(p => ({ ...p, key: picKey(fj, p.f), on: true, exact: true }));
  assert.equal(restamp(fj, pics).length, 0);
  fj.acts[1].light = { sun: 'night' };
  const stale = restamp(fj, pics);
  assert.deepEqual(stale.map(p => p.f), [150, 195]);
  assert.ok(stale.every(p => !p.on && !p.exact && p.key === picKey(fj, p.f)));
  assert.ok(pics.filter(p => !stale.includes(p)).every(p => p.on && p.exact));
});

test('a picture drawn by other code or assets has another key, so a card is not kept after a set, costume or renderer changes', () => {
  const k = b => picKey(film(), 40, b);
  assert.equal(k('a1'), k('a1'));
  assert.notEqual(k('a1'), k('a2'));
  assert.notEqual(k('a1').split('-')[0], picKey(film(), 40).split('-')[0]);
  const pics = [{ f: 40, key: k('a1'), on: true, exact: true, rough: false }];
  assert.equal(restamp(film(), pics, 'a1').length, 0);
  assert.equal(restamp(film(), pics, 'a2').length, 1, 'the card is drawn again under its new key');
  assert.equal(pics[0].exact, false);
});
