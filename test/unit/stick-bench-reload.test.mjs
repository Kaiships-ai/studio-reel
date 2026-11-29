// The look bench's roundtrip lane (tools/run/lookbench.mjs figure-lanes) compares two page loads pixel by pixel, so a
// reload may change only what the Look says. The figure does not depend on anything else: changed in place, or built in
// a fresh process from its Look sent through JSON, it has one fingerprint, face drawn. The page did: three's GTAOPass (the
// bench stage's ao) draws its denoise noise from Math.random, so two loads differ unless Math.random is seeded, which
// every bench page is (pageserver.mjs seedRandom).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ROOT } from './look-fingerprint.mjs';

const run = code => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').at(-1));

const figure = look => run(`
import { recordingDocument, hashFigure } from './test/unit/look-fingerprint.mjs';
globalThis.document = recordingDocument();
(await import('./styles/stick-man/tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { createFigure } = await import('./styles/stick-man/engine/figure.js'), { CATALOG } = await import('./styles/stick-man/kit/cast/catalog.js');
await import('./styles/stick-man/kit/cast/wardrobe.js'); await (await import('./styles/stick-man/engine/facestyles/index.js')).useFaceStyle();
const POSE = { neck: { nod: 6, turn: 12 }, spine: { bend: 8, twist: 6 }, armR: { raise: 30 } };
const show = S => { S.pose2(POSE); S.root.updateMatrixWorld(true); S.face({ t: 0, expr: 'neutral', cam: [1, -3, 1.6] }); };
const look = ${JSON.stringify(look ?? null)};
let fig;
if (look) { fig = createFigure(look, CATALOG); show(fig.S); }
else {
  fig = createFigure({ name: 'bench', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'pompadour' } } } }, CATALOG);
  show(fig.S); const r = fig.apply({ parts: { head: { part: 'bowler' } } }); if (!r.ok) throw new Error(r.error); show(fig.S);
}
console.log(JSON.stringify({ look: JSON.stringify(fig.look), ...hashFigure(fig.S, fig.group) }));`);

const aoNoise = seed => run(`
${seed == null ? '' : `(await import('./styles/stick-man/tools/render/pageserver.mjs')).seedRandom(${seed});`}
const THREE = await import('three'), { GTAOPass } = await import('three/addons/postprocessing/GTAOPass.js'), { createHash } = await import('node:crypto');
const p = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 540, 960);
console.log(JSON.stringify(createHash('sha256').update(p.pdNoiseTexture.image.data).digest('hex')));`);

test('the roundtrip lane: a figure changed in place and one built in a fresh process from its Look through JSON are the same', () => {
  const a = figure(), b = figure(JSON.parse(a.look));
  assert.equal(b.look, a.look);
  assert.equal(b.hash, a.hash, `meshes ${a.meshes} / ${b.meshes}, canvases ${a.canvases} / ${b.canvases}`);
  assert.ok(a.canvases > 0, 'the face and hair canvases are in the fingerprint');
});

test('a seeded page draws the same ao noise on every load; an unseeded one does not (the control)', () => {
  assert.equal(aoNoise(1), aoNoise(1));
  assert.notEqual(aoNoise(null), aoNoise(null));
});
