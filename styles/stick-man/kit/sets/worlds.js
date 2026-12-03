// Worlds: the place of one story beat in a one-line draft (kit/templates/worlds.js has the names, looks and light spots).
// setOpts: { world: <name>, place?: { id, module, ...PLACE }, blackoutF?, lightF?, win? [x, y, z], props? [[kind, x, y, yaw, opts]], heroes? [[catalog name, x, y, z, yaw, { drop?: f, during?: [a, b] }]] }
//   place: a set made for a script's place (kit/sets/places/<id>.js, stations/places.mjs): its make(c) builds it on this world's grammar.
//   blackoutF: every practical (lamps, signs, windows) goes out at that frame; lightF + win: one warm source comes on there.
// Each world: its own palette, practical lights in frame (glowing shades, neon, chandeliers, fire), textured surfaces and
// props in the mid and far ground from the kit (dress.js pieces) and the CC0 catalog (kit/props/catalog.js). Nothing is
// placed on the camera side (y < -1.2) near the lead's path, so no camera stands in a prop. Props here are dressing:
// COLLIDE stays empty (a draft's figures never touch them: they stand behind the lead's line).
import * as THREE from 'three';
import { createKit, rng, B, tex, SURF, room, windowY } from '/styles/stick-man/kit/sets/kit.js';
import { pieceGroup, signTex } from '/styles/stick-man/kit/sets/dress.js';
import { propKit, resolveProp } from '/styles/stick-man/kit/props/catalog.js';
import { farStage } from '/styles/stick-man/kit/sets/street.js';
import { WORLDS, RIM } from '/styles/stick-man/kit/templates/worlds.js';
import { skins, toonSky } from '/styles/stick-man/kit/sets/surfaces.js';

export const SUN_DIR = [0.3, 0.8, -0.5], SUN_CENTER = [3, 2, 0.5], SUN_HALF = 18, PLACES = {}, MARKS = {}, CAMERA_SIDE = [0, -1], CAMERA_ROOM = [[[-40, -30], [60, 30]]], COLLIDE = [];

// beat layer: each world's dressing by band (catalog names, or piece:<kind> from dress.js); fore: low things (<= 0.65 m) on the
// camera side, mid: behind the lead's line, back: up to backY (in front of the world's back wall or skyline)
const DENSE = {
  home: { backY: 4.0, fore: ['misc/books', 'misc/cardboard-box', 'kitchen-home/wicker-basket-2', 'office/houseplant', 'misc/backpack', 'misc/present'],
    mid: ['care-home/lamp-round-floor', 'kitchen-home/chair', 'care-home/armchair', 'office/houseplant', 'care-home/rockingchair', 'misc/cardboard-boxes', 'kitchen-home/tv', 'care-home/night-stand'],
    back: ['office/bookcase-open', 'kitchen-home/kitchen-fridge', 'care-home/lamp-round-floor', 'office/coat-rack-standing'] },
  office: { backY: 5.4, fore: ['misc/cardboard-box', 'office/houseplant', 'misc/briefcase', 'misc/backpack', 'office/printer', 'misc/books'],
    mid: ['office/office-chair', 'office/coat-rack-standing', 'office/whiteboard', 'hospital/wet-floor-sign', 'office/houseplant', 'misc/hand-truck', 'office/desk-chair'],
    back: ['office/bookcase-open', 'supermarket/steel-frame-shelves', 'office/cubicle', 'lab/bio-cabinet'] },
  nature: { backY: 7.0, fore: ['piece:rock', 'piece:flowerbed', 'piece:bush', 'street/flowers'],
    mid: ['piece:bush', 'piece:rock', 'street/bench-2', 'piece:tree', 'misc/backpack', 'piece:pine'],
    back: ['piece:tree', 'piece:pine', 'piece:bush', 'piece:rock'] },
  city: { backY: 6.6, fore: ['street/traffic-cone', 'piece:cone', 'misc/cardboard-box', 'supermarket/fruit-crate'],
    mid: ['street/trashcan-large', 'street/barrier-single', 'street/fire-hydrant', 'street/ad-board', 'piece:bollard', 'street/construction-barrier'],
    back: ['street/dumpster', 'piece:kiosk', 'street/market-stand', 'street/cart', 'piece:crates'] },
  hall: { backY: 6.2, fore: ['misc/briefcase', 'misc/suit-case', 'misc/present', 'misc/books'],
    mid: ['office/houseplant', 'street/bench', 'supermarket/glass-cabinet', 'misc/safe', 'care-home/lamp-round-floor', 'care-home/lounge-chair'],
    back: ['supermarket/counter-straight', 'office/bookcase-open', 'supermarket/glass-cabinet'] },
  ruins: { backY: 7.5, fore: ['piece:rock', 'piece:tyres', 'street/traffic-cone', 'misc/crate', 'misc/cardboard-box'],
    mid: ['street/barrier-single', 'street/construction-barrier', 'piece:barrel', 'misc/cardboard-boxes', 'street/trashcan-large', 'piece:tyres', 'piece:pallet'],
    back: ['street/dumpster', 'street/scaffolding', 'piece:crates', 'piece:barrel'] },
  rooftop: { backY: 5.5, fore: ['misc/crate', 'piece:pot', 'misc/cardboard-box', 'lab/propane-tank'],
    mid: ['kitchen-home/chair', 'piece:acunit', 'office/houseplant', 'street/trashcan-large', 'care-home/lounge-chair', 'piece:pot'],
    back: ['piece:acunit', 'misc/crate', 'piece:crates', 'office/houseplant'] },
};
const winGrid = (seed, warm = 0.5, base = '#2a2238') => tex(256, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 12; y < h - 20; y += 34) for (let x = 12; x < w - 20; x += 30) { const v = r(); g.fillStyle = v < warm ? (r() < 0.7 ? '#ffc979' : '#ff9d6a') : v < warm + 0.12 ? '#7fe0ff' : '#151020'; g.fillRect(x, y, 18, 22); } });
const cityView = (day, seed = 3) => tex(512, 512, (g, w, h) => { const r = rng(seed), q = g.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, day ? '#9fd0ff' : '#0b1030'); q.addColorStop(1, day ? '#fff1d6' : '#3a2450'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 30 + r() * 30) { const bh = h * (0.3 + 0.5 * r()), bw = 26 + r() * 40; g.fillStyle = day ? `rgba(${120 + 40 * r() | 0},${140 + 30 * r() | 0},${170 + 30 * r() | 0},1)` : '#1a1530'; g.fillRect(x, h - bh, bw, bh);
    for (let y = h - bh + 8; y < h - 8; y += 14) for (let xx = x + 4; xx < x + bw - 6; xx += 10) if (r() < (day ? 0.25 : 0.55)) { g.fillStyle = day ? 'rgba(230,245,255,0.8)' : (r() < 0.8 ? '#ffcf86' : '#8fe8ff'); g.fillRect(xx, y, 5, 7); } } });
const stripes = (a, b, n = 12) => tex(512, 512, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let i = 0; i < n; i++) g.fillRect(i * w / n, 0, w / n / 3, h); const r = rng(5); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(0,0,0,${0.02 + 0.03 * r()})`; g.beginPath(); g.arc(r() * w, r() * h, 10 + 40 * r(), 0, 7); g.fill(); } });
const planks = (c = '#8a5a34') => tex(512, 512, (g, w, h) => { const r = rng(9); for (let i = 0; i < 8; i++) { const k = 0.85 + 0.3 * r(); g.fillStyle = c; g.globalAlpha = 1; g.fillRect(0, i * h / 8, w, h / 8); g.fillStyle = `rgba(${k > 1 ? 255 : 0},${k > 1 ? 230 : 0},${k > 1 ? 200 : 0},${Math.abs(k - 1) * 0.5})`; g.fillRect(0, i * h / 8, w, h / 8); g.fillStyle = 'rgba(30,15,5,0.6)'; g.fillRect(0, i * h / 8, w, 3); for (let j = 0; j < 6; j++) { g.strokeStyle = 'rgba(60,30,10,0.18)'; g.beginPath(); const y = i * h / 8 + r() * h / 8; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 4, 2 * w / 3, y - 4, w, y); g.stroke(); } } });
const cracked = (c, seed = 4) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const v = r(); g.fillStyle = `rgba(${v > 0.5 ? 255 : 0},${v > 0.5 ? 240 : 0},${v > 0.5 ? 220 : 0},0.07)`; g.fillRect(r() * w, r() * h, 3, 3); }
  g.strokeStyle = 'rgba(20,15,10,0.55)'; for (let i = 0; i < 26; i++) { g.lineWidth = 1 + 2 * r(); g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); } });

// unify layer (P1q A/B, B): ONE world per reel, one era, one architecture, one palette across every beat (rick: one castle world
// whose hall, square and gate share stone, banners and a red-gold palette). Every outdoor place is a part of the same city at the
// same hour: the same brick-and-stone towers (ARCH) behind the park, round the street and as the wrecked shells, under one
// golden-hour sky (ONE_SKY); the places differ only in their key light (templates/worlds.js LOOKS_ONE).
export const ARCH = [[0.55, 0.36, 0.3], [0.46, 0.4, 0.42], [0.6, 0.5, 0.42], [0.38, 0.34, 0.4]];
export const ONE_SKY = { zenith: '#41548a', mid: '#b08a90', horizon: '#f3b47a', clouds: 12, rim: '#ffd2a0', seed: 57 };
export async function build(stage, o = {}) {
  const name = o.place ? o.place.id : WORLDS[o.world] ? o.world : 'home', W = o.place || WORLDS[name], day = !!o.unify || W.time === 'day';   // unify: one hour, every place by day
  const K = createKit(stage, { env: day ? { top: [0.6, 0.7, 0.9], mid: [0.85, 0.75, 0.62], bottom: [0.42, 0.34, 0.26] } : { top: [0.1, 0.1, 0.2], mid: [0.3, 0.2, 0.22], bottom: [0.12, 0.08, 0.08] }, envK: day ? 0.9 : 0.6 });
  stage.scene.background = null; farStage(stage);
  const r = rng(o.seed ?? 21), P = propKit(stage, []), lamps = [], glows = [];
  const S = o.surface ? skins(K, name) : {};   // surface layer (round 5): patterned floors, walls, ground and sky (kit/sets/surfaces.js)
  const U = !!o.unify, US = U && o.surface ? skins(K, 'city') : {};   // unify layer: the city's own brick skin on every tower
  const oneSky = () => toonSky(K, ONE_SKY);
  // a row of the reel's towers (unify layer): ARCH brick, lit window grids, a shop band at street level; its own random stream
  const towers = (y, x0, x1, hmin, hmax, seed, lit = 0.45) => { const q = rng(seed);
    for (let x = x0, i = 0; x < x1; i++) { const w = 4.5 + 3 * q(), h = hmin + (hmax - hmin) * q(), c = ARCH[i % 4];
      K.box([x, y, 0], [x + w, y + 6, h], US.facade ? US.facade(c, w, h) : K.mat(c, 0.85, { map: SURF.plaster(c, i + seed) }), { r: 0.02 });
      const win = K.card([x + w / 2, y - 0.02, h / 2 + 1.5], w - 0.6, h - 3.4, winGrid(i + seed, lit, '#3a2c2a'), { emissive: 0.9 }); glows.push({ m: win.material, base: win.material.color.clone() });
      K.box([x + 0.2, y - 0.6, 2.7], [x + w - 0.2, y, 2.85], K.mat(ARCH[(i + 2) % 4].map(v => v * 1.4), 0.5)); x += w + 0.4 + 1.2 * q(); } };
  // tex layer (P1q A/B): a textured CC0 model (kit/props/textured.js) stands in for each flat prop, piece and small thing it names
  const TX = o.tex ? await (await import('/styles/stick-man/kit/props/textured.js')).texKit(stage) : null;
  const flatH = n => { const e = resolveProp(n)?.entry; return e?.hi && e?.lo ? e.hi[2] - e.lo[2] : null; };
  const piece = (kind, at, rot = 0, opts = {}) => { if (U && kind === 'pine') kind = 'tree';   // unify: a city park has no pine forest
    const t = TX?.has('piece:' + kind) ? TX.place('piece:' + kind, at, rot, { s: opts.s ?? 1 }) : null; if (t) return t;
    const g = pieceGroup(kind, opts); g.position.copy(B(...at)); g.rotation.y = rot * Math.PI / 180; K.add(g, K.root); return g; };
  const put = (n, at, deg = 0, opt = {}) => { const t = TX?.has(n) && flatH(n) ? TX.place(n, at, deg, { h: flatH(n) * (opt.scale ?? 1) }) : null; if (t) return t;
    try { return P.place(n, at, deg, { solid: false, ...opt }); } catch (e) { console.warn(`worlds: ${n}: ${e.message}`); return null; } };
  const glowMat = (c, k) => { const m = K.glow(c, k); glows.push({ m, base: m.color.clone() }); return m; };
  const lit = x => { glows.push({ m: x.material, base: x.material.color.clone() }); return x; };   // a lit window card: out on a blackout too (round 2: the signs went out, the windows behind them stayed lit)
  const light = (at, c, power, dist) => { const l = K.point(at, c, power, dist); lamps.push({ l, base: power }); return l; };
  // a practical: a lamp with a glowing shade (lamp), a neon sign (neon), a chandelier (chand), a fire (fire), a bulb (bulb)
  const practical = (kind, [x, y, z], c = [1.0, 0.72, 0.4]) => {
    if (kind === 'lamp') { K.cyl([x, y, z / 2], 0.03, z, K.mat([0.15, 0.12, 0.1], 0.5)); K.cyl([x, y, 0.03], 0.18, 0.06, K.mat([0.15, 0.12, 0.1], 0.5)); K.cyl([x, y, z], 0.2, 0.36, glowMat(c, 1.6), { r2: 0.3 }); light([x, y - 0.4, z - 0.1], c, 7, 7); }
    if (kind === 'neon') { const words = ['NOODLES', 'OPEN 24', 'RAMEN', 'HOTEL', 'BAR', 'ARCADE'], m = new THREE.MeshBasicMaterial({ map: signTex(words[Math.floor(r() * words.length)], { bg: [0.08, 0.02, 0.1], fg: c, border: c, w: 512, h: 200 }) }); m.userData.noToon = true; glows.push({ m, base: m.color.clone() });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.86), m); s.position.copy(B(x, y - 0.05, z)); s.userData.noInk = true; K.root.add(s); light([x, y - 1.2, z - 0.4], c, 10, 9); }
    if (kind === 'chand') { K.torus([x, y, z], 0.55, 0.04, K.mat([1.0, 0.72, 0.25], 0.3, { metal: 0.8 })); K.cyl([x, y, z + 1.6], 0.015, 3.2, K.mat([0.6, 0.45, 0.2], 0.4)); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; K.sphere([x + 0.55 * Math.cos(a), y + 0.55 * Math.sin(a), z + 0.1], 0.07, glowMat([1.0, 0.8, 0.5], 2.2)); } K.sphere([x, y, z - 0.05], 0.22, glowMat(c, 1.5)); light([x, y - 0.3, z - 0.3], c, 14, 9); }
    if (kind === 'fire') { piece('barrel', [x, y, 0], 0, { c: [0.45, 0.22, 0.12] }); for (let k = 0; k < 3; k++) K.sphere([x + (r() - 0.5) * 0.25, y + (r() - 0.5) * 0.2, z - 0.05 + 0.18 * k], 0.24 - 0.06 * k, glowMat([1.0, 0.55 - 0.1 * k, 0.15], 2.2), { sz: 1.4 }); light([x, y - 0.4, z + 0.3], [1.0, 0.55, 0.2], 9, 8); }
    if (kind === 'bulb') { K.sphere([x, y, z], 0.09, glowMat(c, 2.4)); light([x, y - 0.2, z - 0.2], c, 3, 4.5); }
  };
  const loadP = names => P.load(names).catch(e => console.warn(`worlds: load: ${e.message}`));
  const B_ = {
    async home() {
      await loadP(['kitchen-home/sofa', 'care-home/armchair', 'care-home/rug-round', 'office/bookcase-open', 'office/houseplant', 'kitchen-home/table', 'kitchen-home/radio', 'misc/books', 'care-home/night-stand', 'kitchen-home/kettle', 'misc/cardboard-boxes']);
      room(K, { x0: -9, x1: 15, y0: -12, y1: 4.6, h: 3.6, wall: S.wall || K.mat([0.62, 0.74, 0.72], 0.9, { map: stripes('#6f9a96', '#5f8783') }), floor: S.floor || K.mat([0.9, 0.62, 0.4], 0.6, { map: planks(), repeat: [6, 4] }), ceil: K.mat([0.5, 0.36, 0.3], 0.9) });
      K.box([-9, 4.45, 0], [15, 4.6, 0.14], K.mat([0.4, 0.22, 0.14], 0.6));
      windowY(K, { cx: -5.6, y: 4.45, z0: 0.9, w: 2.2, h: 1.9, frame: K.mat([0.95, 0.92, 0.86], 0.6), view: cityView(U), viewK: 1.5 });
      windowY(K, { cx: 11.6, y: 4.45, z0: 0.9, w: 2.2, h: 1.9, frame: K.mat([0.95, 0.92, 0.86], 0.6), view: cityView(U, 7), viewK: 1.5 });
      put('kitchen-home/sofa', [1.0, 3.7, 0], 0); put('care-home/armchair', [6.2, 3.3, 0], 340); put('care-home/rug-round', [1.2, 1.6, 0], 0, { scale: 2.2, shadow: false });
      put('office/bookcase-open', [-7.6, 4.2, 0], 0); put('office/bookcase-open', [13.6, 4.2, 0], 0); put('office/houseplant', [-4.0, 4.0, 0], 0, { scale: 1.6 }); put('office/houseplant', [9.6, 4.0, 0], 0, { scale: 1.6 });
      put('kitchen-home/table', [1.0, 2.0, 0], 0, { scale: 0.55 }); put('kitchen-home/radio', [0.7, 2.0, 0.42], 20); put('misc/books', [1.3, 2.0, 0.42], 0); put('care-home/night-stand', [8.6, 3.9, 0], 0); put('misc/cardboard-boxes', [-6.4, 2.8, 0], 15);
      K.box([7.9, 4.0, 0.42], [9.3, 4.12, 1.25], K.mat([0.08, 0.08, 0.1], 0.4)); lit(K.card([8.6, 3.98, 0.83], 1.3, 0.75, cityView(true, 11), { emissive: 0.9 }));
      for (const [x, z, s] of [[-1.4, 2.0, 1], [3.6, 2.1, 2], [6.8, 1.9, 3], [-3.0, 2.3, 4]]) piece('frame', [x, 4.42, z], 0, { w: 0.7, h: 0.5, seed: s });
      piece('clock', [10.6, 4.42, 2.5], 0);
      W.practicals.forEach(p => practical('lamp', p));
      K.skyDome({ zenith: '#0a0c22', mid: '#1c1838', horizon: '#3a2648', clouds: 0, r: 300 });
    },
    async city() {
      await loadP(['street/taxi', 'street/car-hatchback', 'street/traffic-light', 'street/street-lamp', 'street/dumpster', 'street/trashcan-large', 'street/fire-hydrant', 'street/ad-board', 'street/sushi-truck', 'street/traffic-cone']);
      K.box([-40, -14, -0.05], [60, 5, 0], S.road || K.mat([0.18, 0.16, 0.24], 0.3, { metal: 0.3, map: cracked('#3a3448', 2), repeat: [20, 4] }), { r: 0, cast: false });
      K.box([-40, 5, 0], [60, 7.6, 0.14], S.walk || K.mat([0.42, 0.38, 0.48], 0.7), { r: 0, cast: false });
      for (let x = -40; x < 60; x += 6) K.box([x, -0.06, 0.001], [x + 3, 0.06, 0.004], K.mat([0.95, 0.85, 0.5], 0.6), { r: 0, cast: false });
      const FAC = [[0.32, 0.22, 0.38], [0.24, 0.2, 0.32], [0.38, 0.24, 0.3], [0.2, 0.24, 0.34]];
      for (let x = -26, i = 0; x < 40; i++) { const w = 4.5 + 2.5 * r(), h = 8 + 9 * r(), c = FAC[i % 4];
        const cc = U ? ARCH[i % 4] : c; K.box([x, 7.6, 0], [x + w, 14, h], S.facade ? S.facade(cc, w, h) : K.mat(cc, 0.8), { r: 0.02 }); lit(K.card([x + w / 2, 7.58, h / 2 + 1.5], w - 0.6, h - 3.4, winGrid(i + 3), { emissive: 0.9 }));
        lit(K.card([x + w / 2, 7.56, 1.4], w - 0.8, 2.2, winGrid(i + 40, 0.9, '#3a2a20'), { emissive: 1.1 })); K.box([x + 0.2, 7.0, 2.7], [x + w - 0.2, 7.6, 2.85], K.mat(FAC[(i + 2) % 4].map(v => v * 1.6), 0.5)); x += w + 0.15; }
      const NEON = [[1.0, 0.3, 0.6], [1.0, 0.55, 0.2], [1.0, 0.25, 0.35], [1.0, 0.7, 0.3]];
      W.practicals.forEach((p, i) => practical('neon', p, NEON[i % 4]));
      for (const x of [-6.5, 7.6, 14]) { const m = new THREE.MeshBasicMaterial({ map: signTex(['CAFE', 'METRO', 'KARAOKE'][Math.floor(r() * 3)], { bg: [0.02, 0.05, 0.08], fg: [0.3, 0.95, 1.0], border: [0.3, 0.95, 1.0], w: 512, h: 200 }) }); m.userData.noToon = true; glows.push({ m, base: m.color.clone() }); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.7), m); s.position.copy(B(x, 7.5, 4.2)); K.root.add(s); }
      put('street/taxi', [-5.2, 2.4, 0], 0); put('street/car-hatchback', [11.5, 2.2, 0], 180); put('street/traffic-light', [8.4, 5.4, 0], 0); put('street/street-lamp', [-1.6, 5.3, 0], 0); put('street/street-lamp', [12.8, 5.3, 0], 0);
      put('street/dumpster', [15.5, 6.6, 0], 0); put('street/trashcan-large', [3.4, 5.6, 0], 0); put('street/fire-hydrant', [5.2, 5.2, 0], 0); put('street/ad-board', [0.2, 5.6, 0], 0); put('street/sushi-truck', [-12, 2.8, 0], 0); put('street/traffic-cone', [9.8, 3.6, 0], 0);
      for (const [x, y] of [[-1.6, 5.1], [12.8, 5.1]]) light([x, y, 3.6], [1.0, 0.75, 0.45], 6, 9);
      if (U) oneSky(); else if (S.sky) S.sky(); else K.skyDome({ zenith: '#090722', mid: '#24124a', horizon: '#7a2c6a', clouds: 0, r: 300 });
    },
    async office() {
      await loadP(['office/desk', 'office/office-chair', 'office/houseplant', 'office/bookcase-open', 'office/printer', 'office/coat-rack-standing', 'office/wall-corkboard', 'office/desk-fan', 'office/laptop', 'lab/chemistry-set', 'office/metal-office-desk']);
      room(K, { x0: -9, x1: 15, y0: -12, y1: 6.2, h: 3.6, wall: S.wall || K.mat([0.92, 0.94, 0.95], 0.9, { map: SURF.plaster([0.9, 0.93, 0.95], 3) }), floor: S.floor || K.mat([0.72, 0.74, 0.76], 0.5, { map: SURF.tiles([0.8, 0.82, 0.84], '#9aa0a6', 6, 3), repeat: [8, 6] }), ceil: K.mat([0.9, 0.9, 0.92], 0.9) });
      for (let x = -7; x < 14; x += 4.2) windowY(K, { cx: x, y: 6.05, z0: 0.8, w: 3.4, h: 2.4, frame: K.mat([0.2, 0.24, 0.28], 0.4), view: cityView(true, x | 0), viewK: 1.3, mull: [3, 2] });
      for (let x = -6; x < 14; x += 3.2) piece('ceilinglight', [x, 2.0, 3.55], 0, { w: 1.4 });
      for (const [x, i] of [[-2.2, 0], [1.6, 1], [5.4, 2], [9.0, 3]]) for (const y of [2.6, 4.6]) { put('office/desk', [x, y + 0.35, 0], 0); put('office/office-chair', [x, y - 0.35, 0], 180 + (i * 37 % 40));
        K.box([x + 0.25, y + 0.45, 0.75], [x + 0.85, y + 0.5, 1.12], K.mat([0.1, 0.1, 0.12], 0.4)); lit(K.card([x + 0.55, y + 0.44, 0.94], 0.52, 0.32, cityView(true, i * 7 + 2), { emissive: 1.2 })); if (i % 2) put('office/houseplant', [x - 0.5, y + 0.45, 0.75], 0, { scale: 0.7 }); else put('office/laptop', [x - 0.4, y + 0.3, 0.75], 0); }
      W.practicals.forEach(p => practical('lamp', [p[0] - 0.45, p[1] + 0.25, p[2]], [1.0, 0.78, 0.45]));
      put('office/bookcase-open', [-8.0, 5.8, 0], 0); put('office/bookcase-open', [13.9, 5.8, 0], 0); put('office/printer', [11.6, 5.6, 0], 0, { scale: 1.4 }); put('office/coat-rack-standing', [-5.0, 5.6, 0], 0);
      put('lab/chemistry-set', [5.4, 4.95, 0.75], 0); put('office/desk-fan', [1.2, 4.95, 0.75], 0); put('office/houseplant', [12.4, 3.2, 0], 0, { scale: 2 }); put('office/houseplant', [-6.6, 3.0, 0], 0, { scale: 2 });
      K.skyDome({ zenith: '#5a90d0', mid: '#a8c8ec', horizon: '#f2e2c8', clouds: 0, r: 300 });
    },
    async nature() {
      await loadP(['street/flowers', 'street/bench-2']);
      K.box([-60, -30, -0.05], [80, 120, 0], S.ground || K.mat([0.5, 0.66, 0.3], 1, { map: tex(512, 512, (g, w) => { g.fillStyle = '#7f9e4a'; g.fillRect(0, 0, w, w); const q = rng(8); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${70 + 90 * q() | 0},${110 + 80 * q() | 0},${30 + 40 * q() | 0},0.4)`; g.fillRect(q() * w, q() * w, 2, 6); } }), repeat: [40, 40] }), { r: 0, cast: false });
      K.box([-60, -1.4, 0], [80, 0.2, 0.02], S.path || K.mat([0.8, 0.7, 0.55], 0.95, { map: SURF.plaster([0.78, 0.66, 0.5], 6), repeat: [30, 1] }), { r: 0, cast: false });
      for (let k = 0; k < 70; k++) { const x = -24 + 60 * r(), y = 3 + 30 * r() ** 1.4; if (y < 4 && x > -3 && x < 11) continue; const kind = r() < 0.55 ? 'pine' : 'tree', yaw = r() * 360, sc = 1.4 + 1.4 * r(); if (U && y > 8.4) continue; piece(U ? 'tree' : kind, [x, y, 0], yaw, { s: sc }); }   // unify: a city park (broadleaf trees, the towers and a pavement behind)
      for (let k = 0; k < 18; k++) piece('rock', [-14 + 34 * r(), 1.6 + 8 * r(), 0], r() * 360, { s: 0.5 + r() });
      for (let k = 0; k < 14; k++) piece(r() < 0.5 ? 'bush' : 'flowerbed', [-12 + 30 * r(), 1.8 + 5 * r(), 0], r() * 360, {});
      for (const x of [-4, 2.5, 7.5, 12]) put('street/flowers', [x, 2.2 + r(), 0], r() * 40);
      put('street/bench-2', [4.2, 2.6, 0], 0);
      if (U) { towers(10.5, -46, 60, 10, 26, 301); towers(24, -70, 90, 18, 44, 302, 0.3); K.box([-60, 8.6, 0], [80, 10.4, 0.14], K.mat([0.6, 0.56, 0.52], 0.8, { map: SURF.tiles([0.62, 0.58, 0.54], '#6a625a', 4, 2), repeat: [60, 1] }), { r: 0, cast: false }); await loadP(['street/street-lamp']); for (const x of [-7, 2.6, 12.4]) put('street/street-lamp', [x, 3.4, 0], 0); for (let x = -30; x < 44; x += 2.4) piece('bollard', [x, 8.4, 0], 0, {}); }
      else for (const [x, y, s, c] of [[-30, 90, 40, [0.42, 0.55, 0.62]], [20, 110, 55, [0.48, 0.58, 0.68]], [60, 95, 38, [0.4, 0.52, 0.6]], [0, 70, 26, [0.36, 0.5, 0.4]]]) K.sphere([x, y, -s * 0.35], s, K.mat(c, 1), { sz: 0.55, seg: 24 });
      piece('birds', [3, 14, 7], 0);
      K.sphere([28, 140, 22], 7, glowMat([1.0, 0.85, 0.55], 1.6));
      if (U) oneSky(); else if (S.sky) S.sky(); else K.skyDome({ zenith: '#5a86c8', mid: '#a8b8d0', horizon: '#ffcf8a', clouds: 10, r: 300 });
    },
    async hall() {
      await loadP(['supermarket/counter-straight', 'misc/safe', 'office/houseplant', 'street/bench']);
      room(K, { x0: -10, x1: 16, y0: -12, y1: 7.0, h: 7.5, wall: S.wall || K.mat([0.62, 0.14, 0.12], 0.8, { map: SURF.plaster([0.66, 0.16, 0.13], 5) }), floor: S.floor || K.mat([0.92, 0.88, 0.8], 0.25, { map: SURF.tiles([0.94, 0.9, 0.82], '#7a6a58', 4, 4), repeat: [12, 10] }), ceil: K.mat([0.4, 0.2, 0.12], 0.8) });
      K.box([-10, -1.6, 0], [16, 0.4, 0.02], K.mat([0.72, 0.08, 0.08], 0.9), { r: 0, cast: false }); for (const y of [-1.6, 0.36]) K.box([-10, y, 0], [16, y + 0.06, 0.025], K.mat([1.0, 0.72, 0.25], 0.3, { metal: 0.7 }), { r: 0, cast: false });
      const gold = K.mat([1.0, 0.74, 0.28], 0.3, { metal: 0.75 }), stone = K.mat([0.95, 0.9, 0.8], 0.5);
      for (let x = -7.6; x < 16; x += 4.5) { K.cyl([x, 4.6, 3.6], 0.42, 7.2, stone); K.cyl([x, 4.6, 0.2], 0.6, 0.4, gold); K.cyl([x, 4.6, 7.1], 0.6, 0.35, gold); }
      for (let x = -5.35; x < 16; x += 4.5) { windowY(K, { cx: x, y: 6.85, z0: 1.4, w: 2.0, h: 4.2, frame: gold, view: cityView(true, x | 0), viewK: 1.7, mull: [2, 3] }); K.card([x, 6.82, 6.3], 1.6, 1.0, signTex('', { bg: [0.85, 0.65, 0.2], border: [0.5, 0.06, 0.05], w: 128, h: 80 })); }
      for (let x = -7.6; x < 16; x += 4.5) { const m = K.mat([0.8, 0.06, 0.08], 0.8); K.box([x - 0.5, 4.1, 3.0], [x + 0.5, 4.14, 5.8], m, { r: 0 }); K.box([x - 0.5, 4.08, 3.0], [x + 0.5, 4.1, 3.12], gold, { r: 0 }); }
      W.practicals.forEach(p => practical('chand', p, [1.0, 0.82, 0.55]));
      put('supermarket/counter-straight', [9.4, 5.6, 0], 0, { scale: 1.4 }); put('misc/safe', [12.2, 6.0, 0], 0, { scale: 1.6 }); put('office/houseplant', [-3.0, 6.0, 0], 0, { scale: 2.2 }); put('office/houseplant', [6.6, 6.0, 0], 0, { scale: 2.2 }); put('street/bench', [1.8, 5.2, 0], 0);
      for (const x of [-1.0, 5.0]) piece('stanchions', [x, 1.4, 0], 0, {});
      K.skyDome({ zenith: '#2a0a0a', mid: '#4a1810', horizon: '#6a3018', clouds: 0, r: 300 });
    },
    async ruins() {
      await loadP(['street/car-hatchback', 'street/taxi', 'street/barrier-single', 'street/traffic-cone', 'street/street-light', 'misc/crate']);
      K.box([-60, -30, -0.05], [80, 120, 0], S.ground || K.mat([0.66, 0.56, 0.46], 0.95, { map: cracked('#9a8670', 8), repeat: [26, 26] }), { r: 0, cast: false });
      const shell = [[0.62, 0.5, 0.42], [0.5, 0.46, 0.44], [0.56, 0.44, 0.36]];
      for (let x = -28, i = 0; x < 40; i++) { const w = 5 + 3 * r(), h = 5 + 9 * r(), y = 9 + 4 * r(), c = shell[i % 3];
        const cc = U ? ARCH[i % 4] : c; K.box([x, y, 0], [x + w, y + 5, h], U && US.facade ? US.facade(cc, w, h) : S.shell ? S.shell(cc, i, w, h) : K.mat(cc, 0.9, { map: SURF.plaster(cc, i + 2) }), { r: 0.02 }); K.card([x + w / 2, y - 0.02, h / 2], w - 1, h - 1.2, winGrid(i + 70, 0, '#5a4a40'), { emissive: 0.0, rough: 0.9 });
        for (let k = 0; k < 3; k++) K.cube([x + w * r(), y - 1 - 2 * r(), 0.3], [0.5 + r(), 0.5 + r(), 0.6 + r()], K.mat(c.map(v => v * 0.85), 0.9), { rotZ: r() * 90 }); x += w + 1 + 2 * r(); }
      put('street/car-hatchback', [-5.6, 3.2, 0], 18, { tint: [0.7, 0.55, 0.45] }); put('street/taxi', [10.6, 3.8, 0], 205, { tint: [0.8, 0.65, 0.5] }); put('street/barrier-single', [3.0, 4.6, 0], 8); put('street/traffic-cone', [6.4, 2.4, 0], 0); put('street/street-light', [14.5, 5.0, 0], 12); put('misc/crate', [-2.0, 4.4, 0], 30);
      for (let k = 0; k < 16; k++) piece('rock', [-14 + 34 * r(), 2 + 8 * r(), 0], r() * 360, { s: 0.3 + 0.6 * r(), c: [0.6, 0.5, 0.42] });
      for (let k = 0; k < 6; k++) piece('tyres', [-10 + 26 * r(), 2.5 + 4 * r(), 0], r() * 360, {});
      W.practicals.forEach(p => practical('fire', p));
      if (U) oneSky(); else if (S.sky) S.sky(); else K.skyDome({ zenith: '#6a7f94', mid: '#c89a72', horizon: '#f0b070', clouds: 8, r: 300 });
    },
    async rooftop() {
      await loadP(['kitchen-home/chair', 'kitchen-home/table', 'office/houseplant', 'misc/crate']);
      K.box([-30, -14, -0.05], [40, 6, 0], S.floor || K.mat([0.6, 0.55, 0.6], 0.9, { map: SURF.tiles([0.66, 0.6, 0.64], '#4a4250', 4, 7), repeat: [18, 6] }), { r: 0, cast: false });
      K.box([-30, 6, 0], [40, 6.4, 1.1], S.parapet || K.mat([0.56, 0.42, 0.5], 0.8, { map: SURF.plaster([0.6, 0.44, 0.52], 9) }), { r: 0.02 });
      for (let x = -40, i = 0; x < 60; i++) { const w = 5 + 6 * r(), h = 10 + 30 * r(), y = 28 + 30 * r(); K.box([x, y, -10], [x + w, y + 6, h], K.mat([0.24, 0.18, 0.36], 0.9), { r: 0 }); lit(K.card([x + w / 2, y - 0.05, h / 2 - 2], w - 1, h - 4, winGrid(i + 90, 0.45, '#2a1f40'), { emissive: 1.0 })); x += w + 2 + 4 * r(); }
      K.cyl([10.4, 4.4, 3.6], 1.3, 2.2, K.mat([0.55, 0.36, 0.26], 0.8, { map: SURF.weathered([0.6, 0.38, 0.26], 4) })); for (const [dx, dy] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) K.cyl([10.4 + dx, 4.4 + dy, 1.25], 0.06, 2.5, K.mat([0.2, 0.18, 0.2], 0.5));
      piece('acunit', [-5.4, 4.6, 0], 0, {}); piece('acunit', [-3.6, 4.8, 0], 0, {}); K.cyl([13.2, 5.2, 3], 0.04, 6, K.mat([0.3, 0.3, 0.32], 0.5));
      for (let x = -4.5; x <= 10.5; x += 0.75) { const z = 2.4 - 0.25 * Math.sin((x + 4.5) / 3 * Math.PI) ** 2; K.sphere([x, 2.8, z], 0.06, glowMat([1.0, 0.78, 0.45], 2.4)); }
      K.cyl([3, 2.8, 2.5], 0.008, 15, K.mat([0.1, 0.1, 0.1], 0.5), { axis: 'x' });
      for (const [x, y, z] of W.practicals) { K.sphere([x, y, z - 0.1], 0.26, glowMat([1.0, 0.62, 0.32], 1.7), { sz: 1.25 }); light([x, y - 0.4, z - 0.3], [1.0, 0.72, 0.42], 6, 6); }
      for (const x of [-4.5, 10.5]) K.cyl([x, 2.8, 1.2], 0.04, 2.4, K.mat([0.25, 0.2, 0.2], 0.6));
      put('kitchen-home/table', [5.6, 3.4, 0], 0, { scale: 0.6 }); put('kitchen-home/chair', [4.8, 3.6, 0], 90); put('kitchen-home/chair', [6.4, 3.6, 0], 270); put('office/houseplant', [-1.6, 5.4, 0], 0, { scale: 1.8 }); put('misc/crate', [-7.0, 4.4, 0], 20); put('misc/crate', [-7.4, 4.4, 0.6], 50);
      K.sphere([-12, 120, 46], 9, glowMat([1.0, 0.92, 0.8], 1.3));
      if (U) oneSky(); else if (S.sky) S.sky(); else K.skyDome({ zenith: '#1e1650', mid: '#6a3a8a', horizon: '#ff9a8a', clouds: 6, r: 300 });
    },
  };
  if (o.place) await (await import(o.place.module)).make({ THREE, K, B, r, tex, SURF, room, windowY, put, piece, practical, light, glowMat, lit, loadP, place: W });
  else await B_[name]();
  S.dress?.();   // surface layer: wall trim and the floor's decals (a rug, a runner, road markings)
  if (o.mood && RIM[name]) {   // mood layer: a rim from behind and above the lead's line, toward the camera (edges of the figures and props light up)
    const [c, k] = RIM[name], l = new THREE.DirectionalLight(new THREE.Color().setRGB(...c, THREE.SRGBColorSpace), k);
    l.position.copy(B(3.5, 14, 7)); l.target.position.copy(B(3.5, -0.6, 0.9)); K.root.add(l, l.target);
  }
  if (o.dense) await dense(name, o.dense);
  if (o.clutter) {   // clutter layer (P1q r3): many small things that belong to the world, each its own object (kit/sets/clutter.js)
    const { clutter } = await import('/styles/stick-man/kit/sets/clutter.js');
    const srcX = [...W.practicals, ...(W.lightAt ? [W.lightAt] : []), ...(o.win ? [o.win] : [])].map(p => p[0]);
    clutter(name, { K, piece, tex: TX, unify: U, keep: o.dense?.keep || [], heroes: (o.heroes || []).filter(h => !h[5]?.during).map(h => h.slice(1, 4)), srcX, r: rng((o.dense?.seed ?? 7) + 100), glow: glowMat });
  }
  for (const [kind, x, y, yaw = 0, po] of o.props || []) piece(kind, [x, y, 0], yaw, po || {});   // promised props in their own colours (the street's are red)
  const spans = [];   // place layer (world r2): an object at the lens shown only through its own shot ([a, b) frames; cuts hide the change)
  const drops = [], heroTicks = [];   // beat layer: a hero that drops into its insert (hidden before, falls 1.3 m in 7 frames, squashes, settles)
  if (o.heroes?.length) {   // hero layer: the props the lines name, catalog items at real size (a small one on a crate)
    await loadP([...new Set(o.heroes.map(h => h[0]).filter(n => !n.startsWith('piece:')))]);
    for (const [n, x, y, z = 0, yaw = 0, ev] of o.heroes) { let g;
      if (o.hero1 && n === o.hero1.name && !ev?.during) {   // hero layer (P1q r3): the reel's one hero, finer and lit (kit/sets/clutter.js heroProp)
        const { heroProp } = await import('/styles/stick-man/kit/sets/clutter.js'), h = heroProp(K, n, [x, y, z], yaw, o.hero1);
        heroTicks.push(h.tick); g = h.group || put(n, [x, y, z], yaw, { shadow: z === 0 }); }
      else if (n.startsWith('piece:')) g = piece(n.slice(6), [x, y, z], yaw, n === 'piece:tree' ? { s: 1.6 } : {});   // a tall tree: its crown over the frame's top   // clutter layer: a world's own piece at the lens (a pine in the forest)
      else g = put(n, [x, y, z], yaw, { shadow: z === 0 }); if (g && ev?.drop != null) drops.push({ g, f: ev.drop, y0: g.position.y, s: g.scale.clone() }); if (g && ev?.during) spans.push({ g, a: ev.during[0], b: ev.during[1] }); }
  }
  // beat layer (round 4): every shot layered fore, mid and back with the world's own dressing, a seeded scatter that keeps
  // clear of where the lead stands, the heroes, the cameras and the practicals the pictures gate reads
  // list (dress layer): the place's own { fore, mid, back } instead of the world's, laid over xs [x0, x1] up to backY
  async function dense(world, { keep = [], seed = 7, fill = false, list: own = null, xs = [-7.5, 14], backY = null } = {}) {   // fill (round 5): the bands 0.6 as far apart, so no shot shows a bare floor
    const D = own ? { backY: backY ?? DENSE[world]?.backY ?? 4.5, ...own } : DENSE[world]; if (!D) return;
    const q = rng(seed), pick = a => a[Math.floor(q() * a.length)];
    await loadP([...new Set([...D.fore, ...D.mid, ...D.back].filter(n => n.includes('/')))]);
    const srcX = [...W.practicals, ...(W.lightAt ? [W.lightAt] : []), ...(o.win ? [o.win] : [])].map(p => p[0]);
    const clear = (x, y, r, tall) => keep.every(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) > r + kr) && (!tall || srcX.every(px => Math.abs(px - x) > 0.9));
    const one = (n, x, y, deg) => n.startsWith('piece:') ? piece(n.slice(6), [x, y, 0], deg, { s: 0.55 + 0.4 * q() }) : put(n, [x, y, 0], deg, { shadow: true });
    for (const [band, list, y0, y1, step, tall] of [['fore', D.fore, -2.5, -1.5, 0.8, false], ['mid', D.mid, 1.2, 2.5, 0.9, true], ['back', D.back, 2.6, D.backY, 1.1, true]])
      if (list.length) for (let x = xs[0] + q(); x < xs[1]; x += step * (fill ? 0.6 : 1) * (0.8 + 0.5 * q())) { const y = y0 + (y1 - y0) * q(), n = pick(list);
        if (clear(x, y, band === 'fore' ? 0.5 : 0.7, tall)) one(n, x, y, band === 'fore' ? q() * 360 : (q() - 0.5) * 50); }
  }
  const out = o.dark ? -100 : o.blackoutF ?? 1e9, on = o.lightF ?? 1e9, ramp = (f, at, n) => Math.min(1, Math.max(0, (f - at) / n));
  let src = null;
  if (o.win) {   // the source that comes on: a warm shade on a stand (its glow and a light on what is round it)
    const [x, y, z] = o.win, m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.03, 0.03) }); m.userData.noToon = true;
    K.cyl([x, y, z / 2], 0.035, z, K.mat([0.12, 0.1, 0.08], 0.5)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.7, 24), m); s.position.copy(B(x, y, z + 0.25)); s.userData.noInk = true; K.root.add(s);
    src = { m, l: K.point([x, y - 0.5, z + 0.1], [1.0, 0.72, 0.42], 0, 7) };
  }
  K.anim('world', K.group([0, 0, 0]), f => {
    for (const { g, a, b } of spans) g.visible = f >= a && f < b;
    for (const t of heroTicks) t(f);
    for (const { g, f: f0, y0, s } of drops) { const t = f - f0; g.visible = t >= 0; if (t < 0) continue;
      const fall = Math.min(1, t / 7), sq = t >= 7 && t < 15 ? Math.sin((t - 7) / 8 * Math.PI) * (1 - (t - 7) / 8) : 0;
      g.position.y = y0 + 1.3 * (1 - fall * fall); g.scale.set(s.x * (1 + 0.14 * sq), s.y * (1 - 0.22 * sq), s.z * (1 + 0.14 * sq)); }
    const d = ramp(f, out, 6), k = ramp(f, on, 6);
    for (const { l, base } of lamps) l.intensity = base * (1 - d);
    for (const { m, base } of glows) m.color.copy(base).multiplyScalar(1 - 0.94 * d);
    if (src) { src.m.color.setRGB(0.04 + 1.36 * k, 0.03 + 0.97 * k, 0.03 + 0.52 * k); src.l.intensity = 12 * k; }
  });
  K.props.world.userData.anim(0);
  return { props: K.props };
}
