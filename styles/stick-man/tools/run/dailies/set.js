// The dailies stage (tools/run/dailies.mjs): a grey floor with 0.5 m marks and the one prop under review, placed by the
// kit's own propKit (kit/props/catalog.js) at the origin, front to -y, at its real size, its solid boxes in COLLIDE so
// the figures beside it are held to it by the gates. opts: { prop }. Reached through dailies/reel.js only.
import { createKit } from '/styles/stick-man/kit/sets/kit.js';
import { propKit } from '/styles/stick-man/kit/props/catalog.js';

export const SUN_DIR = [0.35, 0.45, -0.85], SUN_CENTER = [0, 0, 0.6], SUN_HALF = 5;
export const PLACES = {}, MARKS = {}, CAMERA_SIDE = [0, -1], CAMERA_ROOM = [[[-20, -20], [20, 20]]], COLLIDE = [];

export async function build(stage, opts = {}) {
  const K = createKit(stage, { env: { top: [0.5, 0.5, 0.52], mid: [0.45, 0.45, 0.47], bottom: [0.3, 0.3, 0.3], panels: [] }, envK: 0.4 });
  const floor = K.mat([0.46, 0.46, 0.47], 0.95), lines = K.mat([0.36, 0.36, 0.37], 0.9);
  K.box([-60, -60, -0.05], [60, 60, 0], floor, { r: 0 });   // past the frame's top at every turn: no pale sky behind (valuegate)
  K.box([-60, 14, 0], [60, 14.5, 40], K.mat([0.42, 0.43, 0.45], 0.95), { r: 0 });   // a backdrop wall behind: no pale sky in frame (valuegate's blown object)
  for (let x = -4; x <= 4; x += 0.5) K.box([x - 0.006, -3, 0], [x + 0.006, 3, 0.002], lines, { r: 0 });
  const P = propKit(stage, COLLIDE); await P.load([opts.prop]); P.place(opts.prop, [0, 0, 0], 0);
  return { props: K.props };
}
