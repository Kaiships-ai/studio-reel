// A bullfighter's muleta: a half disc of red serge folded in two over its short wooden stick, so the fold wraps the stick
// as a soft roll and two layers of cloth hang under it, the back one showing past the front at the hem's sides. The hem
// is rounded, longest in the middle; the stick's grip shows past the cloth at the hand end and its pointed tip at the
// other. The red is the bullring's own (#b23a2a, sampled from the film's ring palette), painted with the weave, the folds'
// shade and a stitched hem; the same strokes in grey are the height map. Same contract as built.js BUILT: Blender metres,
// origin bottom centre, front to -y, three axes inside (y up, the face to +z).
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, normalFrom, css, INK, once, painted, flat, mesh, lathe, smooth, mix } from '../craft/index.js';

const STICK = 0.7, TOP = 0.56, HEM = 0.9, DROP = 0.34, BELLY = 0.36, FOLDS = 6, ROLL = 0.024;
const RED = [0.70, 0.23, 0.16], DEEP = [0.52, 0.15, 0.12], WARM = [0.84, 0.36, 0.24];
const WOOD = [0.6, 0.4, 0.22], FERRULE = [0.62, 0.55, 0.42];

// the serge: the ring red, threads of a warmer and a deeper red, the folds' shade widening toward the hem, a darker hem
// band with its stitches in ink, a shaded strip at the top where the cloth turns over the stick
function serge() {
  return once('bulls:muleta-serge', () => {
    const S = 1024, hem = S * 0.04;
    const draw = (c, tone) => {
      const r = rng(5207);
      c.fillStyle = tone ? '#808080' : css(RED); c.fillRect(0, 0, S, S);
      for (let i = 0; i < 3400; i++) {
        const x = r() * S, y = r() * S, across = r() < 0.5, l = 5 + 9 * r(), lit = r() < 0.5;
        c.strokeStyle = tone ? `rgba(${lit ? '175,175,175' : '85,85,85'},0.3)` : css(lit ? WARM : DEEP, 0.18 + 0.12 * r());
        c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(across ? x + l : x, across ? y : y + l); c.stroke();
      }
      for (let f = 0; f < FOLDS; f++) {
        const u = (f + 0.5) / FOLDS, g = c.createLinearGradient(0, 0, 0, S);
        g.addColorStop(0, tone ? 'rgba(30,30,30,0.1)' : css(DEEP, 0.1)); g.addColorStop(1, tone ? 'rgba(30,30,30,0.4)' : css(DEEP, 0.5));
        c.fillStyle = g; c.beginPath();
        c.moveTo(u * S - 5, 0); c.lineTo(u * S + 5, 0); c.lineTo(u * S + S / FOLDS * 0.3, S); c.lineTo(u * S - S / FOLDS * 0.3, S); c.fill();
      }
      const top = c.createLinearGradient(0, 0, 0, S * 0.06);
      top.addColorStop(0, tone ? 'rgba(40,40,40,0.45)' : css(DEEP, 0.55)); top.addColorStop(1, tone ? 'rgba(40,40,40,0)' : css(DEEP, 0));
      c.fillStyle = top; c.fillRect(0, 0, S, S * 0.06);
      c.fillStyle = tone ? 'rgba(60,60,60,0.5)' : css(DEEP, 0.7); c.fillRect(0, S - hem, S, hem);
      c.setLineDash([10, 8]); c.lineWidth = 2.5; c.strokeStyle = tone ? 'rgba(200,200,200,0.7)' : css(INK, 0.5);
      c.beginPath(); c.moveTo(0, S - hem * 1.2); c.lineTo(S, S - hem * 1.2); c.stroke(); c.setLineDash([]);
    };
    return { map: texOf(canvas(S, S, c => draw(c, false))), normal: normalFrom(canvas(S, S, c => draw(c, true)), 1.3) };
  });
}

// one hanging layer: u across, t down. The top edge gathered along the stick, the width opening toward the hem, each
// column longest in the middle (the half disc's rounded edge); `back` sits behind, a little wider and shorter, its
// folds in step with the front, so it shows past the front layer at the sides only, never through it or under the hem
function layer(back) {
  return once(`bulls:muleta-geo-${back ? 'back' : 'front'}`, () => {
    const geo = new THREE.PlaneGeometry(1, 1, 40, 26), p = geo.attributes.position;
    const hemW = HEM * (back ? 1.02 : 1), drop = DROP - (back ? 0.02 : 0), phase = 0, sz = back ? -1 : 1;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, t = 0.5 - p.getY(i), a = 2 * u - 1;
      const w = mix(TOP, hemW, smooth(0, 1, t ** 0.75)), len = drop + BELLY * Math.sqrt(Math.max(0, 1 - a * a * 0.92));
      const fold = Math.sin(u * Math.PI * FOLDS * 2 + phase + 0.5 * Math.sin(t * 2.3)), gather = Math.sin(u * Math.PI * 24) * (1 - t) ** 4;
      p.setX(i, a * w / 2);
      p.setY(i, -ROLL - t * len);
      p.setZ(i, sz * (ROLL * (1 - smooth(0, 0.25, t)) + 0.012 * smooth(0, 0.25, t)) + (0.008 + 0.03 * smooth(0, 1, t)) * fold + 0.008 * gather
        + (back ? -0.01 : 0.045 * Math.sin(Math.PI * t) * (1 - 0.6 * a * a)));
    }
    geo.computeVertexNormals(); return geo;
  });
}

// the fold: the cloth turned over the stick, a soft roll a little wider than the gathered top edge
function roll() {
  return once('bulls:muleta-roll', () => {
    const geo = new THREE.CylinderGeometry(ROLL, ROLL, TOP + 0.02, 14, 6, true), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + 0.12 * Math.sin(y * 60))); }
    geo.rotateZ(Math.PI / 2); geo.computeVertexNormals(); return geo;
  });
}

// the stick: a turned dowel lying along x, a thick grip with a metal ferrule at the hand end (-x), a pointed tip at +x
function stick() {
  return once('bulls:muleta-stick', () => {
    const geo = lathe([[0, 0], [0.013, 0.003], [0.017, 0.012], [0.017, 0.03], [0.015, 0.035], [0.015, 0.12], [0.012, 0.14],
      [0.011, STICK - 0.06], [0.006, STICK - 0.015], [0, STICK]], 14);
    geo.rotateZ(-Math.PI / 2); geo.translate(-STICK / 2 - 0.04, 0, 0); return geo;
  });
}

function ferrule() {
  return once('bulls:muleta-ferrule', () => {
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14);
    geo.rotateZ(Math.PI / 2); geo.translate(-STICK / 2 - 0.04 + 0.022, 0, 0); return geo;
  });
}

export function muleta(g) {
  const front = painted('bulls:muleta', serge, { rough: 0.9, side: THREE.DoubleSide, relief: 0.6 });
  const wood = flat('bulls:muleta-wood', WOOD), metal = flat('bulls:muleta-ferrule', FERRULE);
  g.add(mesh(stick(), wood, [0, 0, 0], { name: 'muleta:stick' }));
  g.add(mesh(ferrule(), metal, [0, 0, 0], { name: 'muleta:ferrule' }));
  g.add(mesh(roll(), front, [0, 0, 0], { name: 'muleta:fold' }));
  g.add(mesh(layer(true), front, [0, 0, 0], { name: 'muleta:back' }));
  g.add(mesh(layer(false), front, [0, 0, 0], { name: 'muleta:front' }));
}
