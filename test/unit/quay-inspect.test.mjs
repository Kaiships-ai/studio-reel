// The Quầy's Thiết kế (styles/stick-man/quay/design.js) draws one control per number and colour param a Look can change,
// read from inspect (engine/figure/inspect.js): the body's (plan.js BODY_PARAMS) and every worn part's, each with its
// catalog label, range and default. Each control's patch does what it shows on a live figure, at the cost its tag says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { mergeLook, parseLook } = await S_('engine/figure/look.js');
const { inspect } = await S_('engine/figure/inspect.js'), { BODY_PARAMS } = await S_('engine/figure/plan.js');
const { controls, patchOf, clampTyped, presets, replacePatch } = await S_('quay/design.js'), { shelves } = await S_('quay/closet.js');

const doctor = shelves(CATALOG).find(s => s.id === 'outfit').groups[0].tiles.find(t => t.value === 'doctor').patch;
const START = parseLook(mergeLook({ name: 'Spoony', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, doctor), CATALOG);
const ctl = L => controls(inspect(L, CATALOG));
const slidable = d => d.kind === 'number' || d.kind === 'colour';

test('the start (side hair, doctor) shows the approved prototype\'s five controls, sizes on release, colours live', () => {
  const C = ctl(START);
  assert.deepEqual(C.map(c => [c.group, c.label, c.live]), [['Thân', 'Cao', false], ['Thân', 'Rộng vai', false], ['Thân', 'Cỡ đầu', false], ['Màu', 'Màu tóc', true], ['Màu', 'Màu da', true]]);
  assert.deepEqual(C.map(c => [c.min, c.max, c.value]), [[60, 140, 100], [50, 200, 100], [70, 150, 100], [0, 100, 0], [0, 100, 0]]);
  const bare = ctl(parseLook({ body: {}, parts: START.parts.hair ? { hair: START.parts.hair } : {} }, CATALOG));
  assert.deepEqual(bare.filter(c => c.group === 'Thân').map(c => [c.label, c.live]), [['Cao', true], ['Rộng vai', false], ['Cỡ đầu', true]], 'bare: scale and head size are live, girth never is (plan.js BODY_LIVE)');
});

test('one control per number and colour param of the body and of every part, with its label, range and default', () => {
  const body = ctl(START).filter(c => c.at === 'body');
  assert.deepEqual(body.map(c => c.name).sort(), Object.keys(BODY_PARAMS).sort());
  for (const c of body) { const d = BODY_PARAMS[c.name]; assert.equal(c.label, d.label); if (d.kind === 'number') assert.deepEqual([c.min, c.max, c.def], [d.min * 100, d.max * 100, d.default * 100].map(Math.round), c.id); }
  let n = 0;
  for (const P of Object.values(CATALOG.parts)) {
    const L = parseLook({ body: {}, parts: { [P.slot]: { part: P.name } } }, CATALOG), C = ctl(L).filter(c => c.at === P.slot);
    const want = Object.entries(P.params).filter(([, d]) => slidable(d));
    assert.deepEqual(C.map(c => c.name).sort(), want.map(([k]) => k).sort(), `${P.name}: one control per number and colour param`);
    for (const [k, d] of want) {
      const c = C.find(x => x.name === k); n++;
      assert.equal(c.label, `${d.label} ${P.label.toLowerCase()}`, `${P.name}.${k} label`);
      assert.equal(c.live, d.cost === 'live', `${P.name}.${k} cost`);
      if (d.kind === 'number') assert.deepEqual([c.kind, c.min, c.max, c.def, c.value], ['size', d.min, d.max, d.default, d.default], `${P.name}.${k} range and default`);
      else assert.deepEqual([c.kind, c.value], d.swatches?.length === 2 ? ['ramp', 0] : ['well', d.default == null ? null : c.value], `${P.name}.${k}: at its default`);
    }
  }
  assert.ok(n >= 30, `${n} part params`);
});

test('each control\'s patch moves the live figure at the cost its tag says, and the control reads back what it was set to', () => {
  const looks = [START, parseLook({ body: {}, parts: { hair: { part: 'bun' }, head: { part: 'flatCap' } } }, CATALOG), parseLook({ body: { motionBody: 'heavy', girth: 1.9 }, parts: { hair: { part: 'toonHair', params: { style: 'afro' } }, head: { part: 'railCap' } } }, CATALOG)];
  for (const L0 of looks) {
    const fig = createFigure(L0, CATALOG);
    for (const c of ctl(L0)) {
      const to = c.kind === 'well' ? '#336699' : c.kind === 'ramp' ? 37 : c.value === c.max ? c.min : c.max;
      const r = fig.apply(patchOf(c, to));
      assert.ok(r.ok, `${c.id} -> ${to}: ${r.error}`);
      if (c.live) assert.equal(r.plan.cost, 'live', `${c.id} is tagged đổi ngay`); else assert.notEqual(r.plan.cost, 'live', `${c.id} is tagged áp khi thả`);
      assert.equal(ctl(fig.look).find(x => x.id === c.id).value, to, `${c.id} reads back ${to}`);
      const back = fig.apply(patchOf(c, c.value));
      assert.ok(back.ok, `${c.id} back: ${back.error}`);
      assert.equal(ctl(fig.look).find(x => x.id === c.id).value, c.value, `${c.id} back at ${c.value}`);
    }
    assert.deepEqual(fig.look, L0, 'every control set back: the Look it started on');
    fig.dispose();
  }
});

test('a typed value out of range is clamped with one line; in range it is taken as typed', () => {
  const head = ctl(START).find(c => c.label === 'Cỡ đầu');
  assert.deepEqual(clampTyped(head, '250'), { ui: 150, note: 'Đã kẹp: gõ 250, Cỡ đầu chỉ nhận 70 đến 150, nên lấy 150.' });
  assert.deepEqual(clampTyped(head, '10'), { ui: 70, note: 'Đã kẹp: gõ 10, Cỡ đầu chỉ nhận 70 đến 150, nên lấy 70.' });
  assert.deepEqual(clampTyped(head, ' 120 '), { ui: 120, note: null });
  assert.deepEqual(clampTyped(head, '120.5'), { ui: 121, note: null }, 'in range: rounded, not called clamped');
  assert.equal(clampTyped(head, 'abc').ui, 100, 'not a number: the value stays');
  const fig = createFigure(START, CATALOG), r = fig.apply(patchOf(head, clampTyped(head, '250').ui));
  assert.ok(r.ok && fig.look.body.headScale === 1.5, 'the clamped value builds');
  fig.dispose();
});

test('every preset is the start or a catalog cast Look, and clicking it turns the figure into exactly that Look', () => {
  const P = presets(CATALOG, START), fig = createFigure(START, CATALOG);
  assert.deepEqual(P.map(p => p.id), ['start', ...Object.keys(CATALOG.cast)]);
  for (const p of [...P.slice(1), P[0]]) {
    const r = fig.apply(replacePatch(fig.look, p.look));
    assert.ok(r.ok, `${p.id}: ${r.error}`);
    assert.deepEqual(fig.look, p.id === 'start' ? START : CATALOG.cast[p.id], `${p.id}: the figure wears its Look`);
  }
  fig.dispose();
});

test('a read-only Look (from closures no part describes) shows its controls locked', () => {
  const opaque = parseLook({ body: {}, parts: { hair: { part: 'legacy:closure', params: { why: 'test' } } }, opaque: true }, CATALOG);
  const C = ctl(opaque);
  assert.ok(C.length && C.every(c => c.readOnly), 'every control read-only');
  assert.ok(!ctl(START).some(c => c.readOnly), 'control: the start is not');
});
