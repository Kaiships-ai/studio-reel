// A bullfighter's capote held open by its collar: the big cape of the first act, magenta-pink silk outside and a gold
// lining inside. The gold faces the camera; the cloth gathers at the collar, opens toward a rounded hem, and both edges
// turn back over the gold so the pink outside shows down each side, wider toward the hem (the pink flaring round the gold in the
// reference). A pink collar band (the esclavina) lies over the top. Both faces are painted (weave, folds' shade, a
// stitched hem); the same strokes in grey are the height map. Same contract as built.js BUILT: Blender metres, origin
// bottom centre, front to -y, three axes inside (y up, the gold face to +z).
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, normalFrom, css, INK, once, painted, mesh, smooth, mix } from '../craft/index.js';

const TOP = 0.5, HEM = 1.6, DROP = 1.04, BELLY = 0.06, FOLDS = 6, CURL_R = 0.025, COLLAR = 0.14;
const GOLD = [0.93, 0.72, 0.24], GOLD_DEEP = [0.74, 0.5, 0.15], GOLD_LIT = [0.99, 0.84, 0.42];
const PINK = [0.88, 0.32, 0.6], PINK_DEEP = [0.64, 0.18, 0.44], PINK_LIT = [0.96, 0.5, 0.74];

// one silk face: its ground, threads of a lighter and a deeper tone, the folds' shade widening toward the hem, a hem band
// with its stitches in ink
function silk(key, base, deep, lit, seed) {
  return once(key, () => {
    const S = 1024, hem = S * 0.04;
    const draw = (c, tone) => {
      const r = rng(seed);
      c.fillStyle = tone ? '#808080' : css(base); c.fillRect(0, 0, S, S);
      for (let i = 0; i < 3000; i++) {
        const x = r() * S, y = r() * S, across = r() < 0.5, l = 5 + 9 * r(), up = r() < 0.5;
        c.strokeStyle = tone ? `rgba(${up ? '175,175,175' : '85,85,85'},0.3)` : css(up ? lit : deep, 0.16 + 0.12 * r());
        c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(across ? x + l : x, across ? y : y + l); c.stroke();
      }
      for (let f = 0; f < FOLDS; f++) {
        const u = (f + 0.5) / FOLDS, g = c.createLinearGradient(0, 0, 0, S);
        g.addColorStop(0, tone ? 'rgba(30,30,30,0.12)' : css(deep, 0.12)); g.addColorStop(1, tone ? 'rgba(30,30,30,0.35)' : css(deep, 0.42));
        c.fillStyle = g; c.beginPath();
        c.moveTo(u * S - 5, 0); c.lineTo(u * S + 5, 0); c.lineTo(u * S + S / FOLDS * 0.3, S); c.lineTo(u * S - S / FOLDS * 0.3, S); c.fill();
      }
      c.fillStyle = tone ? 'rgba(60,60,60,0.45)' : css(deep, 0.6); c.fillRect(0, S - hem, S, hem);
      c.setLineDash([10, 8]); c.lineWidth = 2.5; c.strokeStyle = tone ? 'rgba(200,200,200,0.7)' : css(INK, 0.45);
      c.beginPath(); c.moveTo(0, S - hem * 1.25); c.lineTo(S, S - hem * 1.25); c.stroke(); c.setLineDash([]);
    };
    return { map: texOf(canvas(S, S, c => draw(c, false))), normal: normalFrom(canvas(S, S, c => draw(c, true)), 1.2) };
  });
}

// the cloth: u across, t down. A row's half arc opens from the collar to the hem; past `flat` it turns over a tight bend
// and lies back across the gold, so the outside shows as a flap down each side, widest at the hem (the left wider than
// the right). The folds and the belly follow the final x, so a flap rides its panel at the bend's depth, never through it
function cloth() {
  return once('bulls:capote-geo', () => {
    const geo = new THREE.PlaneGeometry(1, 1, 36, 24), p = geo.attributes.position, bend = Math.PI * CURL_R;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, t = 0.5 - p.getY(i), a = 2 * u - 1, side = a < 0 ? 1 : 0.6;
      const half = mix(TOP, HEM, smooth(0, 1, t ** 0.7)) / 2, s = a * half;
      const flap = mix(0.05, 0.22, smooth(0, 1, t)) * side, flat = half - flap - bend / 2;
      let x = s, z = 0;
      const d = Math.abs(s) - flat;
      if (d > 0 && d <= bend) { const th = d / CURL_R; x = Math.sign(s) * (flat + CURL_R * Math.sin(th)); z = CURL_R * (1 - Math.cos(th)); }
      else if (d > bend) { x = Math.sign(s) * (flat - (d - bend)); z = 2 * CURL_R; }
      const b = x / (HEM / 2), fold = Math.sin(b * Math.PI * FOLDS + 0.6 * Math.sin(t * 2.4)), gather = Math.sin(b * Math.PI * 11) * (1 - t) ** 5;
      p.setX(i, x);
      p.setY(i, -t * (DROP + BELLY * (1 - a * a)));
      p.setZ(i, z + (0.01 + 0.04 * smooth(0, 1, t)) * fold + 0.012 * gather + 0.06 * Math.sin(Math.PI * t) * (1 - 0.5 * b * b));
    }
    geo.computeVertexNormals(); return geo;
  });
}

// the collar band over the top of the gold face, following the cloth's first rows and standing a little proud of it
function collar() {
  return once('bulls:capote-collar', () => {
    const geo = new THREE.PlaneGeometry(1, 1, 20, 3), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, t = 0.5 - p.getY(i), a = 2 * u - 1, w = mix(TOP + 0.04, TOP + 0.16, t);
      p.setX(i, a * w / 2);
      p.setY(i, -t * COLLAR + 0.01);
      p.setZ(i, 0.025 + 0.02 * t + 0.008 * Math.sin(u * Math.PI * 10) - 0.02 * a * a);
    }
    geo.computeVertexNormals(); return geo;
  });
}

export function capote(g) {
  const gold = painted('bulls:capote-gold', () => silk('bulls:capote-gold-silk', GOLD, GOLD_DEEP, GOLD_LIT, 6211), { rough: 0.7, side: THREE.FrontSide, relief: 0.6 });
  const pink = painted('bulls:capote-pink', () => silk('bulls:capote-pink-silk', PINK, PINK_DEEP, PINK_LIT, 6217), { rough: 0.7, side: THREE.BackSide, relief: 0.6 });
  const band = painted('bulls:capote-band', () => silk('bulls:capote-pink-silk', PINK, PINK_DEEP, PINK_LIT, 6217), { rough: 0.7, side: THREE.DoubleSide, relief: 0.6 });
  const geo = cloth();
  g.add(mesh(geo, gold, [0, 0, 0], { name: 'capote:lining' }));
  g.add(mesh(geo, pink, [0, 0, 0], { name: 'capote:outside' }));
  g.add(mesh(collar(), band, [0, 0, 0], { name: 'capote:collar' }));
}
