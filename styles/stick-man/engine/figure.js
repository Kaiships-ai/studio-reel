// A stick-man figure built from a Look (engine/figure/look.js) and a catalog (kit/cast/catalog.js), and changed in place.
//   const fig = createFigure(look, CATALOG)          fig.root goes in the scene; fig.S is the makeStick figure inside it (a
//                                                     figure-cost apply builds a new one: read fig.S again after apply, never keep it)
//   fig.apply({ parts: { hair: { params: { style: 'afro' } } } })   -> { ok, look, plan, ms } (ok false: error, field, allowed)
//   fig.dispose()
// apply takes a JSON merge patch. It is atomic (a patch that does not parse, or a part that throws, leaves the figure and
// its Look as they were) and idempotent (the same patch again plans nothing). A dress plan wears the hair slots again
// (shapes from the part cache), a figure plan builds fig.S again; the next pose places the change (S.pose2), as it would
// a fresh build, and carries over what the old one was doing (CARRY: its place, the set's solids, its held props, its last
// face). The body's costume list is put on as play.js puts a cast's on (HOOKS.costume: a costume module loaded). The
// catalog's check (cat.check) refuses a Look as person() refuses its spec (kit/film.js), on create and on apply.
import * as THREE from 'three';
import { makeStick, SHARED } from './cast.js';
import { HOOKS } from './play.js';
import { LookError, mergeLook, parseLook } from './figure/look.js';
import { plan } from './figure/plan.js';
import { CACHE } from './figure/cache.js';
import { stickSpec } from './figure/derived.js';

export function createFigure(raw, cat, { cache = CACHE } = {}) {
  let look = parseLook(raw, cat);
  if (look.opaque) throw new LookError('opaque', 'this Look came from closures no part describes: it can be read, not built');
  cat.check?.(look);
  const root = new THREE.Group(); root.name = 'figure';
  let worn = hairOf(look, cat, cache), S, group;
  try { ({ S, group } = build(look, worn.fns)); } catch (e) { release(cache, worn.keys); throw e; }
  root.add(S.root, group);
  const fig = {
    root, cat,
    get S() { return S; },
    get group() { return group; },
    get look() { return look; },
    apply(patch) {
      const t0 = performance.now(), ms = () => Math.round((performance.now() - t0) * 10) / 10;
      let next;
      try { next = parseLook(mergeLook(look, patch), cat); cat.check?.(next); } catch (e) { if (!(e instanceof LookError)) throw e; return { ok: false, error: e.message, field: e.field, allowed: e.allowed, look, plan: null, ms: ms() }; }
      const p = plan(look, next, cat);
      if (!p.steps.length) return { ok: true, look, plan: p, ms: ms() };
      let hair;
      try {
        hair = hairOf(next, cat, cache);
        if (p.cost === 'figure' || p.cost === 'stage') {
          const b = build(next, hair.fns);
          carry(S, b.S); root.remove(S.root, group); disposeFigure(S.root); disposeFigure(group); root.add(b.S.root, b.group); ({ S, group } = b);
        } else S.bakeHair(hair.fns);
      } catch (e) {
        if (hair) release(cache, hair.keys);
        return { ok: false, error: e.message, look, plan: p, ms: ms() };
      }
      release(cache, worn.keys); worn = hair; look = next;
      return { ok: true, look, plan: p, ms: ms() };
    },
    dispose() { root.removeFromParent(); disposeFigure(S.root); disposeFigure(group); group.clear(); release(cache, worn.keys); worn = { fns: [], keys: [] }; },
  };
  return fig;
}

// the head's builders for a Look's slots, in slot order (cast.js bakeHair calls each once), tagged as today's factories are;
// a part with a shape takes it from the cache and holds it until the figure lets it go
function hairOf(look, cat, cache) {
  const fns = [], keys = [];
  try {
    for (const slot of cat.slots) {
      const ref = look.parts[slot]; if (!ref) continue;
      const P = cat.parts[ref.part], p = ref.params;
      let make = () => P.build(p);
      if (P.shape) { const { key, shape } = cache.acquire(P, p); keys.push(key); make = () => P.dress(shape, p); }
      fns.push(Object.assign(make, { part: P.name, params: p, ...P.tag?.(p) }));
    }
  } catch (e) { release(cache, keys); throw e; }
  return { fns, keys };
}

// a figure and the group of its loose pieces (a costume hat's flying twin, costume.js flyOff), in the figure's own frame; a
// costume that throws takes both down with it, so a failed build leaves nothing behind
function build(look, hair) {
  const S = makeStick(stickSpec(look, hair)), group = new THREE.Group(), costume = look.body.costume;
  try {
    if (costume?.length) {
      if (!HOOKS.costume) throw new LookError('body.costume', 'a costume needs kit/cast/costume.js loaded');
      HOOKS.costume(S, costume, { group });
    }
  } catch (e) { disposeFigure(S.root); disposeFigure(group); group.clear(); throw e; }
  return { S, group };
}

// what a figure is doing that its Look does not say, handed to the figure built in its place: where it stands and faces, the
// set's solids its hands and props stop on (play.js), its marks and hands, its held props (moved over, never rebuilt) and
// what its last face drew
const CARRY = ['yaw', 'obstacles', 'rest', 'xmarks', 'hand', 'carryKg', 'propState', 'faceRoll', 'faceStats', 'faceVis', 'faceSlide', 'facePlate'];
function carry(from, to) {
  const a = from.root, b = to.root;
  b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); b.visible = a.visible;
  for (const k of CARRY) if (k in from) to[k] = from[k];
  for (const [id, o] of Object.entries(from.props)) { b.add(o); to.props[id] = o; }
  b.updateMatrixWorld(true);
}

const release = (cache, keys) => { for (const k of keys) cache.release(k); };
const KEEP = new Set(Object.values(SHARED).filter(v => v.isMaterial));
function disposeFigure(top) {
  top.traverse(o => {
    if (!o.geometry?.userData.cached) o.geometry?.dispose();
    for (const m of [o.material].flat()) if (m && !KEEP.has(m)) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
}
