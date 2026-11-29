// A film's own layers in the shape of hm-ep01's set/cast.js: it loads the kit's costume modules itself, takes its own words
// out of the list ('star', 'holster', 'nocontact', 'scale:<k>'), calls the kit only when words are left, then draws its own
// on top: the contact disc hidden, the figure scaled, a holster with a gun on the hip, a star on the chest
import * as THREE from 'three';
import { HOOKS } from '../../../styles/stick-man/engine/play.js';
import '../../../styles/stick-man/kit/cast/costume.js';
import '../../../styles/stick-man/kit/cast/hoodie.js';
import '../../../styles/stick-man/kit/cast/rail.js';

export const toKit = [];
const own = w => ['star', 'holster', 'nocontact'].includes(w) || /^scale:/.test(w);
const prevCostume = HOOKS.costume;
HOOKS.costume = (S, list, o) => {
  const words = list.map(String), rest = words.filter(w => !own(w));
  if (rest.length) { toKit.push({ name: o?.name, rest }); prevCostume(S, rest, o); }
  if (words.includes('nocontact')) S.root.traverse(m => { if (m.geometry?.type === 'CircleGeometry') m.visible = false; });
  const k = words.find(w => w.startsWith('scale:')); if (k) S.root.scale.multiplyScalar(Number(k.split(':')[1]));
  const body = S.parts.torso.parent;
  if (words.includes('holster')) {
    const g = new THREE.Group(); g.name = 'film-holster';
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: 0x222222 })); gun.name = 'film-gun';
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: 0x5a3a1a })), gun); g.position.set(0.17, -0.3, 0); body.add(g);
  }
  if (words.includes('star')) { const star = new THREE.Mesh(new THREE.CircleGeometry(0.03, 5), new THREE.MeshBasicMaterial({ color: 0xd4af37 })); star.name = 'film-star'; star.position.set(-0.06, 0.12, 0.13); body.add(star); }
};
