// rick-remix with p1q all-out lane A3's crowds and FX (02/12), opt-in by ?try=ALLOUT:1 (or globalThis.RR_ALLOUT). Off: nothing here runs.
//   SH070 the army: stick-man soldiers in ranks with helmets, plumes, spears and banners (kit/fx/allout-crowd.js) in place of the pins
//   SH130 the sun: a disc, its halo and a fan of soft rays (kit/fx/allout-fire.js sunRays) in place of the glow boxes
//   SH140, SH150, SH190 the camp's fire: a ring of sculpted stones, split logs, painted flames, glow, embers (campfire)
//   SH170 the wall walk: a burning torch head and the tower door's warm glow (fire, glow); the guards' helmet (cast.js)
//   SH200 the palace falls: a sculpted smoke column, dust rolling out, debris thrown up, a heap of sculpted rubble (allout-smoke.js)
//   SH230 a rock slide down the far peak's flank (rockSlide)
//   SH050, SH170 the guards: the riveted helmet with a red plume; SH050 a spear in the right fist (kit/fx/allout-props.js)
//   SH100 courtiers in green and brown robes, SH120 bystanders in brown and blue (kit/cast/extras-allout.js)
import '/styles/stick-man/kit/fx/allout-props.js';   // adds the spear to the hand props (BUILD.spear)
import { army } from '/styles/stick-man/kit/fx/allout-crowd.js';
import { smokeColumn, dustSkirt, debris, rubble, rockSlide } from '/styles/stick-man/kit/fx/allout-smoke.js';
import { campfire, fire, glow, sunRays } from '/styles/stick-man/kit/fx/allout-fire.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const A3 = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'ALLOUT')?.[1] || globalThis.RR_ALLOUT || null;
// canon.js paintPlace repaints every plain standard material of the place after it is built: these keep their own paint
const keep = (...gs) => { for (const g of gs) g?.traverse(o => { for (const m of [].concat(o.material || [])) m.userData.canon = true; }); };
// INT: the Mac Pro's GPU drew a black block over the frame where a smoke puff's shading went NaN (f1423 SH200, f1789 SH230;
// hiding smokeColumn / rockSlide clears them, the Air never shows it): each puff drops a NaN fragment instead of writing it
const nanSafe = g => g.traverse(m => { const M = m.material; if (!M?.isShaderMaterial || !M.uniforms?.uOp || M.userData.nanSafe) return;
  M.fragmentShader = M.fragmentShader.replace('gl_FragColor = vec4(c, a);', 'if (any(isnan(c)) || isnan(a) || any(isinf(c))) discard;\n  gl_FragColor = vec4(c, a);'); M.userData.nanSafe = true; M.needsUpdate = true; });
const tick = (K, name, ...fx) => { keep(...fx.map(x => x.group)); for (const x of fx) nanSafe(x.group); return K.anim(name, K.group([0, 0, 0]), f => { for (const x of fx) x.update(f); }); };

// SH070: blocks either side of the red road, from 8 m to 100 m down the plaza, facing the balcony; a banner every 6th file
export function a3Army(K, pz) {
  const A = army(K.root, { z: pz, seed: 70, blocks: [{ x: [-15, -2.4], y: [8, 100], dx: 0.9, dy: 1.4 }, { x: [2.4, 15], y: [8, 100], dx: 0.9, dy: 1.4 }], banners: { every: [6, 7] } });
  tick(K, 'a3Army', A); return A;
}
// SH130: the sun low behind the hill (set.js hill: its disc at [3, 40, 8], r 4.5)
export function a3Sun(K) { tick(K, 'a3Sun', sunRays(K.root, { at: [3, 40.5, 8], r: 4.5, rays: 60, n: 24, opacity: 1, halo: 3.2, haloOp: 0.75, f0: 892 })); }
// SH140/SH150/SH190: the camp's fire at fx (set.js farm), dimmer light at night
export function a3Camp(K, fx, night) { tick(K, 'a3Camp', campfire(K.root, { at: [fx[0], fx[1], 0], size: 0.36, flame: 0.7, light: night ? 2 : 3, f0: 956 })); }
// SH170: the torch on the battlement (set.js wallwalk [2.8, 1, 2.0]) burns; the tower door glows
export function a3WallWalk(K) {
  tick(K, 'a3Wall', fire(K.root, { at: [2.8, 1, 1.92], size: 0.32, n: 5, light: 2.5, lightRange: 5, pool: 0, embers: 8, glowR: 0.7, f0: 1214 }),
    glow(K.root, { at: [-2.35, 4.9, 4], r: 1.6, color: [1, 0.6, 0.28], opacity: 0.45, flicker: 0.06, f0: 1214 }));
}
// SH200: the palace's foot at [0, 67]: the column, the dust, the chunks thrown up from f0, the heap
export function a3Ruins(K) {
  const light = [-0.55, -0.35, 0.75];
  const col = smokeColumn(K.root, { at: [0, 68, 2], height: 90, r0: 5, r1: 15, n: 52, life: 260, wind: [0.06, 0], swirl: 4, dark: 0.3, f0: 1421, seed: 7, light,
    palette: { lit: [1, 0.9, 0.76], mid: [0.97, 0.79, 0.65], shade: [0.8, 0.62, 0.62] }, darkPalette: { lit: [0.84, 0.72, 0.74], mid: [0.68, 0.57, 0.64], shade: [0.52, 0.43, 0.53] } });   // rick SH200: peach lit, mauve on its far side
  const dust = dustSkirt(K.root, { at: [0, 66, 0], R: 20, r0: 2, r1: 5,   // integrator: a lower, tighter skirt so A1's rubble mound and broken towers show (rick SH200)
    n: 28, life: 160, f0: 1421, seed: 11, light });
  const rocks = debris(K.root, { at: [0, 67, 6], n: 46, f0: 1405, span: 60, size: [0.7, 2.4], spread: 11, up: [14, 26], seed: 23 });
  keep(rubble(K.root, { at: [0, 66, 0], n: 80, R: 13, H: 7 }));
  tick(K, 'smokeCol', col, dust, rocks);   // RUINS.make already runs 'smokeCol' (acts.js, SMOKE/CANON)
}
// SH230: the far peak (canon's range card, its single peak near [60, 230, 100] seen from the farm): a slide down its near flank
export function a3Slide(K) {
  tick(K, 'a3Slide', rockSlide(K.root, { path: [[56, 224, 106], [46, 214, 84], [36, 204, 60], [24, 192, 34]], f0: 1752, dur: 46, n: 44, r0: 3, r1: 11, life: 170, light: [-0.5, -0.4, 0.75], seed: 41 }));
}
