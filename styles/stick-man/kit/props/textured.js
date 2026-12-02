// Textured props (P1q A/B, the one-line drafts' `tex` layer, opt-in): Poly Haven CC0 models that keep their photo base colour
// (assets/props-tex/, tools/run/import_props_tex.py), standing in for the flat catalog props (`office/desk`), the dress.js
// pieces (`piece:rock`) and the clutter.js small things (`c:box`) each names in its list row (`stands_for`). Only
// kit/sets/worlds.js and kit/sets/clutter.js read it, and only with `tex: true` in a worlds set's options.
//   const T = await texKit(stage);  T.has('office/desk');  T.place('office/desk', [x, y, z], deg, { h })  -> group | null
//   T.place('c:box', at, deg, { s })   // a piece or small thing: its NOMINAL_H x s
// Size: the model is scaled to the height of what it replaces (h, in metres: the flat prop's height x its scale, the piece's
// or small thing's nominal height x its s), never past 2x or under 0.4x its own real size (a stand-in that would need more
// keeps the flat one: place returns null), unless its row is scale_free (a rock reads at any size).
import { glbKit } from '#kit/sets/glb.js';
import MAN from '../../assets/props-tex/manifest.json' with { type: 'json' };

// nominal heights (m) of the dress.js pieces and clutter.js small things a textured model stands in for
export const NOMINAL_H = { 'piece:shelf': 1.8, 'piece:crates': 0.7, 'piece:crate': 0.5, 'piece:barrel': 0.9, 'piece:tyres': 0.6, 'piece:rock': 0.5, 'piece:pot': 0.45,
  'piece:hydrant': 0.8, 'piece:mailbox': 1.1, 'piece:newsbox': 1.1, 'piece:cafetable': 0.75, 'piece:picnic': 0.75, 'piece:bin': 0.8, 'piece:bench': 0.85,
  'c:cabinet': 1.0, 'c:box': 0.36, 'c:boxes': 0.6, 'c:bin': 0.55, 'c:barrelR': 0.9, 'c:tyre': 0.6, 'c:stone': 0.18, 'c:stump': 0.3,
  'c:log': 0.16, 'c:vase': 0.6, 'c:pot': 0.4, 'c:plantS': 0.33 };

const SWAP = {};
for (const [slug, v] of Object.entries(MAN.props)) for (const n of v.stands_for) SWAP[n] = slug;

export async function texKit(stage) {
  const g = glbKit(stage, 'props-tex', []), slugs = [...new Set(Object.values(SWAP))];
  await g.load(slugs);
  return {
    has: n => !!SWAP[n],
    place(n, at, deg = 0, { h, s = 1 } = {}) {
      const slug = SWAP[n]; if (!slug) return null;
      if (h == null) h = NOMINAL_H[n] * s;
      const real = MAN.props[slug].size[2], k = h / real;
      if (!MAN.props[slug].scale_free && !(k >= 0.4 && k <= 2)) return null;
      return g.place(slug, [at[0], at[1], at[2] || 0], deg, { scale: k, solid: false });
    },
  };
}
