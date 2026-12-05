// tier: heavy
// The wardrobe (kit/cast/wardrobe.js), through the real rig, headless. Each check is a fault Kai's director saw on the first
// costume sheets (25/11) and what would have caught it there:
//   seated rag, a scrap out of the chair   cloth: no point in a solid, no limb through it, stretch, area, no fold-over, a lap over the thighs that hangs past the knees
//   an apron like a flap                   APRON: 150 deg round the front, the bib's foot as wide as the skirt it is sewn to
//   a coat's slab tails                    COAT: goes on from the shell with no step, on every girth; closed at the hip
//   a belt off the body                    TRIMS: each piece lies on the shell of that body, and stays there as it bends; no fixed-metre item in a preset
//   a hand through a skirt                 HANDS: no arm line or hand through the cloth, standing, walking and sitting
//   cuffs on bare arms                     SLEEVES: a long-sleeved garment covers the arm line from the shoulder to the wrist
//   a scarf like brass                     STRIPES: hard stripes of two colours, never blended
//   faint trims                            READABLE: each uniform has pieces big enough, inked thick enough, off the cloth in value
// Split in three so the legs run them side by side: the seated cloth is in stick-wardrobe-sit-{a,b}.test.mjs (this one: the garments after the first two).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOTHED, SIT_CLIPS, look, play, clothFaults, summary } from './wardrobe-measure.mjs';

const { UNSAFE } = await import('../../styles/stick-man/kit/cast/clothsafe.js');

// KNOWN, NOT FIXED (25/11): cloth in a run, a jump or a leap through a window (legs through it, a hem that jerks, edges too long). The
// pairs in RUN_CLEAN are clean and stay so (real tests); every other pair runs as a todo and prints its faults. A film that puts a coat, a
// skirt, a dress or an apron on a figure in one of these clips is reported by tools/gates/clothgate.mjs (stick-clothgate.test.mjs). A todo
// that comes out clean fails the last test of its list: it is promoted.
// Over a seated knee the cloth falls like cloth, not a tray (costume review 2, V1), from what is seen at 720 (~590 px a metre). Both
// limits were chosen with the tray's numbers known (4.7 cm, 30 deg), not set blind; and they look at the three columns nearest the top
// of each knee only: the two or three beside the knee are not measured (review 3: visible corners, up to 46 deg and 3-5 cm lower):
//   DROP  the hem hangs this far below the knee's centre at the columns over each knee: 8 cm = 47 px, three widths of the drawn
//         leg, a fall down the shin and not a lip at the knee
//   FALL  from where the cloth crosses the knee to the hem it runs within this of straight down, deg: cloth hanging over a knee
//         is a knee's width in front of it for 15 cm down (~17 deg); the tray went out as far as it went down
// every clip of the library that a figure is seated in, whole (costume review 3, M2: only the sit down was played, and an arm drawn in to
// point went 18 mm into the lap of a seat 13 cm higher): no limit of the sit down's is wider here
// a seated clip marked unsafe (clothsafe.js) is played by the same limits and has to be dirty, in every garment: one that comes out clean loses its mark
for (const n of CLOTHED.slice(2)) for (const clip of SIT_CLIPS.filter(c => c !== 'Trans_SitDown_Once')) test(`cloth: ${n}, ${clip}, whole: ${UNSAFE[clip] ? 'marked unsafe, and it is (not clean by the limits of the sit down)' : 'clean as the sit down is'}`, async () => {
  const bad = []; await play(look(n), 'adult', { clip, whole: true }, { each: (f, S, P) => { for (const d of S.wardrobe.drapes) bad.push(...clothFaults(S, d, P, f, 'sit')); } });
  if (UNSAFE[clip]) assert.ok(summary(bad).length, `${clip} is clean in ${n} now: take it out of UNSAFE`); else assert.deepEqual(summary(bad), []);
});
// A leg measured as an arm is (C2, costume review 2): the cloth inside the drawn line's radius, not only its centre through the
// cloth; the same 4 mm (under the ink line's width the leg's edge still reads whole). KNOWN, NOT FIXED (25/11): the cloth's points
// keep clear of a leg but its triangles do not: a straight edge between two rows either side of a bent knee cuts its corner
// (seated up to 12 mm in, walking 6 mm, vertices 19-27 mm off), and the first band, from the sewn row to the next, bridges a
// seated thigh's root (12 mm; at the deepest sit the apron's waistband itself is 12 mm from the thigh's line). Pushing edges out
// as points tore the cloth (edges 400 % long); it needs triangles kept off the limbs inside the solver. These print every fault.
// ------------------------------------------------------------------ the second review (25/11)
// NECK_MM: a collar further than this off the neck's own line has a strip of body between it and the chin (12 mm = 7 px, two ink lines)
// layers over layers: what a closed garment covers is not drawn over it
