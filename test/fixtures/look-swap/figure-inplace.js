// engine/figure.js as it was at a4eb4e01, before the swap (PR8): its commit wore the new hair in place (S.wearHair disposes
// the old hair as it goes) and its catch could throw. stick-look-swap.test.mjs runs its fault sweep on this copy as the control.
// A stick-man figure built from a Look (engine/figure/look.js) and a catalog (kit/cast/catalog.js), and changed in place.
//   const fig = createFigure(look, CATALOG)          fig.root goes in the scene; fig.S is the bare figure (bareStick) inside it (a
//                                                     figure-cost apply builds a new one: read fig.S again after apply, never keep it)
//   fig.apply({ parts: { hair: { params: { style: 'afro' } } } })   -> { ok, look, plan, ms } (ok false: error, field, allowed)
//   fig.dispose()
// apply takes a JSON merge patch and never throws. It is a transaction: it plans (the patch parsed and checked, the work from
// what changed), builds the next state off the figure (a dress plan stages the hair slots again on shapes from the part
// cache, a figure plan builds a new fig.S with its costume; a live plan builds nothing: a slider's colour or size is changed
// on the figure as it is, at commit), then commits it in one swap. Only the commit touches the live
// figure and the cache's counts: it lets go of the old shapes and disposes the old objects. Any failure before it disposes
// what was built, lets go of what was taken from the cache, and returns ok false with the figure and its Look as they were.
// The same patch again plans nothing. The next pose places the change (S.pose2), as it would a fresh build; a new fig.S takes
// over what the old one was doing (CARRY: its place, the set's solids, its held props, its last face). The outfit slots are
// put on by the catalog's dressers in their fixed order (figure/outfit.js), on the new build before any pose: an outfit
// change builds the figure again, as nothing worn can be taken off a figure. The catalog's check (cat.check)
// refuses a Look as person() refuses its spec (kit/film.js) for the pairs the fits table measures, on create and on apply.
// onStage(name), when given, is called as each stage starts: parse, check, shape, dress, costume, commit. retire(dispose), when
// given, takes the disposal of what a commit replaced, to run it when the host has drawn the new figure: until then the old
// figure's materials hold their GL programs, which the new figure's reuse instead of compiling 5 to 7 again (three.js drops a
// program when the last material on it is disposed). It runs at once by default.
import * as THREE from 'three';
import { bareStick, disposeTree } from './cast.js';
import { LookError, mergeLook, parseLook } from './figure/look.js';
import { plan } from './figure/plan.js';
import { CACHE } from './figure/cache.js';
import { stickSpec } from './figure/derived.js';
import { dressWords, outfitOf } from './figure/outfit.js';

const OPAQUE = 'this Look came from closures no part describes: it can be read, not built';

export function createFigure(raw, cat, { cache = CACHE, onStage, retire = dispose => dispose() } = {}) {
  const stage = name => onStage?.(name);
  let look = parseLook(raw, cat);
  if (look.opaque) throw new LookError('opaque', OPAQUE);
  cat.check?.(look);
  const root = new THREE.Group(); root.name = 'figure';
  let worn = hairOf(look, cat, cache), S, group;
  try { ({ S, group } = build(look, worn.fns, cat, stage)); } catch (e) { release(cache, worn.keys); throw e; }
  root.add(S.root, group);

  function buildNext(p, look2, hair) {
    if (p.cost === 'dress') { stage('dress'); return { hair: S.stageHair(hair.fns) }; }
    return build(look2, hair.fns, cat, stage);
  }
  const drop = b => { if (b?.hair) S.dropHair(b.hair); else if (b?.S) dropBuilt(b); };
  // the live steps of a plan, from one Look to another, on the figure as it is: the body's fields, and a slot's part through
  // its update on what it put in the hair group, its builder (S.spec.hair) taking the new params. The hair it wears and its
  // cache hold stay. Run back from `to` to `from` when a step throws, so the figure is left as it was
  function live(from, to, steps) {
    const body = steps.find(s => s.slot === 'body' && s.cost === 'live');
    if (body) S.setBody(Object.fromEntries(body.keys.map(k => [k, to.body[k] ?? null])));
    if (steps.some(s => s.slot !== 'body' && s.cost === 'live') && steps.every(s => s.cost === 'live')) for (const st of steps) if (st.slot !== 'body') {
      const ref = to.parts[st.slot], P = cat.parts[ref.part], d = S.parts.hair.children.find(o => o.userData.slot === st.slot), fn = worn.fns.find(f => f.slot === st.slot);
      if (!d || !fn) throw new Error(`parts.${st.slot}: nothing on the head to update`);
      P.update(d, ref.params, st.keys); Object.assign(fn, { params: ref.params, ...P.tag?.(ref.params) });
    }
  }
  function commit(look2, p, hair, b) {
    if (p.cost === 'live') { look = look2; return; }
    if (b.hair) S.wearHair(b.hair);
    else { const old = { S, group }; carry(S, b.S); root.remove(S.root, group); retire(() => dropBuilt(old)); root.add(b.S.root, b.group); ({ S, group } = b); }
    release(cache, worn.keys); worn = hair; look = look2;
  }

  return {
    root, cat,
    get S() { return S; },
    get group() { return group; },
    get look() { return look; },
    apply(patch) {
      const t0 = performance.now(), ms = () => Math.round((performance.now() - t0) * 10) / 10;
      let p = null, hair = null, built = null, look2, lived = false;
      try {
        stage('parse'); look2 = parseLook(mergeLook(look, patch), cat);
        if (look2.opaque) throw new LookError('opaque', OPAQUE);
        stage('check'); cat.check?.(look2);
        p = plan(look, look2, cat);
        if (p.cost === 'stage') throw new LookError(p.steps.map(s => `parts.${s.slot}`).join(', '), 'a stage change rebuilds every figure on the stage: apply changes one figure');
        if (!p.steps.length) return { ok: true, look, plan: p, ms: ms() };
        if (p.cost !== 'live') { stage('shape'); hair = hairOf(look2, cat, cache); built = buildNext(p, look2, hair); }
        stage('commit');
        if (p.cost === 'live' || p.cost === 'dress') { lived = true; live(look, look2, p.steps); }
      } catch (e) {
        if (lived) try { live(look2, look, p.steps); } catch { /* best effort: the step that threw may throw again */ }
        drop(built); if (hair) release(cache, hair.keys);
        return { ok: false, error: e?.message ?? String(e), ...(e instanceof LookError && { field: e.field, allowed: e.allowed }), look, plan: p, ms: ms() };
      }
      commit(look2, p, hair, built);
      return { ok: true, look, plan: p, ms: ms() };
    },
    dispose() { root.removeFromParent(); dropBuilt({ S, group }); release(cache, worn.keys); worn = { fns: [], keys: [] }; },
  };
}

// the slots a Look wears on the head (every part but an outfit layer), in slot order: the hair group's children, one each
const headSlots = (look, cat) => cat.slots.filter(slot => { const ref = look.parts[slot]; return ref && !cat.parts[ref.part].wear; });

// the head's builders for a Look's slots, in slot order (cast.js stageHair calls each once), tagged as today's factories are;
// a part with a shape takes it from the cache and holds it until the figure lets it go
function hairOf(look, cat, cache) {
  const fns = [], keys = [];
  try {
    for (const slot of headSlots(look, cat)) {
      const ref = look.parts[slot], P = cat.parts[ref.part];
      let shape = null;
      if (P.shape) { const got = cache.acquire(P, ref.params); keys.push(got.key); shape = got.shape; }
      const make = Object.assign(() => { const d = P.shape ? P.dress(shape, make.params) : P.build(make.params); if (d) d.userData.slot = slot; return d; }, { slot, part: P.name, params: ref.params, ...P.tag?.(ref.params) });
      fns.push(make);
    }
  } catch (e) { release(cache, keys); throw e; }
  return { fns, keys };
}

// a figure and the group of its loose pieces (a costume hat's flying twin, costume.js flyOff), in the figure's own frame; a
// costume that throws takes both down with it, so a failed build leaves nothing behind
function build(look, hair, cat, stage) {
  stage('dress');
  const S = bareStick(stickSpec(look, hair)), group = new THREE.Group(), worn = outfitOf(look, cat);
  try {
    if (worn.length) { stage('costume'); dressWords(S, worn.map(w => w.item), cat, { group }); }
  } catch (e) { dropBuilt({ S, group }); throw e; }
  return { S, group };
}
function dropBuilt({ S, group }) { disposeTree(S.root); disposeTree(group); group.clear(); }

// what a figure is doing that its Look does not say, handed to the figure built in its place: where it stands and faces, the
// set's solids its hands and props stop on (play.js), its marks and hands, its held props (moved over, never rebuilt) and
// what its last face drew
const CARRY = ['yaw', 'obstacles', 'rest', 'xmarks', 'hand', 'carryKg', 'propState', 'faceRoll', 'faceStats', 'faceVis', 'faceSlide', 'facePlate'];
function carry(from, to) {
  const a = from.root, b = to.root;
  b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.visible = a.visible;   // its scale is the new spec's own
  for (const k of CARRY) if (k in from) to[k] = from[k];
  for (const [id, o] of Object.entries(from.props)) { b.add(o); to.props[id] = o; }
  b.updateMatrixWorld(true);
}

const release = (cache, keys) => { for (const k of keys) cache.release(k); };
