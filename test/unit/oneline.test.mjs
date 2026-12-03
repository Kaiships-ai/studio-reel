// oneline.mjs's pure half (oneline-plan.mjs) and the words-have-pictures gate on the P0 draft (dream studio P1, 30/11).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFormat, validate, buildFilm, camera, FRAMING, HEAD_Z, SIZES, winSpot, prompt, insertCam, INSERT, propDims } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { MOVE } from '../../styles/stick-man/looks/ricksclips.js';
import { runGate } from '../../styles/stick-man/tools/gates/lib/gate.mjs';
import { GATE } from '../../styles/stick-man/tools/gates/pictures.mjs';
import { project, litShare, figureBox, boxShare, propSize } from '../../styles/stick-man/tools/gates/lib/pictures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = p => JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/pictures', p), 'utf8'));
const F = readFormat('what-if').format;

const line = (i, o = {}) => ({ id: `L${String(i).padStart(2, '0')}`, beat: 'hook', text: 'one two three four five six seven eight nine ten', style: 'fast',
  time: 'day', action: 'Idle_Stand_Loop', expr: 'neutral', size: 'WS', see: 'x', must_show: [{ kind: 'figure' }], ...o });
const plan = () => ({ title: 't', mood: 'eerie', lead: 'BRAM', lines: [
  line(1), line(2, { action: 'Move_Walk_Fwd_Loop', size: 'CU' }), line(3, { size: 'MCU' }), line(4, { size: 'EWS' }), line(5, { size: 'FS' }),
  line(6, { time: 'night', text: 'then the power goes out and every window goes black', must_show: [{ kind: 'figure' }, { kind: 'dark', word: 'black' }] }),
  line(7, { time: 'night', text: 'you talk to an empty chair every single night now', must_show: [{ kind: 'figure' }, { kind: 'prop', name: 'chair' }] }),
  line(8, { time: 'night', size: 'MS' }),
  line(9, { time: 'night', text: 'but tonight one window across the street turns on', must_show: [{ kind: 'figure' }, { kind: 'light', word: 'on' }] })] });
const words = p => p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 3.5 + i * 0.3, t1: k * 3.5 + i * 0.3 + 0.25, est: false })));

test('the what-if format reads; a format is one file (no code names a format)', () => {
  assert.equal(F.format, 'what-if');
  assert.ok(Math.abs(F.beats.reduce((s, b) => s + b.share, 0) - 1) < 1e-9, 'beat shares sum to 1');
  assert.match(readFormat('no-such').error, /no format "no-such"/);
  const code = fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline-plan.mjs'), 'utf8') + fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8');
  assert.doesNotMatch(code, /['"`]what-if['"`]/);
});

test('the prompt carries the format and the catalog, never the process docs', () => {
  const P = prompt('What if?', F);
  assert.match(P, /KIT CATALOG/); assert.match(P, /Move_Walk_Fwd_Loop/); assert.doesNotMatch(P, /PROCESS\.md|SKILL\.md/);
  assert.ok(P.length < 8000, `prompt ${P.length} chars`);
});

test('validate: a good plan passes; names off the catalog, a day line after night, a promise the line cannot keep all fail', () => {
  assert.deepEqual(validate(plan(), F), []);
  const bad = plan(); bad.lines[1].action = 'Dance_Loop'; bad.lines[2].time = 'night'; bad.lines[7].must_show.push({ kind: 'prop', name: 'piano' });
  bad.lines[5].must_show[1].word = 'banana'; bad.lines[0].must_show.push({ kind: 'dark' }); bad.mood = 'jolly';
  const E = validate(bad, F).join('\n');
  for (const want of ['Dance_Loop', 'a day line after a night line', 'piano', 'banana', 'dark needs a night line', 'mood "jolly"']) assert.ok(E.includes(want), `${want} in\n${E}`);
});

test('cameras: eye level, never above the head of a lone figure, at every size and for a light or prop line', () => {
  for (const s of SIZES) { const c = camera(s, [3, -0.6]); assert.ok(c.pos[2] <= HEAD_Z, `${s} at ${c.pos[2]}`); assert.ok(c.pos[1] < -0.6); }
  assert.ok(camera('CU', [0, -0.6], { win: winSpot(0) }).pos[2] <= HEAD_Z);
  assert.ok(camera('CU', [0, -0.6], { prop: [1, -0.7, 0] }).pos[2] <= HEAD_Z);
  assert.ok(Object.values(FRAMING).every(([, , z]) => z <= HEAD_Z));
});

test('buildFilm: day act then night act; the blackout and the window land on their words, the chair beside the lead', () => {
  const p = plan(), W = words(p), B = buildFilm(p, W, 'tfilm');
  assert.deepEqual(B.acts.map(a => a.state), ['day', 'night']);
  assert.ok(B.files['reel.js'].includes("setModule\": \"/styles/stick-man/kit/sets/street.js\"") && B.files['reel2.js']);
  const dark = B.promises.find(x => x.kind === 'dark'), light = B.promises.find(x => x.kind === 'light'), chair = B.promises.find(x => x.kind === 'prop');
  assert.equal(dark.f, Math.round(W.find(w => w.line === 'L06' && w.word === 'black').t0 * 30));
  assert.equal(light.f, Math.max(Math.round(W.find(w => w.line === 'L09' && w.word === 'on').t0 * 30), light.frames[0] + 9));
  assert.ok(B.files['reel2.js'].includes(`"blackoutF": ${dark.f}`) && B.files['reel2.js'].includes(`"lightF": ${light.f}`));
  assert.ok(Math.abs(chair.at[0] - 2) < 1.2, 'the chair stands by the lead (who walked 2 m)');
  assert.ok(B.files['reel2.js'].includes('"props": [\n') && /"chair",\s*3,/.test(B.files['reel2.js']), 'the night act places the chair it promised');
  assert.ok(!B.files['reel.js'].includes('"props"'), 'the day act places no prop it did not promise');
  // the window that lights is in the frame of its own line's camera
  const r2 = B.files['reel2.js'], cam = JSON.parse(r2.match(/"why": "L09[^}]*"cam": (\{[^}]*\})/)[1]);
  const uv = project({ pos: cam.pos, target: cam.aim, fov: 2 * Math.atan(18 / cam.lens) * 180 / Math.PI }, [9, 16], light.at);
  assert.ok(uv[0] > 0.05 && uv[0] < 0.95 && uv[1] > 0.05 && uv[1] < 0.95, `window at ${uv}`);
  // and the lead does not stand in front of it (P1 draft 1: the window glowed behind the lead's head)
  for (const x of [-3, 0, 2, 4, 6, 9]) {
    const w = winSpot(x), c = camera('WS', [x, -0.6], { win: w }), C = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI };
    const a = project(C, [9, 16], w), b = project(C, [9, 16], [x, -0.6, 1.0]);
    assert.ok(Math.abs(a[0] - b[0]) >= 0.25 && [a[0], b[0]].every(u => u > 0.1 && u < 0.9), `lead at ${x}: window u ${a[0]}, lead u ${b[0]}`);
  }
});

test('words-have-pictures on the P0 draft (measured from its mp4 and rows): FAIL on the blackout and the final window', () => {
  const v = runGate(GATE, FIX('p0-rows.json'));
  assert.equal(v.state, 'FAIL');
  const missing = v.faults.map(f => `${f.line} ${f.kind}`);
  assert.ok(missing.includes('L05 dark'), missing.join(', '));
  assert.ok(missing.includes('L09 light'), missing.join(', '));
  assert.ok(missing.includes('L07 prop'), missing.join(', '));
});

test('litShare: a warm lit window counts, a cool bright wall does not, figures and captions are left out', () => {
  const w = 20, h = 20, px = Buffer.alloc(w * h * 3, 10);
  const put = (x, y, rgb) => rgb.forEach((v, k) => { px[3 * (y * w + x) + k] = v; });
  for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) put(x, y, [255, 200, 120]);    // a warm lit window
  for (let y = 10; y < 14; y++) for (let x = 10; x < 14; x++) put(x, y, [170, 170, 230]); // a cool moonlit wall: not lit
  assert.equal(litShare(px, w, h), 4);
  assert.equal(litShare(px, w, h, [[0, 0, 0.5, 0.5]]), 0);
});

test('the window spot oneline-plan.mjs computes is the one the street set uses (street.js windowNear)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'styles/stick-man/kit/sets/street.js'), 'utf8');
  assert.match(src, /HOUSE_X\.flatMap\(h => \[h - 2\.7, h \+ 2\.7\]\)\.filter\(w => Math\.abs\(w - x\) >= 5\)/);
  assert.match(src, /, 10\.95, 1\.75\]/);
  assert.deepEqual(winSpot(0), [-9.3, 10.95, 1.75]); assert.deepEqual(winSpot(6), [12.3, 10.95, 1.75]);
});

test('look layers: --recipe none (no layer) is the plain street; light, frame, camera and set fly one camera an act with no jump, the Ricks Clips look and dressing', () => {
  const p = plan(), W = words(p), plain = buildFilm(p, W, 'tfilm'), h2 = buildFilm(p, W, 'tfilm', 30, ['light', 'frame', 'camera', 'set']);
  assert.deepEqual(buildFilm(p, W, 'tfilm', 30, []).files, plain.files, 'no layers = the street as before');
  assert.ok(plain.files['reel.js'].includes("from '/styles/stick-man/kit/sets/street.js'") && h2.files['reel.js'].includes("from '/styles/stick-man/looks/ricksclips.js'"));
  const acts = h2.data;
  for (const A of acts) {
    const D = A.direct;
    assert.equal(D.length, A.frames[1] - A.frames[0] + 1, `${A.name}: one camera a frame`);
    for (let i = 1; i < D.length; i++) {
      const step = Math.hypot(...D[i].cam.pos.map((v, k) => v - D[i - 1].cam.pos[k])), aim = Math.hypot(...D[i].cam.aim.map((v, k) => v - D[i - 1].cam.aim[k]));
      assert.ok(step < 0.35 && aim < 0.6, `${A.name} f${D[i].at.f}: the camera jumps ${step.toFixed(2)} m (aim ${aim.toFixed(2)} m) in one frame`);
    }
    assert.ok(A.setOpts.props.filter(q => q.length === 5).length >= 10 && A.setOpts.props.every(q => q.length === 4 || !q[4].c), `${A.name}: the dressing keeps its own colours`);
  }
  assert.ok(acts[1].setOpts.props.some(q => q[0] === 'chair' && q.length === 4), 'a promised prop stays the red story piece');
  assert.ok(acts[1].setOpts.props.every(q => q.length === 4 || Math.abs(q[1] - acts[1].setOpts.win[0]) > 3.5), 'no dressing in front of the window that lights');
  const L9 = h2.promises.find(q => q.kind === 'light'), D9 = acts[1].direct.filter(d => d.at.f >= L9.f - 1 && d.at.f <= L9.f + 15);
  assert.ok(D9.every(d => JSON.stringify(d.cam) === JSON.stringify(D9[0].cam)), 'the camera holds still while the window lights');
});

test('world layer: an act per world, a dissolve between, the lead restarts at x 0, a dark promise names its lamps, no world comes back', async () => {
  const { WORLDS } = await import('../../styles/stick-man/kit/templates/worlds.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.people = i === 0 ? 2 : 0; });
  assert.deepEqual(validate(P, F, { worlds: true }), []);
  const B = buildFilm(P, words(P), 'w', 30, ['light', 'frame', 'camera', 'world']);
  assert.deepEqual(B.acts.map(a => a.state), ['city', 'home', 'hall']);
  assert.equal(B.data[1].show[0].dissolve, 10); assert.equal(B.data[1].setModule, '/styles/stick-man/kit/sets/worlds.js'); assert.equal(B.data[1].setOpts.world, 'home');
  assert.equal(B.data[1].anim.you[0].pos[0], 0);
  assert.ok(B.data[0].cast.p1 && B.data[0].cast.p2 && !B.data[1].cast.p1);
  const dark = B.promises.find(p => p.kind === 'dark'); assert.deepEqual(dark.src, WORLDS.home.practicals); assert.equal(B.data[1].setOpts.blackoutF, dark.f);
  const light = B.promises.find(p => p.kind === 'light'); assert.equal(light.src.length, 1); assert.deepEqual(B.data[2].setOpts.win, light.at);
  // a walk is followed: the camera's aim reaches where the lead stops by the time the figure gets there, not at the line's end
  const L2 = B.data[0].direct.filter(d => d.at.f >= B.data[0].anim.you[1].f), n = Math.round(2 / 1.4 * 30);
  assert.equal(B.data[0].anim.you[1].to[0], 2); assert.ok(Math.abs(L2[n].cam.aim[0] - 2) < 1e-6 && L2[0].cam.aim[0] < 0.5);
  const back = plan(); back.lines.forEach((l, i) => { l.world = i % 2 ? 'city' : 'home'; });
  assert.ok(validate(back, F, { worlds: true }).some(e => /comes back/.test(e)));
  const nat = plan(); nat.lines.forEach(l => { l.world = 'nature'; });
  assert.ok(validate(nat, F, { worlds: true }).some(e => /needs a world that allows it/.test(e)));
  assert.ok(!B.files['reel.js'].includes('street.js') && B.files['reel.js'].includes('templates/worlds.js'));
});

test('hero layer (opt-in): the named prop at real size (a small one on a crate), an insert on it, approved faces, people beside the lead', async () => {
  const { heroOf, HERO_EXPRS, HERO_SIGN, HERO_CLIPS, HIDES_FACE, STAND } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const ap = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/series/kitfaces/review/faces-approved.json'), 'utf8')).designs.map(d => d.expr);
  assert.ok(HERO_EXPRS.every(e => ap.includes(e)), 'only faces the kit face sheet approved');
  assert.ok(Object.keys(HERO_CLIPS).every(c => !HIDES_FACE.has(c)), 'no clip that bows or turns the face away');
  assert.equal(heroOf('misc/phone'), 'misc/phone'); assert.equal(heroOf('bench-2'), 'street/bench-2'); assert.equal(heroOf('phone'), 'misc/phone'); assert.equal(heroOf('laptop'), 'office/laptop'); assert.equal(heroOf('a unicorn'), HERO_SIGN); assert.equal(heroOf(''), HERO_SIGN);
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = i === 2 ? 'misc/phone' : 'street/bench'; l.insert = true; l.others = i === 2 ? 1 : 0; l.expr = 'shock'; delete l.size; });
  assert.deepEqual(validate(P, F, { hero: true }), []);
  assert.ok(validate({ ...P, lines: P.lines.map(l => ({ ...l, expr: 'fear' })) }, F, { hero: true }).some(e => /expr "fear"/.test(e)), 'a face not approved is refused');
  const B = buildFilm(P, words(P), 'w', 30, ['light', 'frame', 'camera', 'world', 'hero']);
  const H = B.data[0].setOpts.heroes, phone = H.find(h => h[0] === 'misc/phone'), crate = H.find(h => h[0] === STAND && h[1] === phone[1]);
  assert.ok(crate && phone[3] === 0.6, 'a small prop stands on a crate');
  const ins = B.promises.filter(p => p.kind === 'prop');
  assert.ok(ins.length >= 3 && ins.every(p => p.h > 0), 'still lines promise their hero in an insert');
  assert.ok(B.data[0].cast.p1 && B.data[0].anim.p1.length === 3, 'a reactor beside the lead reacts to each line of its world');
  const W2 = buildFilm(P, words(P), 'w', 30, ['light', 'frame', 'camera', 'world']);
  assert.ok(!W2.data[0].setOpts.heroes && !W2.promises.some(p => p.kind === 'prop' && p.name === 'misc/phone'), 'without the hero layer nothing changes');
  assert.doesNotMatch(prompt('What if?', F, { worlds: true }), /hero/);
  const T = plan(); T.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = 'street-lamp'; l.insert = true; l.expr = 'calm'; delete l.size; });
  const TB = buildFilm(T, words(T), 'w', 30, ['light', 'frame', 'camera', 'world', 'hero']), lamp = TB.promises.find(p => p.kind === 'prop');
  const you = TB.data[0].anim.you.filter(k => k.f <= lamp.frames[0]).at(-1).pos;
  for (const f of [lamp.frames[0] + MOVE.glide, lamp.frames[1] - 1]) {
    const c = TB.data[0].direct.find(d => d.at.f === f).cam, row = { camera: { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, px: [9, 16], actors: { you: { pos: [...you, 0], headW: [...you, HEAD_Z] } } };
    const mid = project(row.camera, row.px, [lamp.at[0], lamp.at[1], lamp.at[2] + lamp.h / 2]);
    assert.ok(boxShare(figureBox(row, 'you')) >= 0.25 && mid.every(v => v > 0 && v < 1), `f${f}: the lead and the lamp's middle on screen`);
  }
  // a light line: the lead and the lamp that comes on, the camera aimed between them
  const LL = TB.promises.find(p => p.kind === 'light'), LD = TB.data.flatMap(d => d.direct).find(d => d.at.f === LL.f);
  assert.ok(LD.cam.pos[0] < LD.cam.aim[0] && LD.cam.aim[0] > 0 && LD.cam.aim[0] < LL.at[0] && LD.cam.lens === 30);
});

test('beat layer (opt-in, with hero): a view type a shot never twice in a row, a standing lead acts, the hero drops into its insert, dressing kept clear, a whip that snaps', async () => {
  const { actOf, STANDING, LEAD_VIEWS } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.others = 0; l.expr = i % 2 ? 'calm' : 'shock'; l.action = 'Idle_Stand_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero'], B = buildFilm(P, words(P), 'w', 30, [...L, 'beat']), H = buildFilm(P, words(P), 'w', 30, L);
  // a standing lead acts the line instead (under 25 % of beats stand)
  const clips = B.data.flatMap(d => d.anim.you.map(k => k.clip));
  assert.ok(clips.filter(c => STANDING.has(c)).length / clips.length < 0.25, 'standing beats under 25 %');
  assert.equal(actOf({ action: 'Idle_Stand_Loop', expr: 'calm' }), 'Gest_Point_Once'); assert.equal(actOf({ action: 'Move_Walk_Fwd_Loop', expr: 'calm' }), 'Move_Walk_Fwd_Loop');
  assert.ok(B.data.flatMap(d => d.anim.you).filter(k => k.clip === 'Gest_Point_Once').every(k => k.yaw < 0), 'a point turns to the hero on the lead\'s left');
  // the views: never the same type twice in a row, never two eye-level mediums in a row; low at most 1 in 6 lead views
  assert.equal(LEAD_VIEWS.filter(v => v === 'low').length, 1); assert.equal(LEAD_VIEWS.filter(v => v === 'mcu').length, 1);
  const P2 = plan(); P2.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.others = 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const B2 = buildFilm(P2, words(P2), 'w', 30, [...L.filter(x => x !== 'camera'), 'beat']), fl = B2.data.flatMap(d => d.direct.map(x => x.intent));
  assert.ok(fl.length >= 6 && fl.every((v, i) => !i || v !== fl[i - 1]), `no view twice in a row: ${fl.join(' ')}`);
  assert.ok(new Set(fl).size >= 4, 'at least 4 view types');
  // the hero drops into its insert; the dressing keeps clear of the lead, the heroes and every camera
  const hs = B.data[0].setOpts.heroes; assert.ok(hs.some(h => h[5]?.drop > 0), 'a hero drops in');
  const keep = B.data[0].setOpts.dense.keep; assert.ok(keep.some(([x, y]) => x === 0 && y === -0.6), 'the lead\'s spot is kept clear');
  assert.ok(B2.data.every(d => d.direct.every(c => d.setOpts.dense.keep.some(([x, y, r]) => Math.hypot(c.cam.pos[0] - x, c.cam.pos[1] - y) < 0.01 && r >= 0.8))), 'every camera spot is kept clear');
  // a whip that switches at its peak between worlds; without the layer nothing changes
  assert.deepEqual(B.data[1].show[0].whip, 8); assert.equal(B.data[1].show[0].snap, true);
  assert.equal(H.data[1].show[0].dissolve, 10); assert.ok(!H.data[0].setOpts.dense && H.data[0].setOpts.heroes.every(h => h.length === 5), 'without the beat layer nothing changes');
  assert.deepEqual(H.data.flatMap(d => d.anim.you.map(k => k.clip)), P.lines.map(() => 'Idle_Stand_Loop'));
});

test('surface and mood layers (opt-in, round 5): the set gets surface / mood, the reel the mood looks; without them the draft is byte for byte the same', async () => {
  const { LOOKS, LOOKS_MOOD, RIM, WORLD_NAMES } = await import('../../styles/stick-man/kit/templates/worlds.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.others = 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat'], base = buildFilm(P, words(P), 'w', 30, L);
  const S = buildFilm(P, words(P), 'w', 30, [...L, 'surface']), M = buildFilm(P, words(P), 'w', 30, [...L, 'surface', 'mood']);
  assert.ok(S.data.every(d => d.setOpts.surface === true && !d.setOpts.mood) && M.data.every(d => d.setOpts.surface && d.setOpts.mood));
  assert.ok(base.data.every(d => !('surface' in d.setOpts) && !('mood' in d.setOpts)), 'without the layers the set options are round 4\'s');
  const strip = t => t.replace(/,\n\s*"surface": true/g, '').replace(/,\n\s*"mood": true/g, '');
  assert.equal(strip(S.files['reel.js']), base.files['reel.js'], 'the surface layer adds only the set option');
  assert.match(M.files['reel.js'], /import \{ LOOKS_MOOD as LOOKS \}/); assert.match(M.files['reel2.js'], /import \{ LOOKS_MOOD as LOOKS \}/);
  assert.match(base.files['reel.js'], /import \{ LOOKS \} from/);
  // the mood looks: every world, a weaker fill than its own look (the shade side reads), a lens blur when close, a rim
  for (const k of WORLD_NAMES) { assert.ok(LOOKS_MOOD[k].light.fillPower < LOOKS[k].light.fillPower && LOOKS_MOOD[k].look.dofAuto.below > 0, k); assert.ok(RIM[k], `${k} has a rim`); }
  assert.deepEqual(LOOKS.nature.light.sunDir, [0.45, 0.8, -0.35], 'the round-4 looks are untouched');
  const Fi = buildFilm(P, words(P), 'w', 30, [...L, 'fill']); assert.ok(Fi.data.every(d => d.setOpts.dense.fill === true) && base.data.every(d => !('fill' in d.setOpts.dense)), 'fill only with its layer');
});

test('cast and pantry layers (opt-in, P1q): the people are person()s whose every pair the fits table holds; rows of a film only with pantry and its folder; without them the draft is byte for byte the same', async () => {
  const { castOf } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const { personKey, pair, refused, shapeOf } = await import('../../styles/stick-man/kit/cast/compat.js');
  const { expand } = await import('../../styles/stick-man/kit/cast/wardrobe.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'rooftop' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.others = i === 4 ? 2 : 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood'], base = buildFilm(P, words(P), 'w', 30, L);
  const C = buildFilm(P, words(P), 'w', 30, [...L, 'cast']), Pn = buildFilm(P, words(P), 'w', 30, [...L, 'cast', 'pantry'], { pantry: 'films/src/assets' });
  assert.ok(!/person\(/.test(base.files['reel.js']) && base.data.every(d => !d.backdrop && d.cast.you.spec === P.lead), 'without the layers the lead is the plan\'s');
  assert.match(C.files['reel.js'], /import \{ person, toonHair \} from '\/styles\/stick-man\/kit\/film\.js';\nperson\(\{"name":"PANTRY_YOU"/);
  assert.equal(C.files['reel.js'].match(/^person\(/gm).length, C.files['reel2.js'].match(/^person\(/gm).length, 'every reel file defines every person');
  assert.ok(C.data.every(d => Object.values(d.cast).every(c => c.spec.startsWith('PANTRY_'))) && C.data.every(d => !d.backdrop), 'cast swaps the people only');
  const CAST = castOf(P, C.data.flatMap(d => Object.entries(d.anim)));
  assert.deepEqual(Object.keys(CAST).sort(), ['p1', 'p2', 'you']);
  for (const { look, clips } of Object.values(CAST)) {   // what person() checks in the page: none of it refused
    const key = personKey({ body: 'adult', girth: look.girth, outfit: look.outfit });
    assert.deepEqual(refused([pair('face', 'adult', 'adult'), ...expand(look.outfit).map(shapeOf).map(g => pair('outfit', g, 'adult')), ...clips.map(n => pair('clip', key, n)), ...clips.map(n => pair('hair', look.hair[0], n))]), [], JSON.stringify(look));
  }
  assert.equal(new Set(Object.values(CAST).map(c => JSON.stringify(c.look))).size, 3, 'no two people wear the same look');
  assert.throws(() => castOf(P, [['you', [{ clip: 'Not_A_Clip' }]]]), /no look of/);
  assert.equal(Pn.files['reel.js'], C.files['reel.js'], 'pantry adds only act backdrops, and none without the files');
  const { rows } = await import('../../styles/stick-man/kit/templates/pantry.js');
  assert.deepEqual(rows('films/src/assets', 'hall').map(r => [r.file, r.piece]), [['films/src/assets/bank_city_counter.glb', '../../../../films/src/assets/bank_city_counter']]);
  assert.ok(Pn.data.every(d => !d.backdrop), 'a row whose file is not there is left out');
  assert.ok(buildFilm(P, words(P), 'w', 30, [...L, 'cast', 'pantry']).data.every(d => !d.backdrop), 'no --pantry folder, no rows');
});

test('one world (--world one, P1q A1): the spots of one city side by side, at most two acts (one hard cut), one flight a act with a hop between spots; without it the draft is byte for byte the same', async () => {
  const OW = await import('../../styles/stick-man/kit/templates/oneworld.js');
  const P = plan(); P.world = 'city'; P.lines.forEach((l, i) => { l.spot = ['office', 'office', 'nature', 'nature', 'hall', 'city', 'rooftop', 'rooftop', 'home'][i]; l.hero = 'street/bench'; l.insert = true; l.others = i === 4 ? 1 : 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood'];
  const { oneNorm } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs'), cp = () => JSON.parse(JSON.stringify(P));
  const base = buildFilm(oneNorm(cp()), words(P), 'w', 30, L), one = buildFilm(JSON.parse(JSON.stringify(P)), words(P), 'w', 30, L, { one: true });
  assert.deepEqual(buildFilm(oneNorm(cp()), words(P), 'w', 30, L, { one: false }).files, base.files, 'one off: the draft as before');
  assert.equal(base.data.length, 6, 'without one: an act per spot'); assert.equal(one.data.length, 2, 'one world: two acts, one hard cut');
  assert.match(prompt('x', F, { hero: true, one: true }), /ONE world/); assert.doesNotMatch(prompt('x', F, { hero: true }), /ONE world/);
  const P2 = JSON.parse(JSON.stringify(P)); P2.world = 'mars'; assert.ok(validate(P2, F, { hero: true, one: true }).some(e => /world "mars"/.test(e)));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(P)), F, { hero: true, one: true }), []);
  const spots = one.data.flatMap(d => d.setOpts.spots), xs = spots.map(s => s.x);
  assert.deepEqual(spots.map(s => s.world), ['office', 'nature', 'hall', 'city', 'rooftop', 'home']);
  spots.forEach((s, k) => { if (k) assert.ok(xs[k] + OW.EXT[s.world][0] >= xs[k - 1] + OW.EXT[spots[k - 1].world][1], `${s.world} overlaps ${spots[k - 1].world}`); });
  for (const d of one.data) {
    assert.equal(d.setModule, '/styles/stick-man/kit/sets/oneworld.js'); assert.equal(d.setOpts.sky, 'city');
    const f = d.direct.map(e => e.at.f); assert.deepEqual(f, Array.from({ length: d.frames[1] - d.frames[0] + 1 }, (_, i) => d.frames[0] + i), 'one camera entry a frame');
    for (let i = 1; i < d.direct.length; i++) { const a = d.direct[i - 1].cam.pos, b = d.direct[i].cam.pos; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 6, `no jump at ${f[i]}`); }
    assert.ok(d.direct.some(e => e.intent === 'hop'), 'a flyCam hop between spots');
    assert.ok(Object.keys(d.cast).every(id => id === 'you' || /^p\ds\d$/.test(id)), 'a spot\'s people are its own');
  }
  assert.deepEqual(one.data[1].show, [{ from: one.data[1].frames[0], dissolve: 0 }], 'the act change is the one hard cut');
  const dark = one.promises.find(q => q.kind === 'prop'), x = spots[one.acts.flatMap(A => A.spots).indexOf(P.lines.find(l => l.id === dark.line).spot)].x;
  assert.ok(Math.abs(dark.at[0] - base.promises.find(q => q.kind === 'prop' && q.line === dark.line).at[0] - x) < 0.01, 'a promise is measured where its spot stands');
  assert.throws(() => buildFilm(JSON.parse(JSON.stringify(P)), words(P), 'w', 30, ['light', 'world'], { one: true }), /needs the world/);
});

test('one world links (--link portal|city|mixed, P1q world r1): a portal jumps only inside the dark of two doorways, a street hop rides the avenue, mixed takes doorways only round an interior; no --link is the hop as before', async () => {
  const OW = await import('../../styles/stick-man/kit/templates/oneworld.js');
  const P = plan(); P.world = 'city'; P.lines.forEach((l, i) => { l.spot = ['office', 'office', 'nature', 'nature', 'hall', 'city', 'rooftop', 'rooftop', 'home'][i]; l.hero = 'street/bench'; l.insert = true; l.others = i === 4 ? 1 : 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood'], cp = () => JSON.parse(JSON.stringify(P));
  assert.deepEqual(buildFilm(cp(), words(P), 'w', 30, L, { one: true, link: null }).files, buildFilm(cp(), words(P), 'w', 30, L, { one: true }).files, 'no link: as before');
  assert.throws(() => buildFilm(cp(), words(P), 'w', 30, L, { one: true, link: 'teleport' }), /--link/);
  const D = OW.DOOR_SIZE, inDark = (p, d, x) => { const [dx, dy] = OW.DOOR[d.world][d.kind], y0 = d.kind === 'out' ? dy - D.d : dy;
    return Math.abs(p[0] - (x + dx)) < D.w / 2 && p[1] > y0 && p[1] < y0 + D.d && p[2] > 0 && p[2] < D.h; };
  for (const link of OW.LINKS) {
    const one = buildFilm(cp(), words(P), 'w', 30, L, { one: true, link });
    for (const d of one.data) {
      const doors = d.setOpts.doors || [];
      assert.equal(!!d.setOpts.city, link !== 'portal', `${link}: the city of blocks`);
      for (let i = 1; i < d.direct.length; i++) { const a = d.direct[i - 1].cam.pos, b = d.direct[i].cam.pos;
        if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 6) continue;
        assert.ok(doors.some(q => q.kind === 'out' && inDark(a, q, q.x)) && doors.some(q => q.kind === 'in' && inDark(b, q, q.x)), `${link}: a jump at ${d.direct[i].at.f} outside the dark`); }
      const spots = d.setOpts.spots.map(s => s.world);
      for (let k = 1; k < spots.length; k++) { const how = OW.linkOf(link, spots[k - 1], spots[k]);
        assert.equal(doors.some(q => q.kind === 'in' && q.world === spots[k]), how === 'portal', `${link}: ${spots[k - 1]} -> ${spots[k]} ${how}`); }
    }
  }
  assert.equal(OW.linkOf('mixed', 'city', 'rooftop'), 'street'); assert.equal(OW.linkOf('mixed', 'city', 'office'), 'portal'); assert.equal(OW.linkOf('city', 'hall', 'office'), 'street');
});

test('roles layer (opt-in, P1 A1): the script names the lead\'s role, 2-4 roles and a crowd kind; each person is the role\'s first look the fits table holds for its clips; a crowd only where a line asks; without it the draft is byte for byte the same', async () => {
  const { castOf, roleById, crowdOf, walkersOf, CROWD_N, CROWD_WALK, castFaults, standIns, STAND_INS, REACT_AT, ENTER_M } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const { personKey, pair, refused, shapeOf } = await import('../../styles/stick-man/kit/cast/compat.js');
  const { expand } = await import('../../styles/stick-man/kit/cast/wardrobe.js');
  const { ROLES, CROWDS, ROLE_NAMES } = await import('../../styles/stick-man/kit/templates/pantry.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'rooftop' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size;
    l.with = i === 4 ? ['doctor', 'police'] : i === 7 ? ['chef'] : []; l.crowd = i >= 6; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood', 'cast'], C = buildFilm(P, words(P), 'w', 30, L);
  assert.equal(buildFilm(P, words(P), 'w', 30, [...L, 'roles']).files['reel.js'], C.files['reel.js'], 'roles without a cast block in the plan: the cast layer as it was');
  const Pr = { ...structuredClone(P), cast: { lead: 'everyman', roles: ['doctor', 'police', 'chef'], crowd: 'hospital' } }, R = buildFilm(Pr, words(Pr), 'w', 30, [...L, 'roles']);
  assert.deepEqual(castFaults(Pr), []);
  assert.equal(castFaults({ lines: [], cast: { lead: 'king', roles: ['doctor'], crowd: 'zoo' } }).length, 4, 'an unknown lead, too few roles, an unknown crowd, a role never shown');
  assert.deepEqual(castFaults({ ...Pr, lines: [{ id: 'L01', with: ['pilot', 'doctor', 'police', 'chef'] }] }).map(e => e.split(' ').slice(0, 3).join(' ')), ['cast.crowd is hospital', 'line 1 (L01):'], 'a crowd no line fills, a with of more than 2 or not of the roles');
  assert.match(validate({ ...P, lead: undefined, lines: P.lines }, F, { hero: true, roles: true }).join('\n'), /no cast block/);
  const ids = d => Object.keys(d.cast).sort();
  assert.deepEqual(ids(R.data[1]), ['doctor', 'police', 'you'], 'the roles a line names stand beside the lead');
  assert.deepEqual(ids(R.data[2]), ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'chef', 'you'], 'the crowd only in the act whose lines ask for it');
  assert.ok(R.data[0].cast.c1 == null && Object.keys(R.data[2].cast).filter(k => /^c\d$/.test(k)).length === CROWD_N + CROWD_WALK.length);
  // round 1: a role is there only round its line: it waits off to the side, walks in before its line, walks out after it
  const dk = R.data[1].anim.doctor, at = [REACT_AT[0][0], +(-0.6 + REACT_AT[0][1]).toFixed(2)], line5 = R.storyboard.lines[4];
  assert.deepEqual(dk.map(k => k.clip.split('_')[1]), ['Stand', 'Walk', ...dk.slice(2, -1).map(k => k.clip.split('_')[1]), 'Walk'], 'off, in, its line, out');
  assert.deepEqual([dk[0].pos, dk[1].to, dk.at(-1).pos, dk.at(-1).to], [[+(at[0] + ENTER_M).toFixed(2), at[1]], at, at, [+(at[0] + ENTER_M).toFixed(2), at[1]]]);
  assert.ok(dk[1].f < dk[2].f && dk.at(-1).f > dk[2].f && line5);
  // half the crowd or more walks across the act
  const crowd = Object.entries(R.data[2].anim).filter(([k]) => /^c\d$/.test(k)), walking = crowd.filter(([, ks]) => ks.some(k => k.clip === 'Move_Walk_Fwd_Loop' && k.to));
  assert.ok(walking.length * 2 >= crowd.length, `${walking.length} of ${crowd.length} crowd people walk`);
  // a look whose clip the table blocks plays a stand-in of the same beat that passes, never the blocked clip
  const doc = ROLES.doctor[0], sw = standIns(doc, ['Gest_Clap_Loop', 'Idle_Stand_Loop']);
  assert.deepEqual(sw, { Gest_Clap_Loop: 'Gest_Wave_Loop', Idle_Stand_Loop: 'Idle_Stand_Loop' }, 'the doctor coat claps into its arm (6.7 mm): it waves');
  assert.equal(standIns({ outfit: ['job:worker'], hair: ['crop', [0, 0, 0]] }, ['React_Surprise_Once']), null, 'the hi-vis vest has no passing surprise or startle: no stand-in');
  for (const [c, alt] of Object.entries(STAND_INS)) assert.ok(!alt.includes(c), `${c} is not its own stand-in`);
  const CAST = castOf(Pr, R.data.flatMap(d => Object.entries(d.anim)), roleById(Pr, R.acts.map((A, i) => ({ ...A, crowd: !!R.data[i].cast.c1 }))));
  for (const [id, { role, look, clips }] of Object.entries(CAST)) {
    const key = personKey({ body: 'adult', girth: look.girth, outfit: look.outfit });
    assert.deepEqual(refused([pair('face', 'adult', 'adult'), ...expand(look.outfit).map(shapeOf).map(g => pair('outfit', g, 'adult')), ...clips.map(n => pair('clip', key, n)), ...clips.map(n => pair('hair', look.hair[0], n))]), [], `${id} ${JSON.stringify(look)}`);
    assert.equal(role, id === 'you' ? 'everyman' : /^c\d$/.test(id) ? CROWDS.hospital[(+id.slice(1) - 1) % CROWDS.hospital.length] : id);
  }
  assert.ok(ROLE_NAMES.every(r => ROLES[r]?.length), 'every role the script may name has looks');
  for (const r of ['doctor', 'police', 'chef']) assert.ok(ROLES[r].some(L => JSON.stringify(L) === JSON.stringify(CAST[r].look)), `${r} wears one of its own looks, never one a crowd member took first`);
  assert.equal(crowdOf(Pr).length, CROWD_N); assert.equal(walkersOf(Pr).length, CROWD_WALK.length);
  const keep = R.data[2].setOpts.dense.keep; for (const { id } of crowdOf(Pr)) { const { at } = R.data[2].cast[id]; assert.ok(keep.some(([x, y]) => x === at[0] && y === at[1]), 'the dressing keeps clear of the crowd'); }
  for (const [, ks] of walking) for (const k of ks.filter(q => q.to)) assert.ok(keep.some(([x, y]) => Math.hypot(x - (k.pos[0] + k.to[0]) / 2, y - k.pos[1]) < 0.8), 'and of each walker\'s path');
  // the film's cast: the doctor in its own coat, waving where the line claps (castOf with stand-ins, as buildFilm casts the roles layer)
  const CS = castOf(Pr, R.data.flatMap(d => Object.entries(d.anim)), roleById(Pr, R.acts.map((A, i) => ({ ...A, crowd: !!R.data[i].cast.c1 }))), { stand: true });
  assert.deepEqual(CS.doctor.look, ROLES.doctor[0]); assert.ok(!CS.doctor.clips.includes('Gest_Clap_Loop'));
  assert.ok(R.data[1].anim.doctor.some(k => k.clip === 'Gest_Wave_Loop') && R.data[1].anim.doctor.every(k => k.clip !== 'Gest_Clap_Loop') && R.files['reel2.js'].includes('job:doctor'), 'the reel plays the stand-in where the line claps');
});

test('one world with roles (merge of world r1 and cast r1): every spot\'s person is cast under its spot id, a named role wears one look at every spot', async () => {
  const P = plan(); P.world = 'city'; P.cast = { lead: 'everyman', roles: ['doctor', 'police'], crowd: 'hospital' };
  P.lines.forEach((l, i) => { l.spot = ['office', 'office', 'nature', 'nature', 'hall', 'city', 'rooftop', 'rooftop', 'home'][i]; l.hero = 'street/bench'; l.insert = true; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size;
    l.with = i === 1 || i === 6 ? ['doctor'] : i === 4 ? ['police'] : []; l.crowd = i === 4; });
  const B = buildFilm(P, words(P), 'w', 30, ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood', 'cast', 'roles'], { one: true, link: 'portal' });
  const heads = [...(B.files['reel.js'] + B.files['reel2.js']).matchAll(/name":"(PANTRY_[A-Z0-9]+)"/g)].map(m => m[1]);
  for (const d of B.data) for (const id of Object.keys(d.cast)) assert.ok(heads.includes(`PANTRY_${id.toUpperCase()}`), `${id} has a person()`);
  const docs = [...B.files['reel.js'].matchAll(/person\((\{"name":"PANTRY_DOCTORS\d[^\n]*)\);/g)].map(m => m[1].replace(/PANTRY_DOCTORS\d/, '').replace(/"clips":\[[^\]]*\]/, ''));
  assert.equal(docs.length, 2); assert.equal(docs[0], docs[1], 'the doctor at two spots wears the same look');
  assert.ok(B.data.some(d => Object.keys(d.cast).some(id => /^c\ds\d$/.test(id))), 'the crowd at its spot');
});

test('place layer, --join, --dof (world r2): an object at the lens through its own shot only, never on a face; shots meet on cuts and drift; places meet on a cut or a 6 / 12 frame dissolve; without them the draft is byte for byte the same', async () => {
  const { FG_PROPS, SILL_FG, INSERT_FG, JOINS, DOFS, PLACE_MOVE } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const LOOK = await import('../../styles/stick-man/looks/ricksclips.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'rooftop' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; l.others = i === 4 ? 1 : 0; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'surface', 'mood'], cp = () => structuredClone(P);
  const base = buildFilm(cp(), words(P), 'w', 30, L);
  assert.deepEqual(buildFilm(cp(), words(P), 'w', 30, L, { join: null, dof: null }).files, base.files, 'no flags: as before');
  assert.throws(() => buildFilm(cp(), words(P), 'w', 30, L, { join: 'wipe' }), /--join/); assert.throws(() => buildFilm(cp(), words(P), 'w', 30, L, { dof: 'max' }), /--dof/);
  for (const [j, n] of Object.entries(JOINS)) assert.deepEqual(buildFilm(cp(), words(P), 'w', 30, L, { join: j }).data.slice(1).map(d => d.show[0].dissolve), [n, n], `${j}: every place change`);
  const D = buildFilm(cp(), words(P), 'w', 30, L, { dof: 'rick' }); assert.ok(D.data.every(d => d.direct.every(e => e.dof === DOFS.rick)));
  const B = buildFilm(cp(), words(P), 'w', 30, [...L, 'place']), all = Object.values({ ...FG_PROPS, s: Object.values(SILL_FG), i: Object.values(INSERT_FG) }).flat();
  let n = 0;
  for (const d of B.data) {
    const fg = (d.setOpts.heroes || []).filter(h => h[5]?.during); n += fg.length;
    for (const h of fg) { assert.ok(all.includes(h[0])); const [a, b] = h[5].during; assert.ok(a >= d.frames[0] && b <= d.frames[1] + 1 && b > a, 'inside its act'); }
    fg.forEach((h, i) => { if (i) assert.ok(h[5].during[0] >= fg[i - 1][5].during[1], 'one shot each, never two at once'); });
    // shots meet on a cut: no frame of the flight glides more than a cut's worth into the next shot
    assert.ok(d.direct.length === d.frames[1] - d.frames[0] + 1);
  }
  assert.ok(n >= 3, `${n} objects at the lens`);
  // the flight: glide 0 cuts at the shot's first frame; arc orbits the push; the defaults leave the flight as it was
  const shots = [{ a: 0, cam: { pos: [0, -3, 1.3], aim: [0, 0, 1.3], lens: 35 } }, { a: 30, cam: { pos: [2, -3, 1.3], aim: [2, 0, 1.3], lens: 35 } }];
  assert.deepEqual(LOOK.flight(shots, 0, 59), LOOK.flight(shots, 0, 59, { push: 0.1, glide: 20, arc: 0 }));
  const F = LOOK.flight(shots, 0, 59, PLACE_MOVE); assert.deepEqual(F[30].cam.pos, shots[1].cam.pos, 'a cut lands on the shot');
  assert.ok(Math.abs(F[29].cam.pos[0]) > 0.1, 'the first shot orbits sideways as it pushes');
});

test('round 3 layers (opt-in, P1q r3): clutter, palette (+ bible), establish, hero1, hook each change only their own part; without them the draft is byte for byte the same', async () => {
  const { LOOKS_MOOD, LOOKS_FILM, KEY, WORLD_NAMES } = await import('../../styles/stick-man/kit/templates/worlds.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = i === 4 ? 'care-home/wall-clock' : 'street/bench'; l.insert = true; l.others = 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'mood'], base = buildFilm(structuredClone(P), words(P), 'w', 30, L);
  const C = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'clutter']);
  assert.ok(C.data.every(d => d.setOpts.clutter === true) && base.data.every(d => !('clutter' in d.setOpts)), 'clutter: a set option only with its layer');
  assert.equal(C.files['reel.js'].replace(/,\n\s*"clutter": true/g, ''), base.files['reel.js'], 'clutter adds only the set option');
  const Pa = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'palette']);
  assert.match(Pa.files['reel.js'], /import \{ LOOKS_FILM as LOOKS \}/); assert.ok(Pa.files['bible.json'] && !base.files['bible.json'], 'the bible only with palette');
  assert.deepEqual(JSON.parse(Pa.files['bible.json']).places.map(p => p.place), Pa.acts.map(A => A.state));
  for (const k of WORLD_NAMES) { assert.equal(LOOKS_FILM[k].grade.exp, LOOKS_MOOD[k].grade.exp, `${k}: brightness by light, never by the grade's exposure`); assert.ok(LOOKS_FILM[k].grade.sat < 1, k);
    if ((KEY[k] ?? 1) > 1) assert.ok(LOOKS_FILM[k].light.power > LOOKS_MOOD[k].light.power, `${k}: a day key is up`); if ((KEY[k] ?? 1) < 1) assert.ok(LOOKS_FILM[k].light.hemi < LOOKS_MOOD[k].light.hemi, `${k}: a night sky is down`); }
  const H = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'hero1']), h1 = H.data.map(d => d.setOpts.hero1).filter(Boolean);
  assert.equal(new Set(h1.map(h => h.name)).size, 1, 'one hero a reel'); assert.ok(h1.every(h => h.frames[1] > h.frames[0]));
  const E = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'establish']);
  E.data.forEach((d, i) => { const c = d.direct[0].cam, b = base.data[i].direct[0].cam, wide = Math.hypot(c.pos[0] - c.aim[0], c.pos[1] - c.aim[1]); assert.ok(wide >= 8 || JSON.stringify(c) === JSON.stringify(b), `act ${i} opens wide or was already wide`); });
  const K = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'hook']), k0 = K.data[0];
  assert.equal(k0.setOpts.hero1?.frames[0], k0.frames[0], 'the hook: the first act holds the hero from its first frame');
  assert.ok(k0.setOpts.heroes.some(h => h[0] === k0.setOpts.hero1.name), 'the hero stands in the first place');
});

test('A/B layers (opt-in, P1q A/B): tex and unify only add their set options (unify: one palette); without them the draft is byte for byte the same', async () => {
  const { LOOKS_ONE, LOOKS_MOOD, FILM, ONE_K, ONE_SAT, KEY_ONE, WORLD_NAMES } = await import('../../styles/stick-man/kit/templates/worlds.js');
  const P = plan(); P.lines.forEach((l, i) => { l.world = i < 3 ? 'city' : i < 6 ? 'home' : 'hall'; l.hero = 'street/bench'; l.insert = true; l.others = 0; l.expr = 'calm'; l.action = 'Gest_Talk_Loop'; delete l.size; });
  const L = ['light', 'frame', 'camera', 'world', 'hero', 'beat', 'mood', 'palette', 'clutter'], base = buildFilm(structuredClone(P), words(P), 'w', 30, L);
  const T = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'tex']), U = buildFilm(structuredClone(P), words(P), 'w', 30, [...L, 'unify']);
  assert.ok(T.data.every(d => d.setOpts.tex === true) && U.data.every(d => d.setOpts.unify === true) && base.data.every(d => !('tex' in d.setOpts) && !('unify' in d.setOpts)), 'a set option only with its layer');
  for (const [B, k] of [[T, 'tex'], [U, 'unify']]) assert.equal(B.files['reel2.js'].replace(new RegExp(`,\\n\\s*"${k}": true`, 'g'), '').replace('LOOKS_ONE as LOOKS', 'LOOKS_FILM as LOOKS'), base.files['reel2.js'], `${k} adds only its set option (and unify its looks)`);
  assert.match(U.files['reel.js'], /import \{ LOOKS_ONE as LOOKS \}/); assert.doesNotMatch(T.files['reel.js'], /LOOKS_ONE/);
  const gap = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  for (const k of WORLD_NAMES) { const o = LOOKS_ONE[k], m = LOOKS_MOOD[k];
    assert.equal(o.grade.sat, ONE_SAT, `${k}: one saturation`); assert.equal(o.light.power, +(m.light.power * KEY_ONE[k]).toFixed(3), `${k}: lit at the one hour`); assert.ok(KEY_ONE[k] >= 0.85, `${k}: never a night key`);
    for (const p of ['shade', 'lit', 'sky', 'ground', 'fill']) assert.ok(gap(o.light[p], FILM[p]) <= (1 - ONE_K) * gap(m.light[p], FILM[p]) + 1e-3, `${k} ${p}: ${ONE_K} of the way to the film's`); }
});

test('textured props (assets/props-tex, P1q A/B): every row CC0 and imported, every .glb in the manifest, each file within the flat catalog\'s 400 KB, every stand-in names a real prop, piece or small thing', async () => {
  const D = path.join(ROOT, 'styles/stick-man/assets/props-tex'), LIST = JSON.parse(fs.readFileSync(path.join(D, 'list.json'), 'utf8')).items, MAN = JSON.parse(fs.readFileSync(path.join(D, 'manifest.json'), 'utf8')).props;
  const { propNames } = await import('../../styles/stick-man/kit/props/catalog.js'), { NOMINAL_H } = await import('../../styles/stick-man/kit/props/textured.js');
  assert.ok(LIST.every(it => it.licence.startsWith('CC0') && it.source === 'Poly Haven'), 'CC0 Poly Haven only');
  assert.deepEqual(Object.values(MAN).map(v => v.id).sort(), LIST.map(it => it.id).sort(), 'every row imported, nothing else');
  assert.deepEqual(fs.readdirSync(D).filter(f => f.endsWith('.glb')).sort(), Object.values(MAN).map(v => v.file).sort(), 'every .glb on disk is in the manifest');
  for (const v of Object.values(MAN)) assert.ok(fs.statSync(path.join(D, v.file)).size <= 400 * 1024, v.file);
  const names = new Set(propNames());
  for (const v of Object.values(MAN)) for (const n of v.stands_for) assert.ok(n.includes(':') ? NOMINAL_H[n] > 0 : names.has(n), `${v.file}: ${n}`);
});

// --recipe none (no layer) writes byte for byte what p1-L1 wrote (review 1 of #254: a walk line's intent became 'fs' and a new
// `data` key joined the output). The hash is buildFilm's whole output on this file's plan, taken on p1-L1's own code
// (origin/KineBeo/p1-L1, 02/12); the code before the fix gave fbb89331...
test('--recipe none (no layer): the output is p1-L1\'s, byte for byte', async () => {
  const { createHash } = await import('node:crypto'), p = plan();
  assert.equal(createHash('sha256').update(JSON.stringify(buildFilm(p, words(p), 'tfilm'))).digest('hex'), '7e9f6fae3c2df2849a1cc5595ab8cf5a90343f0e8897a425c0e613560eb14f15');
});

test('an insert shows a hero 3 m from the lead at the pictures gate\'s size, the lead still in frame; facing the camera only it cannot', () => {
  const [w, d, h] = propDims('misc/book'), hero = { at: [-3, -0.55, 0.6], w, d, h }, lead = [0, -0.6], { PROP_MIN } = GATE.limits;
  const sizes = () => { const c = insertCam(hero, lead, MOVE), cam = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, px = [9, 16];
    return [propSize({ camera: cam, px }, hero.at, h), boxShare(figureBox({ camera: cam, px, actors: { you: { pos: [...lead, 0], headW: [...lead, HEAD_Z] } } }, 'you'))]; };
  const [prop, you] = sizes();
  assert.ok(prop >= PROP_MIN.value && you >= INSERT.leadShare, `book ${prop}, lead ${you}`);
  const keep = { ...INSERT }; Object.assign(INSERT, { faceDeg: 35, ys: [-4.6, -1.2] });
  try { assert.ok(sizes()[0] < PROP_MIN.value, 'the front-only search leaves the book under the gate'); } finally { Object.assign(INSERT, keep); }
});
