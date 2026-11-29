// The Quầy's Puppet: a clip of the motion library played on the live figure in the outfit it wears, and handles on its hands
// and feet that move the pose. Puppet writes the pose and the clip choice only: it never calls fig.apply, so the Look stays
// as the Tủ left it (test/unit/quay-puppet.test.mjs).
//   MIXAMO                     the Mixamo captures (motion-lib/ref/mixamo), name -> captured frames at 30 fps
//   clipGroups(body, CLIPS)    [{ id: 'mixamo' | 'kit', label, clips: [{ id, kind, name, frames }] }]: the Mixamo captures first
//                              (the default), then the library's own clips that have a version for this body
//   loadClip(c, body)          the clip played on that body: { id, body, n, at(f, scale) } (at: the pose of frame f)
//   posed(Q, pins)             the pose with the handles' pins on it: a pinned hand is an ik target, a pinned foot a foot target
//   refusal(c, look, cat)      the kit's fits table blocking this clip on this Look (the hair x clip or outfit x clip row), or null
//   clothNote(c, look, cat)    why a hanging garment is not clean in this clip (kit/cast/clothsafe.js, what clothgate.mjs reports), or null
//   mountPuppet(ctx)           the pane on the Tủ's page (quay/closet.js opens it with ◎ Puppet)
import { W_M } from '#engine/cast.js';
import { lookup, pair, personKey } from '#kit/cast/compat.js';
import { UNSAFE, clipId, hangs } from '#kit/cast/clothsafe.js';

export const MIXAMO = {
  breathing_idle: 299, annoyed_head_shake: 78, carry_idle: 301, carry_walk: 87, carry_walk_to_stop: 148, clapping: 36, crying: 189, defeated: 203,
  fast_run: 17, head_nod_yes: 79, idle_to_sprint: 25, jump: 79, jumping_superhero: 36, kneeling_idle: 129, left_turn_90: 29, look_around: 135,
  look_over_shoulder: 114, looking_shade: 144, old_man_idle: 366, old_man_walk: 39, picking_up: 288, pointing: 109, pointing_seated: 104,
  pointing_stand: 84, putting_down: 311, reaching_out: 121, reacting: 111, run_to_stop: 55, running: 20, sad_walk: 45, shooting_gun: 160,
  sit_down_elder: 134, sit_to_stand: 69, sitting_clap: 101, sitting_clap_b: 126, sitting_disbelief: 144, sitting_idle: 130, sitting_idle_floor: 327,
  sitting_side_look: 121, sitting_talking: 1323, sleeping_idle: 207, stand_to_sit: 68, standing_clap: 134, start_walking: 93, stop_walking: 91,
  surprised: 121, talking: 145, talking_on_a_cell_phone: 317, talking_on_phone: 1166, terrified: 601, typing: 495, walking: 32, waving: 17, yawn: 251,
};
export const DEFAULT_CLIP = 'mixamo:breathing_idle';
// a clip this long is read and played onto the body for a moment the first time (talking_on_phone: ~100 ms on the adult, more on the elder)
export const LONG_FRAMES = 600;
export const HANDLES = [['handL', 'L', 'hand'], ['handR', 'R', 'hand'], ['footL', 'L', 'ankle'], ['footR', 'R', 'ankle']];

const bodyOf = L => L?.body?.motionBody ?? 'adult';
export function clipGroups(body, CLIPS) {
  const mixamo = Object.entries(MIXAMO).map(([name, frames]) => ({ id: `mixamo:${name}`, kind: 'mixamo', name, frames }));
  const kit = Object.entries(CLIPS).filter(([, e]) => e[body] || e['*']).map(([name, e]) => ({ id: `kit:${name}`, kind: 'kit', name, frames: (e[body] || e['*']).frames }));
  return [{ id: 'mixamo', label: 'Mixamo', clips: mixamo }, { id: 'kit', label: 'Tự làm', clips: kit }];
}
export const clipOf = (id, groups) => groups.flatMap(g => g.clips).find(c => c.id === id) ?? null;

// a capture opened from the standing pose and closed back on it (base.js ownClip, the body's own clock and springs), so a
// clip played round and round meets itself; a library clip as the wardrobe measures it (test/unit/wardrobe-measure.mjs
// clipPlace): a travelling loop walks off from standing, four strides and a closing step, a loop in place plays twice
const LOADED = new Map();
export async function loadClip(c, body) {
  const key = `${c.id}|${body}`;
  if (!LOADED.has(key)) LOADED.set(key, (async () => {
    const [{ placeClip, getClip }, { compileTrack, playActor, toPose }] = await Promise.all([import('#motion-lib/index.js'), import('#engine/motion.js')]);
    let rec = null, k;
    if (c.kind === 'mixamo') {
      const [{ default: src }, { ownClip }, { act }] = await Promise.all([import(`#motion-lib/ref/mixamo/${c.name}.js`), import('#motion-lib/base.js'), import('#motion-lib/acts/act.js')]);
      rec = act({ clip: `Mixamo_${c.name}`, loop: false }, b => ownClip({ body: b, src }))(body);
      k = { f: 0, clip: rec.clip, body };
    } else {
      const C = getClip(c.name, body);
      k = C.advance ? { f: 0, clip: c.name, body, to: [C.introTravel + C.outroTravel + 4 * C.advance, 0] } : { f: 0, clip: c.name, body, ...(C.loop ? { times: 2 } : {}) };
    }
    // (placed at the stage's own heading, yaw 0: the figure plays the clip facing the way it stands in the Tủ)
    const keys = placeClip(k, { pos: [0, 0], yaw: 0 }, rec).keys, n = keys[keys.length - 1].f + 1;
    const fr = playActor(compileTrack(keys, {}, { pos: [0, 0], yaw: 0 }, 'kaiships'), 0, n);
    return { id: c.id, body, n, at: (f, scale) => toPose(fr[Math.max(0, Math.min(n - 1, Math.floor(f)))], scale) };
  })().catch(e => { LOADED.delete(key); throw e; }));
  return LOADED.get(key);
}
export const isLoaded = (c, body) => LOADED.has(`${c.id}|${body}`);

export function posed(Q, pins = {}) {
  const out = { ...Q };
  for (const [h, side, joint] of HANDLES) {
    const p = pins[h]; if (!p) continue;
    if (joint === 'hand') out['arm' + side] = { ...(Q['arm' + side] || {}), ik: p, ikw: 1 };
    else out['leg' + side] = { ...(Q['leg' + side] || {}), foot: p };
  }
  return out;
}

// only a row the fits table measured and blocked refuses: a pair nobody measured (every Mixamo capture) plays
export function refusal(c, look, cat) {
  if (c.kind !== 'kit' || !look) return null;
  const hair = look.parts.hair?.part === 'toonHair' ? look.parts.hair.params?.style : null, body = bodyOf(look);
  const rows = [];
  if (hair) rows.push(lookup(pair('hair', hair, c.name)));
  rows.push(lookup(pair('clip', personKey({ body, girth: look.body.girth, scale: look.body.scale, headScale: look.body.headScale, legScale: look.body.legScale, outfit: cat.specOf(look).costume }), c.name)));
  const r = rows.find(x => x.verdict === 'blocked');
  if (!r) return null;
  const [kind] = r.pair.split('|');
  return { field: kind === 'hair' ? `clip = ${c.name} · tóc ${hair}` : `clip = ${c.name} · đồ đang mặc`, allowed: `${r.number} ${r.unit ?? ''}`.trim() + (r.why ? ` (${r.why})` : ''),
    why: kind === 'hair' ? 'cặp tóc × clip bị chặn trong bảng phối (kit/compat.json)' : 'cặp đồ × clip bị chặn trong bảng phối (kit/compat.json)', pair: r.pair };
}

// advisory, as clothgate is: the clip plays
export function clothNote(c, look, cat) {
  if (c.kind !== 'kit' || !look) return null;
  const u = UNSAFE[clipId(c.name)], worn = hangs(cat.specOf(look).costume);
  return u && worn.length ? `${worn.map(w => String(w).split(':')[0]).join(', ')}: ${u.why}` : null;
}

// ---------------------------------------------------------------- the pane
// ctx: { root, st (quay/stage.js), THREE, cat, S () the live figure's rig, look () its Look, opaque () true for a read-only
// Look, locked () true while the Tủ cannot take a change (busy, empty), repaint () the Tủ draws its page again, query }
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const FPS = 30;
export async function mountPuppet(ctx) {
  const { root, st, THREE, cat } = ctx, { CLIPS } = await import('#motion-lib/index.js');
  const P = { on: false, clip: null, C: null, f: 0, playing: true, pins: {}, busy: null, err: null, drag: null, groups: null, body: null, frames: [] };
  const $ = s => root.querySelector(s);
  const groups = () => { const b = bodyOf(ctx.look()); if (P.body !== b) { P.body = b; P.groups = clipGroups(b, CLIPS); } return P.groups; };
  const item = () => clipOf(P.clip, groups());

  // ---- the page parts, each drawn from P
  const head = () => `<div class="dsg"><b>Puppet</b><span>tư thế + clip</span><button class="btn" data-puppet>✕ Đóng, về kệ ${esc(ctx.shelfLabel())}</button></div>`;
  const tile = c => {
    const on = P.clip === c.id, busy = P.busy?.clip === c.id, refused = P.err?.clip === c.id;
    return `<button class="tl${on ? ' on' : ''}${busy ? ' busy' : ''}${refused ? ' refused' : ''}" data-clip="${esc(c.id)}" ${on ? 'aria-pressed="true"' : ''} ${ctx.locked() || P.busy ? 'disabled' : ''}>${busy ? '<span class="bd ok">đang nạp</span>' : ''}<span class="md dot g"></span><span class="pclip" aria-hidden="true">◎</span><span class="cap">${esc(c.name)}</span><span class="fn">${c.frames} khung</span></button>`;
  };
  const body = () => `<div class="pnote">Puppet chỉ đổi tư thế và clip. Tóc, áo, cỡ người giữ nguyên. Kéo các chấm tròn trên nhân vật để đặt tay chân.</div>${ctx.opaque() ? '<div class="why"><b>Look chỉ xem</b>, nhưng clip vẫn chạy: Puppet không ghi vào Look.</div>' : ''}`
    + groups().map(g => `<div class="gh2">${esc(g.label)} · ${g.clips.length} clip${g.id === 'mixamo' ? ' · mặc định' : ''}</div><div class="tgrid">${g.clips.map(tile).join('')}</div>`).join('');
  const frameLabel = () => `khung ${Math.floor(P.f) + 1} / ${P.C.n} · ${FPS} fps`;
  const transport = () => {
    const off = !P.C || !!P.busy;
    return `<div class="tport"><button class="btn" data-play ${off ? 'disabled' : ''} aria-label="${P.playing ? 'Dừng' : 'Chạy'}">${P.playing && !off ? '❚❚' : '▶'}</button><input type="range" min="0" max="${P.C ? P.C.n - 1 : 0}" value="${P.C ? Math.floor(P.f) : 0}" data-scrub ${off ? 'disabled' : ''} aria-label="Tua clip"><span class="fr" id="frl">${P.busy ? 'đang nạp…' : P.C ? frameLabel() : 'chưa chọn clip'}</span></div>`;
  };
  const row = (k, v) => `<div><span class="k">${k}</span><span>${v}</span></div>`;
  const detail = () => {
    if (P.err) { const e = P.err; return `<div class="detail err"><h4>Không chạy được clip này <span class="st miss">bị từ chối</span></h4>${row('Trường', `<code>${esc(e.field)}</code>`)}${row('Đo được', esc(e.allowed))}${row('Vì sao', esc(e.why))}${row('Nhân vật', `giữ như cũ, chưa đổi gì${P.C ? ' · vẫn chạy clip cũ' : ''}`)}</div>`; }
    const c = item();
    if (!c) return '<div class="detail"><h4>Chọn một clip bên phải</h4><div class="mu">Puppet chỉ đổi tư thế và clip. Tóc, áo, cỡ người giữ nguyên.</div></div>';
    const pinned = Object.keys(P.pins).length, cloth = clothNote(c, ctx.look(), cat);
    return `<div class="detail"><h4>${esc(c.name)}</h4>${row('Loại', c.kind === 'mixamo' ? `Mixamo · ${c.frames} khung · ${FPS} fps` : `Tự làm · ${c.frames} khung`)}${row('File nguồn', `<code>${c.kind === 'mixamo' ? `motion-lib/ref/mixamo/${esc(c.name)}.js` : 'motion-lib/index.js'}</code>`)}${row('Trên dáng', esc(P.body))}${row('Ghi vào', 'tư thế và clip · Look không đổi')}${cloth ? row('Vải rủ', `${esc(cloth)} (kit/cast/clothsafe.js, clothgate cũng báo)`) : ''}${pinned ? row('Tay chân', `${pinned} chấm đang ghim · bấm đúp chấm để thả`) : ''}</div>`;
  };
  const bubble = () => (P.busy ? `${esc(P.busy.text)}…` : P.err ? 'bị từ chối · vẫn chạy clip cũ' : P.drag ? `▶ ${esc(item()?.name)} · đang kéo ${P.drag.label}` : P.C ? `▶ ${esc(item()?.name)}` : '');

  // ---- the handles: a dot over each hand and foot, where the last frame drew it
  let dots = null;
  const ensureDots = () => {
    if (dots?.isConnected) return dots;
    dots = document.createElement('div'); dots.id = 'hdl'; dots.className = 'hdls';
    dots.innerHTML = HANDLES.map(([h]) => `<span class="hdl" data-h="${h}" role="slider" aria-label="${{ handL: 'Tay trái', handR: 'Tay phải', footL: 'Chân trái', footR: 'Chân phải' }[h]}"></span>`).join('');
    $('#stage').append(dots); return dots;
  };
  const V = new THREE.Vector3();
  const worldOf = (S, q) => V.copy(q).multiplyScalar(W_M).applyMatrix4(S.root.matrixWorld);
  const placeDots = S => {
    const d = ensureDots(); d.hidden = !P.on || !P.C || !S.rig;
    if (d.hidden) return;
    for (const [h, side, joint] of HANDLES) {
      const el = d.querySelector(`[data-h="${h}"]`), p = worldOf(S, S.rig[side][joint]).project(st.stage.camera);
      el.style.left = `${(p.x + 1) * 50}%`; el.style.top = `${(1 - p.y) * 50}%`; el.classList.toggle('pin', !!P.pins[h]); el.classList.toggle('hot', P.drag?.h === h);
    }
  };

  // ---- a frame: the clip's pose at P.f with the pins, drawn; the stage line, the scrub and the dots follow
  const draw = (S = ctx.S()) => {
    if (!S) return;
    const t0 = performance.now();
    if (P.C) st.show(S, posed(P.C.at(P.f, S.root.scale.x), P.pins)); else st.show(S);
    placeDots(S); P.frames.push(performance.now() - t0); if (P.frames.length > 600) P.frames.shift();
    const fl = $('#frl'); if (fl && P.C && !P.busy) fl.textContent = frameLabel();
    const sr = $('[data-scrub]'); if (sr && P.C && document.activeElement !== sr) sr.value = Math.floor(P.f);
  };
  let raf = 0, last = 0, shown = -1, dirty = true;
  const tick = now => {
    raf = 0; if (!P.on) return;
    if (P.C && P.playing && !P.busy && !P.drag?.scrub) P.f = (P.f + Math.min(0.1, (now - last) / 1000) * FPS) % P.C.n;
    last = now;
    if (bodyOf(ctx.look()) !== P.body && P.clip) { reload(); }
    if (dirty || Math.floor(P.f) !== shown) { shown = Math.floor(P.f); dirty = false; draw(); }
    raf = requestAnimationFrame(tick);
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const paint = () => { if (P.on) ctx.repaint(); };

  // ---- a clip chosen: refused (the old clip keeps playing), or read onto this body (the long state the first time), then played
  let token = 0, started = false;
  async function pick(id) {
    const c = clipOf(id, groups()); if (!c || P.busy || ctx.locked()) return null;
    if (P.clip === id && !P.err) { P.clip = null; P.C = null; P.pins = {}; P.err = null; dirty = true; paint(); return { id: null }; }   // (the clip on again: none, the figure stands)
    const no = refusal(c, ctx.look(), cat);
    if (no) { P.err = { ...no, clip: id }; dirty = true; paint(); return { id, refused: no }; }
    P.err = null;
    const body = P.body, my = ++token, t0 = performance.now(), cold = !isLoaded(c, body);
    if (cold) { P.busy = { clip: id, text: `Đang nạp ${c.name} lần đầu`, long: c.frames >= LONG_FRAMES }; paint(); }
    let C;
    try { C = await loadClip(c, body); } catch (e) { console.error(`puppet ${id}`, e); P.busy = null; P.err = { clip: id, field: `clip = ${c.name}`, allowed: '', why: String(e.message || e) }; paint(); return { id, error: String(e.message || e) }; }
    if (my !== token) return null;
    P.busy = null; P.clip = id; P.C = C; P.f = 0; P.playing = true; P.pins = {}; dirty = true; paint(); run();
    return { id, n: C.n, ms: Math.round(performance.now() - t0), cold };
  }
  // the body changed under a playing clip (a Dáng click): the same clip read onto the new body
  function reload() { const id = P.clip, f = P.f; P.clip = null; P.C = null; P.body = null; groups(); if (clipOf(id, P.groups)) pick(id).then(() => { if (P.C) P.f = Math.min(f, P.C.n - 1); }); else paint(); }

  // ---- the handles dragged: the pointer on a plane facing the camera through the handle, in the figure's own frame
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(), hit = new THREE.Vector3(), nrm = new THREE.Vector3();
  const LABEL = { handL: 'tay trái', handR: 'tay phải', footL: 'chân trái', footR: 'chân phải' };
  const pinAt = (h, x, y) => {
    const S = ctx.S(), r = st.canvas.getBoundingClientRect(), [, side, joint] = HANDLES.find(e => e[0] === h);
    ray.setFromCamera({ x: ((x - r.left) / r.width) * 2 - 1, y: -((y - r.top) / r.height) * 2 + 1 }, st.stage.camera);
    st.stage.camera.getWorldDirection(nrm); plane.setFromNormalAndCoplanarPoint(nrm, worldOf(S, S.rig[side][joint]));
    if (!ray.ray.intersectPlane(plane, hit)) return;
    const q = S.root.worldToLocal(hit.clone()).divideScalar(W_M); P.pins = { ...P.pins, [h]: [q.x, q.y, q.z] }; dirty = true;
  };
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('.hdl'); if (!el || !P.on || !P.C) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); P.drag = { h: el.dataset.h, label: LABEL[el.dataset.h] }; const b = $('#bub'); if (b) b.innerHTML = bubble();
  });
  root.addEventListener('pointermove', e => { if (P.drag?.h) pinAt(P.drag.h, e.clientX, e.clientY); });
  const up = () => { if (!P.drag?.h) return; P.drag = null; paint(); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('dblclick', e => { const el = e.target.closest?.('.hdl'); if (!el || !P.pins[el.dataset.h]) return; const { [el.dataset.h]: _, ...rest } = P.pins; P.pins = rest; dirty = true; paint(); });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-clip],[data-play]'); if (!b || b.disabled || !P.on) return;
    if (b.dataset.clip) pick(b.dataset.clip); else { P.playing = !P.playing; paint(); }
  });
  root.addEventListener('input', e => { if (!('scrub' in e.target.dataset) || !P.C) return; P.f = +e.target.value; P.drag = { scrub: true }; dirty = true; });
  root.addEventListener('change', e => { if (!('scrub' in e.target.dataset)) return; P.drag = null; paint(); });

  const api = {
    get on() { return P.on; },
    head, body, transport, detail, bubble, draw,
    clipName: () => item()?.name ?? null,
    // (the first open plays the default clip, or the one the query names; &clip=none opens on none)
    open: () => { P.on = true; dirty = true; groups(); if (!started) { started = true; const q = ctx.query.get('clip'); if (q !== 'none') pick(q || DEFAULT_CLIP); } run(); },
    close: () => { P.on = false; P.drag = null; if (dots) dots.hidden = true; },
    // what the lanes read (tools/run/puppetlanes.mjs)
    lanes: {
      pick, groups: () => groups().map(g => ({ id: g.id, clips: g.clips.map(c => c.id) })),
      state: () => ({ on: P.on, clip: P.clip, n: P.C?.n ?? null, f: Math.floor(P.f), playing: P.playing, pins: P.pins, busy: P.busy, err: P.err, body: P.body }),
      step: () => { P.playing = false; P.f = (P.f + 1) % (P.C?.n ?? 1); draw(); },   // (one clip frame on, drawn: tools/run/stageprobe.mjs)
      seek: f => { P.playing = false; P.f = Math.max(0, Math.min((P.C?.n ?? 1) - 1, f)); dirty = true; draw(); shown = Math.floor(P.f); paint(); },
      play: on => { P.playing = on; paint(); },
      pin: (h, x, y) => { pinAt(h, x, y); draw(); },
      dot: h => { const el = dots?.querySelector(`[data-h="${h}"]`), r = el?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; },
      hand: side => { const S = ctx.S(); return S?.rig ? worldOf(S, S.rig[side].hand).toArray() : null; },
      frames: P.frames,
      // the rig's joints in the figure's own frame (W): the same numbers whatever the root's place and heading
      joints: () => { const S = ctx.S(); return Object.fromEntries(['L', 'R'].map(s => [s, Object.fromEntries(['hip', 'knee', 'ankle', 'shoulder', 'elbow', 'hand'].map(k => [k, S.rig[s][k].toArray()]))])); },
      // the hair's matrix in the head's frame: rigid on the head when it never changes
      hairOnHead: () => { const S = ctx.S(), M = new THREE.Matrix4().copy(S.parts.head.matrixWorld).invert().multiply(S.parts.hair.matrixWorld); return M.elements.map(x => +x.toFixed(6)); },
      // n frames, each one clip frame on and the right hand's pin moved round a circle by the pointer: the frame's work (pose, draw, the
      // GPU synced) and the interval between frames
      bench: async n => {
        P.playing = false; const c = api.lanes.dot('handR'), out = [];
        if (!c) throw new Error('bench: no right hand handle (no clip?)');
        let last = performance.now(); const r = x => Math.round(x * 100) / 100;
        for (let i = 0; i < n; i++) {
          const at = await new Promise(ok => requestAnimationFrame(ok)), t0 = performance.now();
          P.f = (P.f + 1) % P.C.n; pinAt('handR', c.x + 40 * Math.cos(i / 9), c.y - 30 + 40 * Math.sin(i / 9)); const t1 = performance.now(); draw(); const t2 = performance.now(); st.sync(); const t3 = performance.now();
          const S = ctx.S(), Q = posed(P.C.at(P.f, S.root.scale.x), P.pins), t4 = performance.now(); S.pose2(Q); const poseMs = performance.now() - t4;
          out.push({ workMs: r(t3 - t0), pinMs: r(t1 - t0), drawMs: r(t2 - t1), syncMs: r(t3 - t2), gapMs: r(at - last), poseAgainMs: r(poseMs), ...Object.fromEntries(Object.entries(st.cost).map(([k, v]) => [k, r(v)])) }); last = at;
        }
        // the floor: the same figure drawn again with nothing changed (the stage's render alone, the GPU synced)
        for (const row of out) { await new Promise(ok => requestAnimationFrame(ok)); const t0 = performance.now(); st.stage.render({ grade: { exp: 1, lift: 0, sat: 1, haze: 0, sky: false, air: false } }); st.sync(); row.stillMs = r(performance.now() - t0); }
        shown = Math.floor(P.f); P.playing = true; draw(); return out;
      },
    },
  };
  return api;
}
