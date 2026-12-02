// One world per reel (P1q A1, `oneline.mjs --world one`): the rick clips fly one camera through ONE persistent world, about one
// hard cut a clip. The plan names the reel's world (its light and sky: a key of kit/templates/worlds.js WORLDS) and, per line,
// a spot inside it (a place of that city: the same names, read as districts). The set (kit/sets/oneworld.js) builds every spot
// once, side by side along +x (Blender metres), lit by the world's one look; the camera flies spot to spot (kit/camera/flight.js
// flyCam): out of the spot's open front, up over the city, down into the next spot's front. Pure data, no three.
// New file: no existing look reads it.

// the spots as the script model sees them (the worlds read as places of one city)
export const SPOTS = {
  home: 'a flat\'s living room, lamps', city: 'the main street, neon shops', office: 'an office floor or lab',
  nature: 'the park, trees and a meadow', hall: 'the bank or palace hall, chandeliers', ruins: 'a wrecked block, fires',
  rooftop: 'a rooftop over the city, lanterns',
};
// each spot's x extent in its own frame (m, the widest thing it builds: grounds, scattered trees, far hills), so no two spots
// overlap (two grounds at z 0 would z-fight) and GAP between them
export const EXT = { home: [-10, 16], office: [-10, 16], hall: [-11, 17], city: [-41, 61], nature: [-75, 100], ruins: [-61, 81], rooftop: [-41, 61] };
export const GAP = 6;
/** x offset of each spot in a list of spot names (in story order): [0, x1, x2, ...] */
export function layout(spots) {
  const X = [];
  spots.forEach((s, k) => { X.push(k ? +(X[k - 1] + EXT[spots[k - 1]][1] - EXT[s][0] + GAP).toFixed(2) : 0); });
  return X;
}
// the hop between two spots: frames before and after the next spot's first frame the flight takes (2.4 s in all: at 1.8 s its start read as a cut to the scene detector), and the
// height and stand-off of the aerial (the camera side, y < -12, is empty in every spot: rooms are open there)
export const HOP = { pre: 30, post: 42, front: -13.5, frontZ: 2.0, airY: -22, airZ: 9 };
/** waypoints for flyCam from camera `a` (frame f0) to camera `b` (frame f1): out of the open front, up over the city, down
 *  into the next spot's front, then onto `b` */
export function hopWaypoints(a, b, f0, f1) {
  const n = f1 - f0, at = k => Math.round(f0 + k * n), mx = (a.pos[0] + b.pos[0]) / 2;
  return [
    { f: f0, pos: a.pos, aim: a.aim, lens: a.lens },
    { f: at(0.28), pos: [a.pos[0], HOP.front, HOP.frontZ], aim: [a.pos[0] + 6, 2, 1.4], lens: 26 },
    { f: at(0.5), pos: [mx, HOP.airY, HOP.airZ], aim: [b.pos[0] + 4, 4, 1.5], lens: 24 },
    { f: at(0.76), pos: [b.pos[0], HOP.front, HOP.frontZ], aim: [b.aim[0], 1, 1.4], lens: 26 },
    { f: f1, pos: b.pos, aim: b.aim, lens: b.lens },
  ];
}
/** spot runs split into at most two acts (one hard cut a reel, rick): at the spot change nearest the middle frame, when there
 *  are 4 spots or more (half the scene each act, so rows and render stay light); groups of run indices */
export function actGroups(runs) {
  if (runs.length < 4) return [runs.map((_, i) => i)];
  const mid = (runs[0].frames[0] + runs.at(-1).frames[1]) / 2;
  let k = 1; for (let i = 2; i < runs.length; i++) if (Math.abs(runs[i].frames[0] - mid) < Math.abs(runs[k].frames[0] - mid)) k = i;
  return [runs.slice(0, k).map((_, i) => i), runs.slice(k).map((_, i) => k + i)];
}
// the sky of each world when the surface layer is off (kit/sets/worlds.js draws these per world; one world draws one sky)
export const SKY = {
  home: { zenith: '#0a0c22', mid: '#1c1838', horizon: '#3a2648', clouds: 0 }, city: { zenith: '#090722', mid: '#24124a', horizon: '#7a2c6a', clouds: 0 },
  office: { zenith: '#5a90d0', mid: '#a8c8ec', horizon: '#f2e2c8', clouds: 0 }, nature: { zenith: '#5a86c8', mid: '#a8b8d0', horizon: '#ffcf8a', clouds: 10 },
  hall: { zenith: '#2a0a0a', mid: '#4a1810', horizon: '#6a3018', clouds: 0 }, ruins: { zenith: '#6a7f94', mid: '#c89a72', horizon: '#f0b070', clouds: 8 },
  rooftop: { zenith: '#1e1650', mid: '#6a3a8a', horizon: '#ff9a8a', clouds: 6 },
};

// ---- how the camera gets from one spot to the next (P1q world r1, Kai 01/12: "1 world mà để lộ là chúng ta đang 'ở' mô phỏng
// thì dở"): `oneline.mjs --world one --link portal|city|mixed`; no --link keeps the hop above (over the city, through fog).
//   portal  out through a dark doorway of the spot, in through a dark doorway of the next: the cut sits in the dark
//   city    the spots stand on one avenue in a city of blocks (kit/sets/oneworld.js city); interiors behind a façade with a
//           shop front; the camera flies out at street level, along the avenue, in through the next front
//   mixed   outdoor to outdoor along the avenue, anything with an interior through doorways; the city stands round both
export const LINKS = ['portal', 'city', 'mixed'];
export const INTERIOR = new Set(['home', 'office', 'hall']);
// the doorways in each spot's own frame: out [x, y] the opening's centre on the far side (facing the camera, -y), in [x, y]
// on the camera side (facing the set, +y); free: no wall behind it (a hut is built round the doorway)
export const DOOR = {
  home: { out: [-2.4, 4.6], in: [3, -11.6] }, office: { out: [-2.4, 6.2], in: [3, -11.6] }, hall: { out: [-0.85, 6.8], in: [3, -11.6] },
  city: { out: [-2.4, 7.45], in: [3, -13.2] }, rooftop: { out: [1.2, 5.8], in: [3, -13.2], free: true },
  nature: { out: [-2.4, 7.5], in: [3, -13.2], free: true }, ruins: { out: [-2.4, 7.5], in: [3, -13.2], free: true },
};
export const DOOR_SIZE = { w: 1.6, h: 2.4, d: 1.8 };   // the dark opening and how deep its dark box is
// city: each spot's footprint in its own frame (x from EXT, y from its front to the back of what it builds): no block stands in it
export const FOOT_Y = { home: [-13, 6], office: [-13, 7.5], hall: [-13, 8.5], city: [-15, 15], rooftop: [-15, 66], nature: [-15, 60], ruins: [-15, 45] };
export const AVENUE = { y0: -32, y1: -15, camY: -23, camZ: 2.6 };   // the street in front of every spot, the camera's lane on it
export const CITY_GAP = 18;   // a block between two spots
/** the link of the hop from spot a to spot b under a --link mode: 'portal' | 'street' */
export const linkOf = (mode, a, b) => mode === 'portal' || (mode === 'mixed' && (INTERIOR.has(a) || INTERIOR.has(b))) ? 'portal' : 'street';
/** portal waypoints: [exit list, entry list] for flyCam; the camera is inside the dark of the out door at fCut - 1 and of the
 *  in door at fCut (the one frame that jumps is dark on both sides) */
export function portalWaypoints(a, b, xa, xb, wa, wb, f0, fCut, f1) {
  const o = DOOR[wa].out, i = DOOR[wb].in, D = DOOR_SIZE, z = 1.45, ya = o[1] - D.d, yb = i[1] + D.d;   // ya, yb: the openings
  const ox = xa + o[0], ix = xb + i[0], m0 = Math.round(f0 + 0.55 * (fCut - f0)), m1 = Math.round(fCut + 0.4 * (f1 - fCut));
  return [[
    { f: f0, pos: a.pos, aim: a.aim, lens: a.lens },
    { f: m0, pos: [ox, ya - 3.2, z + 0.2], aim: [ox, o[1], z], lens: 26 },
    { f: fCut - 1, pos: [ox, ya + 0.85, z], aim: [ox, o[1] + 4, z], lens: 26 },
  ], [
    { f: fCut, pos: [ix, yb - 0.85, z], aim: [ix, yb + 4, z], lens: 26 },   // 0.85 m inside the in door's dark
    { f: m1, pos: [ix, yb + 2.6, z + 0.2], aim: [ix + (b.aim[0] - ix) * 0.5, b.aim[1], b.aim[2]], lens: 26 },
    { f: f1, pos: b.pos, aim: b.aim, lens: b.lens },
  ]];
}
/** street waypoints: out of the spot's front to the avenue, along it, in through the next spot's front (shop front for an
 *  interior); each waypoint's frame by the path length before it, so the speed is even (the ease in the plan adds the rest) */
export function streetWaypoints(a, b, xa, xb, wa, wb, f0, f1) {
  const A = AVENUE, ca = xa + DOOR[wa].in[0], cb = xb + DOOR[wb].in[0], dir = Math.sign(cb - ca) || 1;
  const W = [
    { pos: a.pos, aim: a.aim, lens: a.lens },
    { pos: [ca, FOOT_Y[wa][0] + 2, A.camZ], aim: [ca + dir * 14, FOOT_Y[wa][0] - 6, A.camZ], lens: 26 },   // level, already turning to the street (a gaze down the spot's front floor read as bare)
    { pos: [ca + dir * 4, A.camY, A.camZ], aim: [ca + dir * 30, A.camY + 2, 2.2], lens: 24 },
    { pos: [cb - dir * 4, A.camY, A.camZ], aim: [cb + dir * 6, A.camY + 8, 2.0], lens: 24 },
    { pos: [cb, FOOT_Y[wb][0] + 2, A.camZ], aim: [cb, FOOT_Y[wb][0] + 40, A.camZ], lens: 26 },
    { pos: b.pos, aim: b.aim, lens: b.lens },
  ];
  const len = [0]; for (let i = 1; i < W.length; i++) len.push(len[i - 1] + Math.max(3, Math.hypot(...W[i].pos.map((v, k) => v - W[i - 1].pos[k]))));
  return W.map((w, i) => ({ ...w, f: Math.round(f0 + (f1 - f0) * len[i] / len.at(-1)) }));
}
/** the path length of a street hop (m), to judge its speed */
export const streetLength = (a, b, xa, xb, wa, wb) => { const W = streetWaypoints(a, b, xa, xb, wa, wb, 0, 1); let L = 0; for (let i = 1; i < W.length; i++) L += Math.hypot(...W[i].pos.map((v, k) => v - W[i - 1].pos[k])); return L; };
/** x of each spot when they stand in a city (a block between two spots) */
export function layoutCity(spots) {
  const X = [];
  spots.forEach((s, k) => { X.push(k ? +(X[k - 1] + EXT[spots[k - 1]][1] - EXT[s][0] + CITY_GAP).toFixed(2) : 0); });
  return X;
}
