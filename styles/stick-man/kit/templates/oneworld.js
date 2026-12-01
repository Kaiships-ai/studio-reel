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
