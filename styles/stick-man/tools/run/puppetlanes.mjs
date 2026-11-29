// The Quầy's Puppet (styles/stick-man/quay/puppet.js) on the GPU, run through lookbench.mjs (which hands over its page and
// report helpers):
//   puppet-lanes --out <dir>        Q3's live lanes 1-9 -> pp-open.png, pp-idle.png, pp-walk.png, pp-hand.png, pp-coat.png, pp-hair.png,
//                                   pp-scrub.png, pp-all.png, pp-empty.png, puppet-lanes.json; exit 1 on a failed lane (lane 10, the
//                                   sheets compare, is sheetbase.mjs)
//   perf-quay-puppet --out <dir> [--frames 300] [--rounds 3]   a clip played while the right hand's handle is dragged: each frame's work
//                                   (pose, draw, the GPU synced) -> perf-quay-puppet.json; exit 1 when its p95 is over 16 ms
//   puppet-video --out <dir>        Q3-review.mp4: a dressed figure posed by its handles, two clips played (about 45 s)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';

const QUAY = 'styles/stick-man/quay/index.html', DESK = { width: 1440, height: 1000 };
// the figure's joints (W, its own frame) apart by more than this: not the same pose
const JOINT_W = 1e-4;
const worst = (a, b) => Math.max(...['L', 'R'].flatMap(s => Object.keys(a[s]).map(k => Math.hypot(...a[s][k].map((v, i) => v - b[s][k][i])))));

export function puppetRuns({ withPage, out, A, sha, ROOT, stats, run }) {
  const page = (dir, query, size, fn, o = {}) => withPage(dir, query, size, fn, { page: QUAY, ...o });
  const waitClip = p => p.waitForFunction(() => { const s = window.__puppet.state(); return !s.busy && (s.clip || s.err); }, null, { timeout: 60000 });
  const pickClip = async (p, id) => { const r = await p.evaluate(x => window.__puppet.pick(x), id); await waitClip(p).catch(() => {}); return r; };
  const state = p => p.evaluate(() => window.__puppet.state()), look = p => p.evaluate(() => JSON.stringify(window.__state().look));
  // the C1 walk case's chain (test/unit/wardrobe-measure.mjs play: rigStick's figure, the catalog's putOn), headless, at frame f
  const reference = async (list, clip, frames) => {
    const { play } = await import(path.join(ROOT, 'test/unit/wardrobe-measure.mjs')), out = {};
    for (const f of frames) { const S = await play(list, 'adult', { clip, whole: true }, { from: f, to: f }); out[f] = Object.fromEntries(['L', 'R'].map(s => [s, Object.fromEntries(['hip', 'knee', 'ankle', 'shoulder', 'elbow', 'hand'].map(k => [k, S.rig[s][k].toArray()]))])); }
    return out;
  };

  async function lanes() {
    const dir = out(), rows = [], shot = (p, name) => p.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
    const lane = (name, ok, more = {}) => { rows.push({ lane: name, ok, ...more }); console.log(`${name}: ${ok ? 'pass' : 'FAIL'} ${JSON.stringify(more)}`); };
    const { LOOKS } = await import(path.join(ROOT, 'styles/stick-man/kit/cast/sheetcells.js')), listOf = n => LOOKS.find(l => l[0] === n)[1];
    await page(dir, 'tab=puppet', DESK, async p => {
      await waitClip(p); await p.waitForTimeout(1200);
      const s = await state(p), g = await p.evaluate(() => window.__puppet.groups()), on = await p.locator('[data-puppet][aria-pressed="true"]').count();
      await shot(p, 'pp-open');
      lane('1 pp-open', s.clip === 'mixamo:breathing_idle' && s.playing && g[0].id === 'mixamo' && g[0].clips.length === 54 && on === 1 && await p.locator('.hdl').count() === 4,
        { trunk: 'trunk has no Puppet (quay/puppet.js is new): opened at head', clip: s.clip, mixamo: g[0].clips.length, kit: g[1].clips.length, frame: s.f, n: s.n });

      // 2: a breathing_idle frame on the live figure beside a fresh build of its Look posed at the same frame (in the office
      // outfit: a draped coat carries the swing of the frames before it, a fresh one has none)
      await p.evaluate(() => window.__pick('outfit:office')); const L0 = await look(p);
      await p.evaluate(() => window.__puppet.seek(120)); const d = await p.evaluate(() => window.__fresh()); await shot(p, 'pp-idle');
      if (d) for (const [i, u] of (await p.evaluate(() => window.__freshPair)).entries()) fs.writeFileSync(path.join(dir, `pp-idle-${['live', 'fresh'][i]}.png`), Buffer.from(u.split(',')[1], 'base64'));
      // (where a difference comes from: the same frame again once the thumbnails settle, and reached from frame 0)
      await p.waitForTimeout(2000); await p.evaluate(() => window.__puppet.seek(120)); const again = await p.evaluate(() => window.__fresh());
      await p.evaluate(() => { window.__puppet.seek(0); window.__puppet.seek(120); }); const from0 = await p.evaluate(() => window.__fresh());
      // the pose is the rig's when the head (its world matrix, 5 decimals) and the face drawn on it (key, slide, roll) are the fresh
      // build's; pixels left over sit on the face marks' edges (the live face texture re-uploaded, the fresh one new) and are reported
      const face = await p.evaluate(() => window.__freshFace), same = JSON.stringify(face[0]) === JSON.stringify(face[1]);
      lane('2 pp-idle', d === 0 || (same && again === d && from0 === d), { frame: 120, outfit: 'office', pixelsApart: d, again, from0, poseAndFaceSame: same, face: face[0] });

      // 4: the right hand's handle dragged with the mouse: the hand follows, the Look is the same
      await p.evaluate(() => window.__puppet.play(false));
      const h0 = await p.evaluate(() => window.__puppet.dot('handR')), hand0 = await p.evaluate(() => window.__puppet.hand('R'));
      await p.mouse.move(h0.x, h0.y); await p.mouse.down(); await p.mouse.move(h0.x - 40, h0.y - 140, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(300);
      const h1 = await p.evaluate(() => window.__puppet.dot('handR')), hand1 = await p.evaluate(() => window.__puppet.hand('R')), s4 = await state(p), L1 = await look(p);
      await shot(p, 'pp-hand');
      lane('4 pp-hand', !!s4.pins.handR && Math.hypot(h1.x - (h0.x - 40), h1.y - (h0.y - 140)) < 12 && L1 === L0,
        { dotPx: [Math.round(h1.x - h0.x), Math.round(h1.y - h0.y)], wantPx: [-40, -140], handMovedM: +Math.hypot(...hand1.map((v, i) => v - hand0[i])).toFixed(3), lookSame: L1 === L0 });

      // 6: hair changed in the Tủ, back in the Puppet: the clip plays on, the hair rigid on the head
      await p.evaluate(() => window.__puppet.play(true));
      await p.locator('[data-puppet]').first().click(); await p.locator('[data-shelf="hair"]').click();
      const r6 = await p.evaluate(() => window.__pick('style:curly')); await p.locator('[data-puppet]').first().click(); await p.waitForTimeout(400);
      const hs = []; for (let i = 0; i < 3; i++) { hs.push({ f: (await state(p)).f, m: await p.evaluate(() => window.__puppet.hairOnHead()) }); await p.waitForTimeout(250); }
      const s6 = await state(p); await shot(p, 'pp-hair');
      lane('6 pp-hair', r6?.ok && s6.clip === 'mixamo:breathing_idle' && s6.playing && hs[2].f !== hs[0].f && hs.every(h => h.m.every((v, i) => Math.abs(v - hs[0].m[i]) < 1e-5)) && (await p.evaluate(() => window.__state().look.parts.hair.params.style)) === 'curly',
        { frames: hs.map(h => h.f), hairRigid: hs.every(h => h.m.every((v, i) => Math.abs(v - hs[0].m[i]) < 1e-5)) });

      // 8: every Mixamo capture once on this figure: picked, three frames drawn, no page error
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      const all = [];
      for (const id of g[0].clips) { const r = (await state(p)).clip === id ? { id } : await pickClip(p, id); if (r?.id !== id) { all.push({ id, ok: false, r }); continue; }
        const n = (await state(p)).n; for (const f of [0, n >> 1, n - 1]) await p.evaluate(x => window.__puppet.seek(x), f); all.push({ id, ok: !(await state(p)).err, n }); }
      await shot(p, 'pp-all');
      lane('8 pp-all', all.every(a => a.ok) && !errs.length, { played: all.filter(a => a.ok).length, failed: all.filter(a => !a.ok).map(a => a.id), errors: errs });
    });

    // 3 and 7: the library's walk in the dress, its joints frame by frame against the C1 walk case's chain at the same frames
    await page(dir, 'tab=puppet&clip=kit:Move_Walk_Fwd_Loop', DESK, async p => {
      await waitClip(p); await p.evaluate(() => window.__pick('outfit:dress')); await p.waitForTimeout(300);
      const n = (await state(p)).n, frames = [0, 12, Math.floor(n / 3), Math.floor(n / 2), n - 1], ref = await reference(listOf('dress'), 'Move_Walk_Fwd_Loop', frames), got = {};
      for (const f of frames) { await p.evaluate(x => window.__puppet.seek(x), f); got[f] = await p.evaluate(() => window.__puppet.joints()); if (f === 12) await shot(p, 'pp-walk'); }
      const apart = Object.fromEntries(frames.map(f => [f, +worst(got[f], ref[f]).toExponential(2)]));
      lane('3 pp-walk', apart[12] < JOINT_W && (await state(p)).clip === 'kit:Move_Walk_Fwd_Loop', { frame: 12, jointsApartW: apart[12], outfit: 'dress', ref: 'wardrobe-measure play, Move_Walk_Fwd_Loop whole' });
      await p.locator('[data-scrub]').fill(String(Math.floor(n / 2))); await p.waitForTimeout(200); await shot(p, 'pp-scrub');
      lane('7 pp-scrub', frames.every(f => apart[f] < JOINT_W), { frames, jointsApartW: apart });
    });

    // 5: the library's run in the doctor's coat: it plays, with the cloth note clothgate would give
    await page(dir, 'tab=puppet&clip=kit:Move_Run_Fwd_Loop', DESK, async p => {
      await waitClip(p); await p.waitForTimeout(800);
      const s = await state(p), note = await p.locator('#det').textContent(), { UNSAFE } = await import(path.join(ROOT, 'styles/stick-man/kit/cast/clothsafe.js'));
      await shot(p, 'pp-coat');
      lane('5 pp-coat', s.clip === 'kit:Move_Run_Fwd_Loop' && !s.err && note.includes(UNSAFE.Move_Run_Fwd_Loop.why), { note: note.slice(note.indexOf('Vải rủ')), clothgateRule: `UNSAFE.Move_Run_Fwd_Loop: ${UNSAFE.Move_Run_Fwd_Loop.why}` });
    });

    // 9: no clip chosen
    await page(dir, 'tab=puppet&clip=none', DESK, async p => {
      await p.waitForTimeout(800);
      const s = await state(p), det = await p.locator('#det').textContent(), off = await p.locator('[data-scrub]').isDisabled(), fr = await p.locator('#frl').textContent();
      await shot(p, 'pp-empty');
      lane('9 pp-empty', !s.clip && det.includes('Chọn một clip') && off && fr === 'chưa chọn clip' && await p.locator('#hdl').isHidden(), { detail: det.slice(0, 40), scrubOff: off, label: fr });
    });

    fs.writeFileSync(path.join(dir, 'puppet-lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
    process.exitCode = rows.every(r => r.ok) ? 0 : 1;
  }

  async function perf() {
    // in the start's doctor's coat (a draped garment: the costliest pose) and in the office outfit
    const dir = out(), frames = Number(A.frames || 300), rounds = Number(A.rounds || 3), R = {};
    for (let r = 0; r < rounds; r++) for (const outfit of ['doctor', 'office']) await page(dir, 'tab=puppet&clip=mixamo:walking', { width: 1280, height: 800 }, async p => {
      await waitClip(p); if (outfit !== 'doctor') { await p.evaluate(o => window.__pick(`outfit:${o}`), outfit); await waitClip(p); } await p.waitForTimeout(500);
      const m = R[outfit] ||= { workMs: [], pinMs: [], drawMs: [], syncMs: [], gapMs: [], poseAgainMs: [], poseMs: [], lightMs: [], faceMs: [], renderMs: [], stillMs: [] };
      for (const row of await p.evaluate(n => window.__puppet.bench(n), frames)) for (const k of Object.keys(m)) m[k].push(row[k]);
      if (r === rounds - 1) await p.screenshot({ path: path.join(dir, `perf-quay-puppet-${outfit}.png`), fullPage: true });
    });
    const report = { sha: sha(), machine: os.hostname(), frames, rounds, clip: 'mixamo:walking', ...Object.fromEntries(Object.entries(R).map(([o, m]) => [o, Object.fromEntries(Object.entries(m).map(([k, xs]) => [k, stats(xs)]))])),
      rule: 'p95 frame (pin, pose and draw, the GPU synced) <= 16 ms in every outfit' };
    fs.writeFileSync(path.join(dir, 'perf-quay-puppet.json'), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
    process.exitCode = Object.keys(R).every(o => report[o].workMs.p95 <= 16) ? 0 : 1;
  }

  async function video() {
    const dir = out(), raw = path.join(dir, 'video-raw'), size = { width: 1280, height: 800 };
    let v;
    await page(dir, '', size, async p => {
      const hold = ms => p.waitForTimeout(ms), tap = async (sel, ms = 2000) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.locator(sel).first().click(); await hold(ms); };
      const drag = async (h, dx, dy) => { const c = await p.evaluate(x => window.__puppet.dot(x), h); await p.mouse.move(c.x, c.y); await hold(300); await p.mouse.down(); await p.mouse.move(c.x + dx, c.y + dy, { steps: 30 }); await hold(400); await p.mouse.up(); await hold(1500); };
      await hold(1500);
      await tap('[data-shelf="outfit"]', 1200); await tap('#pb [data-pick="outfit:chef"]', 2200);
      await tap('[data-puppet]', 3500);
      await drag('handR', -30, -150); await drag('handL', 40, -120);
      await p.evaluate(() => window.__puppet.play(false)); await hold(800);
      await p.locator('[data-scrub]').scrollIntoViewIfNeeded(); const b = await p.locator('[data-scrub]').boundingBox();
      await p.mouse.move(b.x + 4, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2, { steps: 40 }); await p.mouse.up(); await hold(800);
      await tap('[data-play]', 1500);
      await tap('#pb [data-clip="mixamo:walking"]', 5000);
      await tap('#pb [data-clip="mixamo:waving"]', 4500);
      await tap('#sw [data-pick="body:heavy"]', 4500);
      await tap('#pb [data-clip="kit:Move_Run_Fwd_Loop"]', 4000);
      await tap('[data-puppet]', 2000);
      v = p.video();
    }, { video: raw });
    const webm = await v.path(), mp4 = path.join(dir, 'Q3-review.mp4');
    const r = run('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
    if (r.status !== 0) { console.error(`ffmpeg failed (${r.status}) on ${webm}`); process.exitCode = 1; return; }
    console.log(`puppet-video: ${mp4}`);
  }
  return { 'puppet-lanes': lanes, 'perf-quay-puppet': perf, 'puppet-video': video };
}
