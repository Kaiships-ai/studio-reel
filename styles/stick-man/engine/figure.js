// A stick-man figure built from a Look (engine/figure/look.js) and a catalog (kit/cast/catalog.js), and changed in place.
//   const fig = createFigure(look, CATALOG)          fig.root goes in the scene; fig.S is the bare figure (bareStick) inside it (a
//                                                     figure-cost apply builds a new one: read fig.S again after apply, never keep it)
//   fig.apply({ parts: { hair: { params: { style: 'afro' } } } })   -> { ok, look, plan, ms, retired? } (ok false: error, field, allowed)
//   fig.dispose()
// apply takes a JSON merge patch and never throws. It is a transaction: it plans (the patch parsed and checked, the work from
// what changed), builds the next state off the figure (a dress plan stages the hair slots again on shapes from the part
// cache, a figure plan builds a new fig.S with its costume; a live plan builds nothing: a slider's colour or size is changed
// on the figure as it is, at commit), then commits it in one swap. The swap moves references only (cast.js S.swapHair, or
// the new fig.S in the old one's place), so nothing can stop it half way; what it replaced is retired after it: the old
// objects disposed, the old shapes' counts let go (a throw there is returned as `retired`, ok true: the new Look stands).
// Any failure before the swap, whatever is thrown, disposes what was built, lets go of what was taken from the cache, and
// returns ok false with the figure and its Look as they were (test/unit/stick-look-swap.test.mjs throws at every call).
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
import { bareStick, disposeTree, reparent } from './cast.js';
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
  // the swap: references only (no part, no cache count, no dispose), so it cannot stop half way; the figure's own state
  // (S, worn, look) changes after S.swapHair has returned. It hands back what it replaced, retired after the swap stands:
  // the old hair or figure disposed (retire), the old shapes' counts let go, each whatever the other throws
  function commit(look2, p, hair, b) {
    if (p.cost === 'live') { look = look2; return []; }
    const keys = worn.keys;
    let old;
    if (b.hair) old = { hair: S.swapHair(b.hair) };
    else {
      const back = carry(S, b.S), kids = [...root.children];
      try { root.remove(S.root, group); root.add(b.S.root, b.group); } catch (e) {
        // each step on its own and by reparent (cast.js), so a root.add or remove that throws again cannot stop it
        quietly(back);
        for (const o of [b.S.root, b.group]) quietly(() => { if (o.parent === root) reparent(o, null); });
        kids.forEach((o, i) => quietly(() => reparent(o, root, i)));
        throw e;
      }
      old = { S, group }; ({ S, group } = b);
    }
    worn = hair; look = look2;
    return [() => (old.hair ? disposeTree(old.hair) : retire(() => dropBuilt(old))), ...keys.map(k => () => cache.release(k))];
  }
  // what a refused apply built or took, given back; each part on its own, so a throw in one never keeps the others (the
  // apply already failed: the first error is the one reported)
  function undo(built, hair) {
    if (built?.hair) quietly(() => disposeTree(built.hair.group));
    else if (built?.S) quietly(() => dropBuilt(built));
    for (const k of hair?.keys ?? []) quietly(() => cache.release(k));
  }

  return {
    root, cat,
    get S() { return S; },
    get group() { return group; },
    get look() { return look; },
    apply(patch) {
      const t0 = performance.now(), ms = () => Math.round((performance.now() - t0) * 10) / 10;
      let p = null, hair = null, built = null, look2, lived = false, retiring;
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
        retiring = commit(look2, p, hair, built);
      } catch (e) {
        if (lived) quietly(() => live(look2, look, p.steps));   // best effort: the step that threw may throw again
        undo(built, hair);
        return { ok: false, error: errorText(e), ...(e instanceof LookError && { field: e.field, allowed: e.allowed }), look, plan: p, ms: ms() };
      }
      // the new Look stands: a throw now only keeps an old object or count, reported as retired
      let retired;
      for (const f of retiring) try { f(); } catch (e) { retired ??= errorText(e); }
      return { ok: true, look, plan: p, ms: ms(), ...(retired && { retired }) };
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
// All or nothing for the old figure: a throw while its props move puts them back where they were (the new figure is
// dropped by the caller); it returns what puts them back, for a throw after it
function carry(from, to) {
  const a = from.root, b = to.root, moved = [];
  const back = () => { for (const [o, p, i] of moved.reverse()) reparent(o, p, i); moved.length = 0; };
  try {
    b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.visible = a.visible;   // its scale is the new spec's own
    for (const k of CARRY) if (k in from) to[k] = from[k];
    for (const [id, o] of Object.entries(from.props)) { if (o.parent) moved.push([o, o.parent, o.parent.children.indexOf(o)]); b.add(o); to.props[id] = o; }
    b.updateMatrixWorld(true);
  } catch (e) { back(); throw e; }
  return back;
}

const release = (cache, keys) => { for (const k of keys) cache.release(k); };
const quietly = f => { try { f(); } catch { /* cleanup after a failure already reported */ } };
// a thrown value as text, whatever was thrown (an Error, a string, undefined, an object with no toString)
const errorText = e => { if (typeof e?.message === 'string') return e.message; try { return `threw ${String(e)}`; } catch { return 'threw a value with no text'; } };
