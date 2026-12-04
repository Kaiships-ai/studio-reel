// A pink and yellow gingham tablecloth, 1.4 m square, held up by its two top corners and hanging: the top edge sags
// between the hands, folds fan down from each corner and open toward the hem, and the hem swings in a soft wave. The
// checks are painted on the face, never cut, with a stitched hem; the same strokes drawn in grey make the height map, so a
// lamp catches each fold. Same contract as built.js BUILT: Blender metres, origin bottom centre, front to -y, three axes
// inside (y up, the face to +z).
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, normalFrom, css, INK, once, painted, mesh, smooth } from '../craft/index.js';

const W = 1.4, H = 1.4, SAG = 0.1, CHECKS = 12;
const YELLOW = [0.98, 0.84, 0.4], PINK = [0.93, 0.5, 0.64], BOTH = [0.86, 0.36, 0.46];

// the cloth face: a warm yellow ground, pink bands across and down at half strength, deeper rose where they cross; a hem
// band at the edge with its stitches in ink; broad soft shade down each fold so the pattern reads as hanging cloth
function gingham() {
  return once('bulls:gingham', () => {
    const S = 1024, step = S / CHECKS, hem = S * 0.025;
    const draw = (c, tone) => {
      const r = rng(9137);
      if (tone) { c.fillStyle = '#808080'; c.fillRect(0, 0, S, S); }
      else {
        c.fillStyle = css(YELLOW); c.fillRect(0, 0, S, S);
        for (let i = 0; i < CHECKS; i += 2) { c.fillStyle = css(PINK); c.fillRect(i * step, 0, step, S); c.fillRect(0, i * step, S, step); }
        c.fillStyle = css(BOTH); for (let i = 0; i < CHECKS; i += 2) for (let j = 0; j < CHECKS; j += 2) c.fillRect(i * step, j * step, step, step);
      }
      for (let i = 0; i < 2600; i++) {   // the weave: short threads across and down
        const x = r() * S, y = r() * S, across = r() < 0.5, l = 5 + 8 * r();
        c.strokeStyle = tone ? `rgba(${r() < 0.5 ? '170,170,170' : '90,90,90'},0.35)` : `rgba(255,248,230,${0.06 + 0.06 * r()})`;
        c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(across ? x + l : x, across ? y : y + l); c.stroke();
      }
      c.lineWidth = 3; c.strokeStyle = tone ? 'rgba(40,40,40,0.7)' : css(INK, 0.55); c.strokeRect(hem, hem, S - 2 * hem, S - 2 * hem);
      c.setLineDash([10, 8]); c.lineWidth = 2; c.strokeStyle = tone ? 'rgba(200,200,200,0.7)' : css(INK, 0.45);
      c.strokeRect(hem * 0.55, hem * 0.55, S - 1.1 * hem, S - 1.1 * hem); c.setLineDash([]);
      for (let f = 0; f < 7; f++) {   // the folds' shade, soft and broad, darkest toward the hem
        const x = (f + 0.5 + 0.3 * (r() - 0.5)) / 7 * S, g = c.createLinearGradient(x - step, 0, x + step, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, tone ? 'rgba(30,30,30,0.35)' : css([0.45, 0.16, 0.2], 0.16)); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x - step, S * 0.15, 2 * step, S * 0.85);
      }
    };
    return { map: texOf(canvas(S, S, c => draw(c, false))), normal: normalFrom(canvas(S, S, c => draw(c, true)), 1.2) };
  });
}

// the hanging sheet: the top edge a catenary between the two held corners, folds that fan out of each corner and open
// toward the hem (their depth grows as the cloth falls), the hem a soft wave; UVs keep the checks square on the cloth
function sheet() {
  return once('bulls:tablecloth-geo', () => {
    const geo = new THREE.PlaneGeometry(W, H, 36, 30), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), u = x / W + 0.5, t = 0.5 - p.getY(i) / H;   // t: 0 at the top edge, 1 at the hem
      const corner = Math.min(u, 1 - u) * 2, drop = SAG * (1 - (1 - corner) ** 2) * (1 - 0.6 * t);
      const pinch = 1 - 0.1 * smooth(0, 1, t) * (1 - corner);
      const depth = 0.025 + 0.07 * smooth(0, 1, t), fold = Math.sin(u * Math.PI * 7 + 0.6 * Math.sin(t * 2.3));
      const hemWave = 0.035 * t * t * Math.sin(u * Math.PI * 3.5 + 0.8);
      p.setX(i, x * pinch);
      p.setY(i, p.getY(i) - drop + hemWave);
      p.setZ(i, depth * fold + 0.04 * Math.sin(Math.PI * t));
    }
    geo.computeVertexNormals(); return geo;
  });
}

export const tableclothCloth = { w: 1.4, h: 0.75, sag: 0.06, folds: 0.035, materials: () => [painted('bulls:tablecloth', gingham, { rough: 0.9, side: THREE.DoubleSide, relief: 0.6 })] };
export function tablecloth(g) {
  const m = painted('bulls:tablecloth', gingham, { rough: 0.9, side: THREE.DoubleSide, relief: 0.6 });
  g.add(mesh(sheet(), m, [0, H / 2, 0], { name: 'tablecloth:cloth' }));
}
