// One world for a whole reel (oneline.mjs --world one, kit/templates/oneworld.js): every spot of the act built once by
// kit/sets/worlds.js in its own frame, then moved to its x along the city; one sky (the world's), one ground under the gaps,
// and the sun's shadow box carried to the spot the camera is in.
// setOpts: { sky: <world>, surface?, mood?, spots: [{ world, x, from, ...that world's setOpts }] }   from: the spot's first frame
import * as THREE from 'three';
import { createKit, B } from '/styles/stick-man/kit/sets/kit.js';
import { build as buildSpot, SUN_DIR, SUN_CENTER as C0, SUN_HALF, CAMERA_SIDE } from '/styles/stick-man/kit/sets/worlds.js';
import { SKY } from '/styles/stick-man/kit/templates/oneworld.js';
import { skins } from '/styles/stick-man/kit/sets/surfaces.js';

export { SUN_DIR, SUN_HALF, CAMERA_SIDE };
export const SUN_CENTER = C0, PLACES = {}, MARKS = {}, COLLIDE = [], CAMERA_ROOM = [[[-120, -60], [1400, 60]]];
const isSky = o => o.isMesh && o.renderOrder === -10 && o.material?.side === THREE.BackSide;

export async function build(stage, o = {}) {
  const spots = o.spots || [], world = o.sky || spots[0]?.world || 'city', anims = [];
  for (const { x = 0, from, ...so } of spots) {
    const before = new Set(stage.scene.children);
    const { props } = await buildSpot(stage, { ...so, surface: o.surface, mood: o.mood });
    // everything this spot added at the top of the scene (its kit root, the catalog props) moves to its place in the city
    for (const c of stage.scene.children) if (!before.has(c)) { c.position.x += x; c.traverse(q => { if (isSky(q)) q.visible = false; }); }
    if (props.world) anims.push(props.world.userData.anim);
  }
  const K = createKit(stage, {});
  const xs = spots.map(s => s.x ?? 0), x0 = Math.min(0, ...xs) - 120, x1 = Math.max(0, ...xs) + 140;
  K.box([x0, -80, -0.32], [x1, 160, -0.26], K.mat([0.34, 0.33, 0.36], 0.9), { r: 0, cast: false });   // the city's ground under the gaps between spots
  const S = o.surface ? skins(K, world) : {};
  if (S.sky) S.sky(); else K.skyDome({ ...(SKY[world] || SKY.city), r: 300 });
  // the shadow box (SUN_HALF round SUN_CENTER) follows the spot the camera is in: setSun ran this frame, so move its target
  // and the sun by the same step (a pure function of the frame)
  const at = f => { let k = 0; spots.forEach((s, i) => { if ((s.from ?? 0) <= f) k = i; }); return spots[k]?.x ?? 0; };
  const { sun, fill } = stage;
  K.anim('world', K.group([0, 0, 0]), (f, v) => {
    for (const a of anims) a(f, v);
    if (!sun) return;
    const c = B(SUN_CENTER[0] + at(f), SUN_CENTER[1], SUN_CENTER[2]), d = sun.position.clone().sub(sun.target.position);
    sun.target.position.copy(c); sun.position.copy(c).add(d); sun.target.updateMatrixWorld();
    if (fill) { const df = fill.position.clone().sub(fill.target.position); fill.target.position.copy(c); fill.position.copy(c).add(df); fill.target.updateMatrixWorld(); }
  });
  K.props.world.userData.anim(0);
  return { props: K.props };
}
