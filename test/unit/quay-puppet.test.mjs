// The Quầy's Puppet (styles/stick-man/quay/puppet.js) plays the motion library's clips on the live figure and pins its hands
// and feet, and never writes the Look: the figure's fingerprint and its Look are the same after any Puppet action.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { mergeLook } = await S_('engine/figure/look.js');
const { CLIPS } = await S_('motion-lib/index.js'), { lookup, pair } = await S_('kit/cast/compat.js');
const { POSE } = await S_('quay/stage.js'), { shelves } = await S_('quay/closet.js');
const { MIXAMO, DEFAULT_CLIP, HANDLES, clipGroups, clipOf, loadClip, posed, refusal } = await S_('quay/puppet.js');
const outfit = id => shelves(CATALOG)[2].groups[0].tiles.find(t => t.id === `outfit:${id}`).patch;
const lookIn = (o, style = 'side', body = {}) => mergeLook({ name: 'p', body, parts: { hair: { part: 'toonHair', params: { style } } } }, outfit(o));

test('the Mixamo list is the capture folder, each with its captured frames, and it is listed first as the default', async () => {
  const dir = join(ROOT, 'styles/stick-man/motion-lib/ref/mixamo'), files = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
  assert.deepEqual(Object.keys(MIXAMO).sort(), files);
  assert.equal(files.length, 54);
  for (const n of files) assert.equal((await import(pathToFileURL(join(dir, `${n}.js`)).href)).default.frames.length, MIXAMO[n], n);
  for (const body of ['adult', 'heavy', 'thin', 'child', 'elder']) {
    const G = clipGroups(body, CLIPS);
    assert.deepEqual(G.map(g => g.id), ['mixamo', 'kit'], body);
    assert.equal(G[0].clips[0].id, DEFAULT_CLIP);
    assert.deepEqual(G[1].clips.map(c => c.name).sort(), Object.keys(CLIPS).filter(n => CLIPS[n][body] || CLIPS[n]['*']).sort(), `${body}: every library clip with a version for it`);
  }
});

// the figure at the stage's standing pose: its fingerprint (scene graph, geometry, materials) and its Look
const snap = f => { f.S.pose2(POSE); return { hash: hashFigure(f.S, f.root).hash, look: JSON.stringify(f.look) }; };
test('no Puppet action writes the Look: the fingerprint and the Look are the same after clips, scrubs and pins', async () => {
  for (const [o, body] of [['office', {}], ['doctor', {}], ['dress', { motionBody: 'elder' }]]) {
    const f = createFigure(lookIn(o, 'side', body), CATALOG), before = snap(f), b = f.look.body.motionBody ?? 'adult', G = clipGroups(b, CLIPS);
    for (const id of [DEFAULT_CLIP, 'mixamo:walking', 'mixamo:sitting_idle', G[1].clips[0].id]) {
      const C = await loadClip(clipOf(id, G), b);
      for (const fr of [0, Math.floor(C.n / 2), C.n - 1]) f.S.pose2(posed(C.at(fr, f.S.root.scale.x), { handR: [0.6, 1.9, 0.6], footL: [-0.3, 0.4, 0.3] }));
    }
    const after = snap(f);
    f.S.pose2({ pos: [0.5, 0, 0] }); assert.notEqual(hashFigure(f.S, f.root).hash, before.hash, `${o}: control, the fingerprint sees a figure left where a clip took it`);
    assert.equal(after.look, before.look, `${o}: the Look`);
    assert.equal(after.hash, before.hash, `${o}: the fingerprint`);
    f.dispose();
  }
});

test('a pinned hand goes to its pin and a pinned foot to its target, the clip moving the rest', async () => {
  const f = createFigure(lookIn('office'), CATALOG), C = await loadClip(clipOf(DEFAULT_CLIP, clipGroups('adult', CLIPS)), 'adult');
  const Q = C.at(40, f.S.root.scale.x);
  f.S.pose2(Q); const free = f.S.rig.R.hand.clone(), left = f.S.rig.L.hand.clone();
  const pin = [free.x + 0.3, free.y + 0.5, free.z + 0.2];
  f.S.pose2(posed(Q, { handR: pin }));
  assert.ok(f.S.rig.R.hand.distanceTo({ x: pin[0], y: pin[1], z: pin[2] }) < 0.02, 'the hand on its pin');
  assert.ok(f.S.rig.L.hand.distanceTo(left) < 0.02, 'the other hand where the clip has it');
  const foot = [f.S.rig.L.ankle.x + 0.2, f.S.rig.L.ankle.y + 0.3, f.S.rig.L.ankle.z + 0.1];
  f.S.pose2(posed(Q, { footL: foot }));
  assert.ok(f.S.rig.L.ankle.distanceTo({ x: foot[0], y: foot[1], z: foot[2] }) < 0.05, 'the foot on its target');
  assert.deepEqual(HANDLES.map(h => h[0]), ['handL', 'handR', 'footL', 'footR']);
  assert.deepEqual(posed(Q, {}), Q, 'no pin: the clip\'s pose as it is');
  f.dispose();
});

test('a clip the fits table blocks is refused with its row; one nobody measured plays', () => {
  const blocked = JSON.parse(JSON.stringify(lookup(pair('hair', 'ponytail', 'React_SitDisbelief_Once'))));
  assert.equal(blocked.verdict, 'blocked', 'the table blocks ponytail in React_SitDisbelief_Once');
  const no = refusal({ id: 'kit:React_SitDisbelief_Once', kind: 'kit', name: 'React_SitDisbelief_Once' }, lookIn('office', 'ponytail'), CATALOG);
  assert.equal(no?.pair, blocked.pair);
  assert.equal(refusal({ id: 'kit:React_SitDisbelief_Once', kind: 'kit', name: 'React_SitDisbelief_Once' }, lookIn('office', 'side'), CATALOG), null, 'side hair in it: not blocked');
  assert.equal(refusal({ id: 'mixamo:sitting_disbelief', kind: 'mixamo', name: 'sitting_disbelief' }, lookIn('office', 'ponytail'), CATALOG), null, 'a capture: no row');
});
