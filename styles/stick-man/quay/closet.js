// The Tủ (the Quầy's wardrobe): every shelf is read from the catalog, a tile click is one fig.apply on the live figure. Its
// Thiết kế button opens the design pane (quay/design.js) on the same figure.
//   shelves(CATALOG)        the shelves the Tủ shows: [{ id, label, groups: [{ id, label, dot, tiles }] }]; a tile is
//                           { id, kind, value, label, sub?, view, slot?, badge? } and tilePatch(tile, look) the patch it applies
//   mountCloset(root, query)    the page (quay/index.html): the live figure, the body switcher, the shelves, the design pane,
//                               every state; its ◎ Puppet button opens the Puppet pane (quay/puppet.js) on the same figure
// The kinds of tile: body (a body type), style (a toon hair style), draft (a draft hair style: the catalog refuses it, so a
// click shows the refused state), part (a hair or head part), outfit (a look of the costume sheet)
import { HAIR_DRAFTS } from '#kit/cast/hair.js';
import { LOOKS } from '#kit/cast/sheetcells.js';
import { BODIES, bodySpec } from '#motion-lib/bodies.js';
import { clampTyped, controls, designHtml, patchOf, presets, replacePatch } from './design.js';

// Kai 28/11: the five bodies the Tủ switches between (the golden body cases, test/golden/looks.json)
export const CLOSET_BODIES = ['adult', 'heavy', 'thin', 'child', 'elder'];
// the hair styles Kai ticked in the v5 Quầy
export const APPROVED = ['side', 'crop', 'curly', 'elder', 'woman', 'girl'];
// a body type's own fields: switching body sets these and clears the ones the new body does not name
const BODY_OF = Object.fromEntries(Object.keys(BODIES).map(b => [b, bodySpec({}, b)]));
const outfitSlots = cat => [...new Set(Object.values(cat.parts).filter(P => P.wear).map(P => P.slot))];
// the outfit a Look wears, as the layers it names in order: two Looks wear the same outfit when these are equal
export const outfitKey = L => JSON.stringify((L.layers ?? []).map(s => [s, L.parts[s]]));

export function shelves(cat) {
  const looks = LOOKS.map(([name, list]) => ({ name, look: cat.lookOf({ costume: list }) }));
  const parts = slot => Object.values(cat.parts).filter(P => P.slot === slot && !P.wear && P.name !== 'toonHair');
  const tile = (kind, value, label, more = {}) => ({ id: `${kind}:${value}`, kind, value, label, view: 'head', ...more });
  const body = { id: 'body', label: 'Dáng', groups: [{ id: 'bodies', label: 'Dáng người', dot: 'g', tiles: CLOSET_BODIES.map(b => tile('body', b, b, { view: 'body' })) }] };
  const hair = { id: 'hair', label: 'Tóc', groups: [
    { id: 'open', label: 'Đang mở bán', dot: 'g', tiles: cat.parts.toonHair.params.style.values.map(v => tile('style', v, v, APPROVED.includes(v) ? { badge: 'anh ✓' } : {})) },
    { id: 'built', label: 'Tóc dựng sẵn', dot: 'g', tiles: parts('hair').map(P => tile('part', P.name, P.name, { slot: 'hair', sub: P.label })) },
    ...cat.slots.filter(s => s !== 'hair' && parts(s).length).map(s => ({ id: s, label: { head: 'Mũ', eyes: 'Kính' }[s] ?? s, dot: 'n', tiles: parts(s).map(P => tile('part', P.name, P.name, { slot: s, sub: P.label })) })),
    { id: 'drafts', label: 'Nháp, chưa mở bán', dot: 'r', tiles: HAIR_DRAFTS.map(v => tile('draft', v, v, { badge: 'nháp' })) },
  ] };
  const draped = L => Object.values(L.parts).some(r => cat.parts[r.part].hangs);
  const outfit = { id: 'outfit', label: 'Quần áo', groups: [{ id: 'looks', label: 'Đồng phục & áo', dot: 'g',
    tiles: looks.map(({ name, look }) => tile('outfit', name, name, { view: 'body', key: outfitKey(look), draped: draped(look), patch: { parts: { ...Object.fromEntries(outfitSlots(cat).map(s => [s, null])), ...look.parts }, layers: look.layers ?? [] } })) }] };
  return [body, hair, outfit];
}
export const count = shelf => shelf.groups.reduce((n, g) => n + g.tiles.length, 0);

const bodyKeys = [...new Set(Object.values(BODY_OF).flatMap(s => Object.keys(s)))];
// the patch a tile applies to a Look: a worn head part is taken off again
export function tilePatch(t, look) {
  if (t.kind === 'body') { const s = BODY_OF[t.value]; return { body: Object.fromEntries(bodyKeys.map(k => [k, s[k] ?? null])) }; }
  if (t.kind === 'style' || t.kind === 'draft') return { parts: { hair: { part: 'toonHair', params: { style: t.value } } } };
  if (t.kind === 'part') return { parts: { [t.slot]: worn(t, look) && t.slot !== 'hair' ? null : { part: t.value } } };
  return t.patch;
}
// the first figure on a body (the empty Tủ's first click), as patches on the start tried in turn: the start's outfit on that
// body, then, where the fits table refuses the pair (thin in the doctor's coat), the start in its shirt
export const firstPatches = (t, cat) => [tilePatch(t, null), { ...tilePatch(t, null), parts: Object.fromEntries(outfitSlots(cat).map(s => [s, null])), layers: [] }];
export function worn(t, L) {
  if (!L) return false;
  if (t.kind === 'body') return (L.body.motionBody ?? 'adult') === t.value;
  if (t.kind === 'style') return L.parts.hair?.part === 'toonHair' && L.parts.hair.params?.style === t.value;
  if (t.kind === 'part') return L.parts[t.slot]?.part === t.value;
  if (t.kind === 'outfit') return outfitKey(L) === t.key;
  return false;
}

// ---------------------------------------------------------------- the page
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const frame2 = () => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
const SRC = { style: 'kit/cast/hair.js', draft: 'kit/cast/hair.js', outfit: 'kit/cast/sheetcells.js', body: 'motion-lib/bodies.js' };
// the shelf tabs in the v5 order: a string is a shelf not wired yet (no count: nothing in the catalog says it)
const TABS = [['Nhân vật', ['body', 'Mặt', 'hair', 'outfit', 'Chuyển động']], ['Thế giới', ['Đồ vật', 'Bối cảnh', 'Tiếng']]];
const TITLE = { body: 'Không đổi được dáng', style: 'Không đổi được tóc', draft: 'Không đổi được tóc', part: 'Không đội được', outfit: 'Không mặc được đồ này' };

export async function mountCloset(root, Q) {
  const THREE = await import('three'), { createFigure } = await import('#engine/figure.js'), { PartCache } = await import('#engine/figure/cache.js');
  const { mergeLook, LookError } = await import('#engine/figure/look.js'), { CATALOG, measureFigure } = await import('#kit/cast/catalog.js');
  const { lookOf } = await import('#kit/cast/legacy.js'), { SETTLES } = await import('#kit/cast/drape.js'), { openStage, headBall } = await import('./stage.js');
  const { toonHair } = await import('#kit/cast/hair.js'), { disposeTree } = await import('#engine/cast.js'), { inspect } = await import('#engine/figure/inspect.js'), { mountPuppet } = await import('./puppet.js');
  const { parseLook } = await import('#engine/figure/look.js');
  const SH = shelves(CATALOG), tiles = SH.flatMap(s => s.groups.flatMap(g => g.tiles)), byId = Object.fromEntries(tiles.map(t => [t.id, t]));
  const START = mergeLook({ name: 'Spoony', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, byId['outfit:doctor'].patch);
  const $ = s => root.querySelector(s);
  const PRESETS = presets(CATALOG, parseLook(START, CATALOG));
  const M = { look: null, tab: ['design', 'puppet'].includes(Q.get('tab')) ? Q.get('tab') : 'closet', drag: null, done: null, note: null, shelf: 'hair', focus: null, busy: { text: 'Đang dựng nhân vật', long: true }, err: null, ms: null, opaque: null, empty: Q.get('empty') === '1', ov: false, ready: false };
  const thumbs = new Map(), clicks = [], sewn = new Set();
  let fig = null, S0 = null, st = null, pup = null;
  const look = () => M.look, liveRoot = () => fig?.root ?? S0?.root.parent ?? null;

  // ---- the live figure
  const retiring = [], retire = d => retiring.push(d), flush = () => { while (retiring.length) retiring.shift()(); };
  const drawLive = () => (pup?.on ? pup.draw() : st.show(fig ? fig.S : S0));
  const show = () => { if (fig || S0) { drawLive(); flush(); } };
  const build = L => { fig = createFigure(L, CATALOG, { retire }); st.add(fig.root); M.look = fig.look; show(); };
  // a draped outfit is cut and settled once per body and girth (kit/cast/drape.js SETTLES): the first time this session
  // it is slow, so the click shows the long state first
  const drapeKey = L => (Object.values(L.parts).some(r => CATALOG.parts[r.part]?.hangs) ? `${outfitKey(L)}|${JSON.stringify(L.body)}` : null);
  const slowFor = L2 => { const k = drapeKey(L2); return !!k && !sewn.has(k); };

  // ---- thumbnails: one tile's figure built off the live one, drawn between frames, its key the Look it shows
  const bare = L => mergeLook(L, { parts: { ...Object.fromEntries(outfitSlots(CATALOG).map(s => [s, null])), head: null, eyes: null }, layers: [] });
  const thumbLook = t => {
    const L = (M.opaque ? null : look()) ?? START;
    if (t.kind === 'style' || t.kind === 'draft') return mergeLook(bare(L), tilePatch(t, null));
    if (t.kind === 'part') return mergeLook(bare(L), { parts: { [t.slot]: { part: t.value } } });
    if (t.kind === 'body') return mergeLook(bare(START), tilePatch(t, null));
    return mergeLook({ ...L, parts: { hair: START.parts.hair }, layers: [] }, t.patch);   // (an outfit on the start's hair: a hair click redraws no outfit)
  };
  const thumbKey = t => `${t.id}|${JSON.stringify(thumbLook(t))}`;
  // (a draft style no part describes: its figure is built bare headed and the draft hair baked on, as the sheets draw it)
  const drawThumb = t => {
    const L = thumbLook(t);
    let S, drop;
    try {
      if (t.kind === 'draft') { S = measureFigure({ ...CATALOG.specOf(mergeLook(L, { parts: { hair: null } })), hair: [toonHair(t.value, undefined, { draft: true })] }); drop = () => disposeTree(S.root); }
      else { const f = createFigure(L, CATALOG); S = f.S; drop = () => f.dispose(); st.add(f.root); }
    } catch (e) { if (!(e instanceof LookError)) console.error(`thumbnail ${t.id}`, e); return 'refused'; }
    if (!S.root.parent) st.add(S.root);
    try { return st.thumb(S, t.view, liveRoot()); }
    finally { S.root.removeFromParent(); drop(); const k = drapeKey(L); if (k) sewn.add(k); show(); }
  };
  let pumping = false, quiet = 0, idle = [];
  // (while a clip plays only the body switcher's five: a thumbnail drawn between its frames stalls one)
  const pending = () => { const first = SH.find(s => s.id === (M.tab === 'puppet' ? 'body' : M.shelf)), order = M.tab === 'puppet' ? [first] : [...(first ? [first] : []), ...SH.filter(s => s !== first)];
    return order.flatMap(s => s.groups.flatMap(g => g.tiles)).filter(t => !thumbs.has(thumbKey(t))); };
  const pump = () => {
    if (pumping || !M.ready) return; pumping = true;
    const step = () => {
      if (M.busy || M.tab === 'design' || performance.now() < quiet) { setTimeout(step, 120); return; }   // (a thumbnail drawn mid-drag would stall its frame)
      const t = pending()[0];
      if (!t) { pumping = false; const w = idle; idle = []; w.forEach(f => f()); return; }
      let url; try { url = drawThumb(t); } catch (e) { console.error(`thumbnail ${t.id}`, e); url = 'refused'; }   // (one bad tile never stops the pump)
      thumbs.set(thumbKey(t), url); paintThumb(t, url);
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
  };
  const thumbHtml = (t, u) => (u && u !== 'refused' ? `<img alt="" src="${u}" data-thumb="${esc(t.id)}">` : `<span class="ph${u ? ' no' : ''}" data-thumb="${esc(t.id)}">${u ? 'không mặc được' : ''}</span>`);
  const imgOf = t => thumbHtml(t, thumbs.get(thumbKey(t)));
  const paintThumb = (t, url) => { for (const el of root.querySelectorAll(`[data-thumb="${CSS.escape(t.id)}"]`)) el.outerHTML = thumbHtml(t, url); };

  // ---- the parts of the page, each drawn from M
  const locked = () => !!M.opaque || M.empty || !M.ready;
  const side = () => `<div class="brand">Tủ của Spoony</div><div class="grp first">Quán</div>${['Tổng quan quán', 'Thực đơn', 'Công thức'].map(n => `<button class="nav" disabled title="chưa nối">${n}</button>`).join('')}<button class="nav on" aria-current="page">Tủ nguyên liệu<span class="c">${tiles.length} món</span></button>`;
  const switcher = () => byShelf('body').groups[0].tiles.map(t => { const on = !M.empty && worn(t, look()); return `<button class="swc ${on ? 'on' : ''}" data-pick="${esc(t.id)}" ${on ? 'aria-pressed="true"' : ''} ${M.opaque || !M.ready || M.busy ? 'disabled' : ''}>${imgOf(t)}<span>${esc(t.label)}</span></button>`; }).join('');
  const byShelf = id => SH.find(s => s.id === id);
  const bub = () => M.busy ? `${esc(M.busy.text)}…` : M.err ? 'bị từ chối · nhân vật giữ nguyên' : pup?.on ? pup.bubble() : M.opaque ? 'chỉ xem'
    : M.drag ? (M.drag.live ? `đang kéo ${esc(M.drag.label)} · đổi từng khung` : `đang kéo ${esc(M.drag.label)} · áp khi thả chuột`) : M.done ? `✓ ${esc(M.done)}` : M.ms != null ? `✓ đổi trong ${M.ms} ms` : '';
  const tools = () => `<button class="btn ${M.tab === 'design' ? 'on' : ''}" data-design aria-pressed="${M.tab === 'design'}" ${M.ready && !M.busy ? '' : 'disabled'}>✎ Thiết kế</button><button class="btn ${M.tab === 'puppet' ? 'on' : ''}" data-puppet aria-pressed="${M.tab === 'puppet'}" ${M.ready && !M.empty && !M.busy ? '' : 'disabled'}>◎ Puppet</button><button class="btn" data-sheet ${M.ready ? '' : 'disabled'}>Xem cả kệ</button><button class="btn" disabled title="chưa nối">Cỡ &amp; khung</button>`;
  const row = (k, v) => `<div><span class="k">${k}</span><span>${v}</span></div>`;
  const detail = () => {
    if (M.err) { const e = M.err; return `<div class="detail err"><h4>${esc(e.title)} <span class="st miss">bị từ chối</span></h4>${row('Trường', `<code>${esc(e.field)}</code>`)}${row('Cho phép', esc(e.allowed))}${row('Vì sao', esc(e.why))}${row('Nhân vật', 'giữ như cũ, chưa đổi gì')}</div>`; }
    if (M.empty) return `<div class="detail"><h4>Chọn một dáng ở trên</h4><div class="mu">Tủ cần một nhân vật để mặc thử. Bấm một dáng (adult, heavy…) là bắt đầu.</div></div>`;
    if (M.opaque) return `<div class="detail"><h4>«${esc(M.opaque)}» <span class="ro">🔒 chỉ xem</span></h4>${row('Mở từ', 'phim cũ, trước khi có danh mục')}${row('Vì sao khoá', 'tóc là một hàm chưa gắn thẻ (<code>legacy:closure</code>), Quầy không biết đổi nó thế nào')}${row('Muốn sửa', 'dựng lại nhân vật từ các món trong tủ')}</div>`;
    if (pup?.on) return pup.detail();
    const t = byId[M.focus];
    if (!t) return `<div class="detail"><h4>Bấm một ô trong kệ</h4><div class="mu">Nhân vật mặc ngay, không cần bấm lưu. Ở đây sẽ hiện trạng thái, file nguồn và món nào đang dùng.</div></div>`;
    const P = t.kind === 'part' ? CATALOG.parts[t.value] : null, ms = M.ms != null ? row('Vừa đổi', `${M.ms} ms, từ bấm tới khung kế`) : '';
    if (P) return `<div class="detail"><h4>${esc(P.label)} <span class="st">chưa duyệt</span></h4>${row('Tên trong kit', `<code>${esc(P.name)}</code>`)}${row('Chỗ đội', `slot ${esc(P.slot)}`)}${row('File nguồn', `<code>kit/cast/parts/${P.slot === 'hair' ? 'hair' : 'head'}.js</code>`)}${ms}</div>`;
    const badge = t.badge === 'anh ✓' ? '<span class="st ok">anh ✓</span>' : t.kind === 'draft' ? '<span class="st draft">nháp</span>' : '<span class="st">chưa duyệt</span>';
    const what = { style: 'Đang mở bán', draft: 'Nháp, chưa mở bán', outfit: 'Đồng phục & áo', body: 'Dáng người' }[t.kind];
    return `<div class="detail"><h4>${esc(t.label)} ${badge}</h4>${row('Trạng thái', what)}${row('File nguồn', `<code>${SRC[t.kind]}</code>`)}${t.draped ? row('Vải rủ', 'có · lần đầu mặc cho một dáng phải may, lần sau lấy từ kho') : ''}${ms}</div>`;
  };
  const layers = () => {
    const L = M.empty ? null : look(), mu = '<span class="mu">chưa chọn</span>', o = L && byShelf('outfit').groups[0].tiles.find(t => worn(t, L));
    const head = L && ['head', 'eyes'].map(s => L.parts[s] && CATALOG.parts[L.parts[s].part]?.label).filter(Boolean).join(', ');
    const hair = L?.parts.hair ? (L.parts.hair.part === 'toonHair' ? L.parts.hair.params.style : CATALOG.parts[L.parts.hair.part]?.label ?? L.parts.hair.part) : null;
    const rows = [['Dáng', L && (L.body.motionBody ?? 'adult'), 'motion-lib/bodies.js'], ['Tuổi mặt', L && (L.body.faceAge ?? 'adult'), ''], ['Tóc', M.opaque ? '<code>legacy:closure</code>' : hair && esc(hair), 'kit/cast/parts/hair.js'],
      ['Mũ', head && esc(head), 'kit/cast/parts/head.js'], ['Quần áo', L && (o ? esc(o.label) : (L.layers ?? []).length ? esc(L.layers.join(', ')) : null), 'kit/cast/catalog.js'], ['Chuyển động', L && pup?.clipName() && esc(pup.clipName()), 'motion-lib/']];
    const n = rows.filter(r => r[1]).length;
    return `<div class="lh">Đang mặc gì · ${n}/${rows.length + 3} lớp</div><div class="gh2">Nhân vật</div><div class="lays">${rows.map(([k, v, src]) => `<div class="lay"><span class="k">${k}</span><span class="v">${v || mu}</span>${v && src ? `<code>${src}</code>` : ''}</div>`).join('')}</div>
      <div class="gh2">Thế giới</div><div class="lays">${['Đồ vật', 'Bối cảnh', 'Tiếng'].map(k => `<div class="lay"><span class="k">${k}</span><span class="v">${mu}</span></div>`).join('')}</div>`;
  };
  const tab = id => { const s = byShelf(id); return s ? `<button class="tb ${s.id === M.shelf ? 'on' : ''}" data-shelf="${s.id}" role="tab" aria-selected="${s.id === M.shelf}">${esc(s.label)}<small data-count="${s.id}">${count(s)}</small></button>` : `<button class="tb" disabled title="chưa nối">${id}<small>·</small></button>`; };
  const tabs = () => TABS.map(([gn, ids]) => `<div class="tg"><div class="tgl">${gn}</div><div class="tabs" role="tablist">${ids.map(tab).join('')}</div></div>`).join('');
  const LEG = '<div class="legend"><span><span class="dot g"></span>gọn</span><span><span class="dot o"></span>hơi rối</span><span><span class="dot r"></span>rối</span><span><span class="dot n"></span>chưa đo</span></div>';
  const tl = t => {
    const on = !M.empty && worn(t, look()), busy = M.busy?.tile === t.id, refused = M.err?.tile === t.id;
    const badge = busy ? '<span class="bd ok">đang đổi</span>' : t.badge === 'anh ✓' ? '<span class="bd ok">anh ✓</span>' : t.badge ? `<span class="bd">${esc(t.badge)}</span>` : '';
    return `<button class="tl ${on ? 'on' : ''}${busy ? ' busy' : ''}${refused ? ' refused' : ''}" data-pick="${esc(t.id)}" ${on ? 'aria-pressed="true"' : ''} ${locked() || M.busy ? 'disabled' : ''}>${badge}<span class="md dot ${t.kind === 'draft' ? 'r' : 'g'}"></span>${imgOf(t)}<span class="cap">${esc(t.label)}</span>${t.sub ? `<span class="fn">${esc(t.sub)}</span>` : ''}</button>`;
  };
  const shelfBody = () => {
    const s = byShelf(M.shelf), all = count(s), messy = s.groups.filter(g => g.dot === 'r').reduce((n, g) => n + g.tiles.length, 0), tidy = Math.round((all - messy) / all * 100);
    const lock = M.opaque ? `<div class="why"><b>Chỉ xem.</b> «${esc(M.opaque)}» mở từ phim cũ, tóc là hàm chưa gắn thẻ. Các ô bị khoá để không làm hỏng nhân vật.</div>` : M.empty ? '<div class="why">Chọn một dáng ở bên trái trước, rồi bấm ô để mặc thử.</div>' : '';
    const draped = s.id === 'outfit' ? s.groups[0].tiles.filter(t => t.draped).map(t => t.label) : [];
    const note = s.id === 'hair' ? '<div class="pnote"><b>Rối là gì?</b> Rối = kiểu tóc nháp, chưa mở bán (bấm vào sẽ bị từ chối).</div>'
      : s.id === 'outfit' ? `<div class="pnote"><b>Vải rủ ở ${draped.length} món:</b> ${esc(draped.join(', '))}. Lần đầu mặc cho một dáng phải may (chờ lâu), lần sau lấy từ kho.</div>` : '';
    return `<div class="pmeta"><b>${all} món</b><span class="bar sm"><i style="width:${tidy}%;background:var(--${tidy === 100 ? 'ok' : 'warn'})"></i></span>gọn ${tidy}%</div>${note}${LEG}${lock}`
      + s.groups.map(g => `<div class="gh2"><span class="dot ${g.dot}"></span>${esc(g.label)} · ${g.tiles.length}</div><div class="tgrid">${g.tiles.map(tl).join('')}</div>`).join('');
  };
  const sheet = () => { const s = byShelf(M.shelf); return `<div class="box"><div class="hd"><h3>Kệ ${esc(s.label)} · ${count(s)} món</h3><button class="btn" data-close>✕ Đóng</button></div><div class="sheet">${s.groups.flatMap(g => g.tiles).map(t => `<button data-pick="${esc(t.id)}" ${locked() || M.busy ? 'disabled' : ''}>${imgOf(t)}<span>${esc(t.label)}</span></button>`).join('')}</div></div>`; };
  const paint = () => {
    $('#side').innerHTML = side(); $('#sw').innerHTML = switcher(); $('#tools').innerHTML = tools(); $('#det').innerHTML = detail(); $('#lay').innerHTML = layers();
    $('#ph').innerHTML = M.tab === 'design' ? designHead() : pup?.on ? pup.head() : tabs(); const pb = $('#pb'), sc = pb.scrollTop; pb.innerHTML = M.tab === 'design' ? designBody() : pup?.on ? pup.body() : shelfBody(); pb.scrollTop = sc;
    $('#tport').innerHTML = pup?.on ? pup.transport() : '';
    const b = $('#bub'); b.innerHTML = bub(); b.className = `bub${M.err ? ' err' : ''}`;
    $('#busybar').hidden = !M.busy?.long; $('#empty').hidden = !M.empty; $('#gl')?.toggleAttribute('hidden', M.empty);
    const ov = $('#ov'); ov.classList.toggle('open', M.ov); ov.innerHTML = M.ov ? sheet() : '';
  };

  // what a click changes without drawing the tiles again (their thumbnails stay put): which are worn, busy or refused, the
  // stage line, the detail and the layers
  const mark = () => {
    for (const el of root.querySelectorAll('[data-pick]')) {
      const t = byId[el.dataset.pick], on = !M.empty && worn(t, look()); el.classList.toggle('on', on); if (on) el.setAttribute('aria-pressed', 'true'); else el.removeAttribute('aria-pressed');
      el.classList.toggle('refused', M.err?.tile === t.id); el.classList.toggle('busy', M.busy?.tile === t.id);
    }
    const b = $('#bub'); b.innerHTML = bub(); b.className = `bub${M.err ? ' err' : ''}`; $('#busybar').hidden = !M.busy?.long; $('#det').innerHTML = detail(); $('#lay').innerHTML = layers();
    $('#tools').innerHTML = tools(); paintDesign();
  };
  // ---- a tile click: one apply, the next frame drawn, then the page
  const errOf = (r, t) => ({ tile: t.id, title: TITLE[t.kind], field: `${r.field ?? 'look'} = ${JSON.stringify(t.value)}`,
    allowed: Array.isArray(r.allowed) ? `${r.allowed.length} giá trị: ${r.allowed.join(', ')}` : r.field === 'body' ? 'các cặp bảng phối giữ dùng được: mặc đồ khác rồi đổi dáng, hoặc chọn dáng khác' : r.allowed ?? r.error,
    why: t.kind === 'draft' ? `${t.value} còn là nháp, chưa mở bán (kit/cast/hair.js HAIR_DRAFTS)` : r.field === 'body' ? `bảng phối chặn cặp này (kit/compat.json): ${r.error}` : r.error });
  async function pick(id, t0 = performance.now()) {
    const t = byId[id]; if (!t || M.busy || M.opaque || !M.ready) return null;
    if (M.empty) { if (t.kind !== 'body') return null; M.empty = false; M.focus = id; M.busy = { text: 'Đang dựng nhân vật', long: true, tile: id }; paint(); await frame2();
      const [dressed, shirt] = firstPatches(t, CATALOG);
      try { try { build(mergeLook(START, dressed)); } catch (e) { if (!(e instanceof LookError)) throw e; build(mergeLook(START, shirt)); } }
      finally { M.busy = null; if (!fig) M.empty = true; paint(); pump(); }
      return { ok: true, built: true }; }
    const patch = tilePatch(t, look()), L2 = mergeLook(look(), patch), slow = slowFor(L2);
    M.focus = id; M.err = null; M.ms = null;
    if (slow) { M.busy = { text: t.kind === 'body' ? `Đang may lại đồ cho dáng ${t.value}` : `Đang may ${t.label} lần đầu`, tile: id, long: true }; paint(); await frame2(); }
    const s0 = performance.now(), r = fig.apply(patch), s1 = performance.now(); if (fig) { drawLive(); st.sync(); }
    const s2 = performance.now();
    M.busy = null; quiet = performance.now() + 400;
    if (r.ok) { M.look = fig.look; const k = drapeKey(fig.look); if (k) sewn.add(k); } else M.err = errOf(r, t);
    if (slow) paint(); else mark();
    const s3 = performance.now(), s4 = await new Promise(ok => requestAnimationFrame(() => ok(performance.now()))), ms = x => Math.round(x * 10) / 10, frameMs = ms(s4 - t0);
    // (the figure an outfit replaced is disposed after the frame that drew its successor: createFigure retire)
    flush();
    if (r.ok) { M.ms = frameMs; $('#bub').innerHTML = bub(); $('#det').innerHTML = detail(); }
    pump();
    return { id, ok: r.ok, error: r.error, field: r.field, plan: r.plan && { cost: r.plan.cost, steps: r.plan.steps.length }, slow, frameMs, parts: { wait: ms(s0 - t0), apply: ms(s1 - s0), draw: ms(s2 - s1), page: ms(s3 - s2), toFrame: ms(s4 - s3) } };
  }

  // ---- the Thiết kế pane: its controls read from the Look the figure wears (the start's, locked, while the Tủ is empty)
  // (read once a Look: a drag's inputs outnumber its frames, and inspect runs the catalog's check)
  let read = { L: null, C: [] };
  const ctrls = () => { const L = M.empty || !look() ? PRESETS[0].look : look(); if (read.L !== L) read = { L, C: controls(inspect(L, CATALOG)) }; return read.C; }, ctrl = id => ctrls().find(c => c.id === id);
  const designHead = () => `<div class="dsg"><b>Thiết kế nhân vật</b>${M.opaque ? '<span class="ro">🔒 chỉ xem</span>' : ''}<button class="btn" data-design>✕ Đóng, về kệ ${esc(byShelf(M.shelf).label)}</button></div>`;
  const designBody = () => designHtml(ctrls(), { off: !M.ready || M.empty || !!M.opaque, readOnly: !!M.opaque, empty: M.empty, busy: M.busy, note: M.note }, PRESETS);
  const paintDesign = () => { if (M.tab !== 'design') return; const pb = $('#pb'), sc = pb.scrollTop; pb.innerHTML = designBody(); pb.scrollTop = sc; };
  // a live control moves the figure once a frame, on the last value its drag sent (a drag sends more inputs than frames)
  const live = new Map(), frames = []; let raf = 0;
  const liveFrame = () => {
    raf = 0; if (!live.size || !fig) return;
    const t0 = performance.now();
    for (const [id, { c, ui }] of live) { const r = fig.apply(patchOf(c, ui)); if (r.ok) M.look = fig.look; else M.err = { title: 'Không đổi được', field: `${id} = ${ui}`, allowed: Array.isArray(r.allowed) ? r.allowed.join(', ') : r.allowed ?? '', why: r.error }; }
    const t1 = performance.now(); live.clear(); st.show(fig.S); flush(); frames.push({ apply: t1 - t0, draw: performance.now() - t1 });
  };
  const flushLive = () => { if (raf) cancelAnimationFrame(raf); liveFrame(); };
  // a change that is not live (a size on a dressed figure, a preset, an opened Look, a typed value): one apply, the long
  // state first when it sews a draped outfit for the first time on this body
  async function commit(patch, what) {
    flushLive(); if (!fig || M.busy) return null;
    const L2 = mergeLook(look(), patch), slow = slowFor(L2), worn = !!look().layers?.length;
    M.err = null; M.ms = null; M.done = null; M.drag = null;
    if (slow) { M.busy = { text: `Đang may lại đồ cho ${what}`, long: true }; paint(); await frame2(); }
    const t0 = performance.now(), r = fig.apply(patch); st.show(fig.S); st.sync();
    const ms = Math.round((performance.now() - t0) * 10) / 10;
    M.busy = null;
    if (r.ok) { M.look = fig.look; const k = drapeKey(fig.look); if (k) sewn.add(k); M.done = r.plan.cost === 'figure' && worn ? `Đã mặc lại đồ cho thân mới (${ms} ms)` : `đổi trong ${ms} ms`; }
    else M.err = { title: 'Không đổi được', field: r.field ?? 'look', allowed: Array.isArray(r.allowed) ? r.allowed.join(', ') : r.allowed ?? '', why: r.error };
    paint(); flush();
    return { ok: r.ok, error: r.error, cost: r.plan?.cost, ms, slow };
  }
  // the control a drag holds, read once at its first input (each later input would read the Look the last frame changed);
  // after a hidden tab the inputs are let go until the next press on the page
  let held = null, letGo = false;
  for (const ev of ['pointerdown', 'keydown']) root.addEventListener(ev, () => { letGo = false; held = null; });
  const slide = (id, ui) => { if (letGo) return; const c = held?.id === id ? held.c : (held = { id, c: ctrl(id) }).c; if (!c || c.readOnly || M.empty || M.busy) return; if (c.live) { live.set(id, { c, ui }); if (!raf) raf = requestAnimationFrame(liveFrame); }
    M.drag = { label: c.label, live: c.live }; M.done = null; M.note = null; quiet = performance.now() + 400; if (M.err) { M.err = null; $('#det').innerHTML = detail(); }
    const n = root.querySelector(`[data-num="${CSS.escape(id)}"]`); if (n) n.value = ui; const b = $('#bub'); b.innerHTML = bub(); b.className = 'bub'; };
  const release = (id, ui) => { if (letGo) return null; held = null; const c = ctrl(id); if (!c || c.readOnly || M.empty) return null; M.drag = null;
    if (c.live) { M.err = null; live.set(id, { c, ui }); flushLive(); if (!M.err) M.done = `${c.label}: ${ui}`; paint(); return Promise.resolve({ ok: !M.err, cost: 'live' }); }
    return commit(patchOf(c, ui), 'thân mới'); };
  const typed = (id, raw) => { const c = ctrl(id); if (!c || (!c.live && M.busy)) return null; const { ui, note } = clampTyped(c, raw); M.note = note && { id, text: note };
    return c.live ? release(id, ui) : commit(patchOf(c, ui), 'thân mới'); };
  // (a preset or an opened Look sets every control: a clamp line left from a typed value would describe a value no longer shown)
  const preset = id => { const p = PRESETS.find(q => q.id === id); if (!p || !fig || M.empty) return null; M.note = null; return commit(replacePatch(look(), p.look), `mẫu ${p.label}`); };
  const openLook = text => { if (!fig || M.empty) return null; let L; try { L = parseLook(JSON.parse(text), CATALOG); } catch (e) { M.err = { title: 'Không mở được Look', field: e.field ?? 'file', allowed: 'một Look JSON lưu từ Quầy', why: e.message }; paint(); return null; } M.note = null; return commit(replacePatch(look(), L), 'Look vừa mở'); };
  const lookJson = () => JSON.stringify(look(), null, 1) + '\n';
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lookJson()], { type: 'application/json' })); a.download = `${look().name || 'look'}.look.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  // a tab hidden mid-drag (no more frames): the figure keeps the last value it took and the pane shows it again (the pane
  // drawn anew lets go of the dragged input: a size not yet released is not applied)
  document.addEventListener('visibilitychange', () => { if (!document.hidden || M.tab !== 'design') return; flushLive(); M.drag = null; held = null; letGo = true; paint(); });

  // ---- the frame of the page, then the stage
  root.innerHTML = `<nav id="side"></nav><main id="main"><h1>Tủ nguyên liệu</h1><p class="sub0">Một nhân vật, mọi món trong tủ.</p>
    <div class="stu"><div class="stu-l"><div class="sw" id="sw" role="group" aria-label="Đổi dáng nhân vật"></div>
      <div id="stgw"><div class="stage" id="stage"><div class="empty" id="empty" hidden><b>Chưa có nhân vật</b><span>Chọn một dáng ở trên</span></div><span class="bub" id="bub"></span><div class="busybar" id="busybar" hidden><i></i></div></div></div>
      <div id="tport"></div><div class="stage-tools" id="tools"></div><div id="det"></div><div class="layers" id="lay"></div></div>
      <div class="pan"><div class="phd" id="ph"></div><div class="pbody" id="pb"></div></div></div></main><div id="ov"></div>`;
  paint();
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-pick],[data-shelf],[data-sheet],[data-close],[data-design],[data-pre],[data-save],[data-puppet]'); if (!b || b.disabled) return;
    if ('design' in b.dataset) { flushLive(); if (pup.on) pup.close(); M.tab = M.tab === 'design' ? 'closet' : 'design'; M.err = null; M.note = null; M.drag = null; paint(); show(); pump(); }
    else if ('puppet' in b.dataset) { flushLive(); M.tab = M.tab === 'puppet' ? 'closet' : 'puppet'; M.err = null; M.note = null; M.drag = null; if (M.tab === 'puppet') pup.open(); else pup.close(); paint(); show(); pump(); }
    else if (b.dataset.pre) preset(b.dataset.pre);
    else if ('save' in b.dataset) save();
    else if (b.dataset.shelf) { M.shelf = b.dataset.shelf; M.err = null; paint(); pump(); }
    else if ('sheet' in b.dataset) { M.ov = true; paint(); }
    else if ('close' in b.dataset) { M.ov = false; paint(); }
    else { if (b.closest('#ov')) { M.ov = false; $('#ov').classList.remove('open'); $('#ov').innerHTML = ''; } pick(b.dataset.pick, e.timeStamp).then(r => { if (r) clicks.push(r); }); }
  });
  root.addEventListener('input', e => { const id = e.target.dataset.sl ?? e.target.dataset.well; if (id && !e.target.disabled) slide(id, e.target.dataset.well ? e.target.value : +e.target.value); });
  root.addEventListener('change', e => {
    const t = e.target; if (t.disabled) return;
    if (t.dataset.sl || t.dataset.well) release(t.dataset.sl ?? t.dataset.well, t.dataset.well ? t.value : +t.value);
    else if (t.dataset.num) typed(t.dataset.num, t.value);
    else if ('open' in t.dataset && t.files?.[0]) t.files[0].text().then(openLook);
  });
  if (Q.get('hold') === '1') await new Promise(ok => { window.__release = ok; });
  st = await openStage($('#stage'));
  if (Q.get('opaque') === '1') {
    const f0 = createFigure(CATALOG.cast.TELLER, CATALOG); S0 = f0.S; S0.bakeHair([...S0.spec.hair, () => new THREE.Group()]); st.add(f0.root);
    M.look = lookOf(S0.spec, CATALOG); M.opaque = 'TELLER';
  } else if (!M.empty) {
    let L0 = START;
    if (Q.get('look')) try { L0 = parseLook(JSON.parse(Q.get('look')), CATALOG); } catch (e) { console.error('look: not a Look', e); M.err = { title: 'Không mở được Look', field: e.field ?? 'look', allowed: 'một Look JSON lưu từ Quầy', why: e.message }; }
    build(L0);
  }
  pup = await mountPuppet({ root, st, THREE, cat: CATALOG, query: Q, S: () => (fig ? fig.S : S0), look, opaque: () => !!M.opaque, locked: () => !M.ready || M.empty || !!M.busy,
    shelfLabel: () => byShelf(M.shelf).label, repaint: () => paint() });
  M.busy = null; M.ready = true;
  if (M.tab === 'puppet') { if (M.empty) M.tab = 'closet'; else pup.open(); }
  show(); paint(); pump();

  // ---- what the lanes read (tools/run/lookbench.mjs quay-lanes, perf-quay-closet)
  const imgData = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = src; });
  const diff = async (a, b) => { const [A, B] = await Promise.all([imgData(a), imgData(b)]), c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const x = c.getContext('2d');
    x.drawImage(A, 0, 0); const pa = x.getImageData(0, 0, A.width, A.height).data; x.drawImage(B, 0, 0); const pb = x.getImageData(0, 0, A.width, A.height).data;
    let n = 0; for (let i = 0; i < pa.length; i += 4) if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2]) n++; return n; };
  Object.assign(window, {
    __pick: id => pick(id), __clicks: clicks, __puppet: pup.lanes, __tab: () => M.tab, __stage: () => ({ st, S: fig ? fig.S : S0 }),
    __design: { controls: () => ctrls(), presets: () => PRESETS.map(p => ({ id: p.id, look: p.look })), slide, release, typed, preset, openLook, json: lookJson, frames,
      // n drag frames on control id, one value a frame from where it stands (a bounce between its ends), as the browser sends a
      // range input's events: each frame's work (the live apply and its draw, GPU synced) and the frame interval
      drag: async (id, n) => { const c = ctrl(id), span = c.max - c.min, out = []; let last = performance.now();
        for (let i = 0; i < n; i++) { const q = ((c.value - c.min + i + 1) % (2 * span) + 2 * span) % (2 * span), ui = c.min + (q <= span ? q : 2 * span - q);
          const el = root.querySelector(`[data-sl="${CSS.escape(id)}"]`); el.value = ui; el.dispatchEvent(new Event('input', { bubbles: true }));
          const f0 = frames.length, [syncMs, at] = await new Promise(ok => requestAnimationFrame(() => { const t0 = performance.now(); st.sync(); ok([performance.now() - t0, t0]); }));
          const applied = frames.length > f0, w = applied ? frames.at(-1) : { apply: 0, draw: 0 }, r2 = x => Math.round(x * 100) / 100;   // (the live frame the input asked for ran first in this frame)
          out.push({ ui, applied, workMs: r2(w.apply + w.draw + syncMs), applyMs: r2(w.apply), drawMs: r2(w.draw), syncMs: r2(syncMs), gapMs: r2(at - last) }); last = at; }
        return out; },
      // n frames with nothing changed: the stage drawn and synced alone (what a drag frame costs before its apply), and the frame interval
      // the head ball's top on the stage canvas, 0 at its top edge (under 0: cut by the frame); the drawn sphere alone, not hair or hats
      headTop: () => { const b = headBall(fig.S);
        const v = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2).project(st.stage.camera); return Math.round((1 - v.y) / 2 * st.canvas.height); },
      idle: async n => { const out = []; let last = performance.now();
        for (let i = 0; i < n; i++) { const at = await new Promise(ok => requestAnimationFrame(ok)), t0 = performance.now(); st.show(fig.S); st.sync(); out.push({ workMs: Math.round((performance.now() - t0) * 100) / 100, gapMs: Math.round((at - last) * 100) / 100 }); last = at; }
        return out; } }, __grab: () => { show(); return st.grab(); }, __diff: diff,
    __state: () => ({ look: look(), shelf: M.shelf, focus: M.focus, busy: M.busy, err: M.err, opaque: M.opaque, empty: M.empty, ms: M.ms,
      counts: Object.fromEntries([...root.querySelectorAll('[data-count]')].map(el => [el.dataset.count, +el.textContent])) }),
    __shelves: () => SH.map(s => ({ id: s.id, count: count(s), tiles: s.groups.flatMap(g => g.tiles.map(t => t.id)) })),
    __thumbsIdle: () => new Promise(ok => { if (!pumping && !pending().length) ok(); else { idle.push(ok); pump(); } }),
    // the live figure beside a fresh build of its Look (in the Puppet's pose while it is open): no part cache shared, no drape
    // settle read (pixels that differ)
    __fresh: async (pics = false) => {
      const a = window.__grab(), cache = new PartCache(); let f;
      const faceOf = S => ({ key: S.faceStats?.key, slide: S.faceSlide, roll: S.faceRoll, head: S.parts.head.matrixWorld.elements.map(x => +x.toFixed(5)).join() });
      const fa = faceOf(fig.S);
      SETTLES.on = false;
      try { f = createFigure(look(), CATALOG, { cache }); st.add(f.root); fig.root.visible = false; if (pup.on) pup.draw(f.S); else st.show(f.S); } finally { SETTLES.on = true; }
      const b = st.grab(), fb = faceOf(f.S); f.root.removeFromParent(); f.dispose(); cache.clear(); fig.root.visible = true; show();
      window.__freshPair = [a, b]; window.__freshFace = [fa, fb];
      return pics ? { n: await diff(a, b), a, b } : diff(a, b);
    },
  });
  window.__ready = true;
}
