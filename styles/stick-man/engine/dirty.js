// What an edit of film.json changed, as a list of dirty nodes (the studio's live edit: studio.html, studio/people.js).
// diffFilm(old, new) -> [{ act, node, kind }]. An act is a graph of nodes, each built from its own part of the film.json act:
//   light            the act's light, grade and haze: kind 'info' (the act's lights and fog are written in place, nothing is rebuilt)
//   camera           the studio's camera edits: kind 'info' (swapCamera in studio.html; the engine ignores it)
//   cast:<name>      a person's figure (spec, glasses, costume): kind 'resync' (that figure is built again, then the act is compiled)
//   acting:<name>    a person's keys, place or posture, their cast entry otherwise: kind 'resync' (the act is compiled again, figures kept)
//   thing:<id>       a thing of the act (things.<id>): kind 'resync' (that effect object is built again, then the act is compiled)
//   fx:<id>          an effect of the act (effects.<id>): the same
//   beats            the act's beats: kind 'resync' (the act is compiled again)
//   set              the act's place: kind 'resync' (the set and everything standing on it: the whole act is built again)
//   act              anything else of the act that the engine reads (look, haze make, style, frames...): the whole act is built again
//   film             anything outside the acts (storyboard, voice, modules, people, act count): the page must reload
// 'resync' nodes are rebuilt; 'info' nodes are updated in place. A node of an act that is not built yet needs nothing: it is built
// from the new film.json when its turn comes.
export const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
const eq = (a, b) => canon(a ?? null) === canon(b ?? null);
const FIGURE = ['spec', 'glasses', 'costume'];   // the fields of a cast entry that castFigure reads (engine/play.js)
const LIGHT = ['light', 'grade', 'haze'], PEOPLE = ['cast', 'anim'];
const HANDLED = new Set(['place', 'light', 'people', 'things', 'effects', 'camera', 'words', 'beats', 'lightBase', 'lightEdit']);   // lightBase / lightEdit: the studio's own notes on how light was written

const noEdit = c => { if (!c) return null; const { edit, ...r } = c; return r; };
function same(a, b, keys) { return keys.every(k => eq(a?.[k], b?.[k])); }
const others = (a, b, skip) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => !skip.includes(k) && !eq(a?.[k], b?.[k]));

export function diffFilm(a, b) {
  const rest = F => { const { acts, ...r } = F; return r; };
  if (a.acts.length !== b.acts.length || !eq(rest(a), rest(b))) return [{ act: -1, node: 'film', kind: 'resync' }];
  const out = [];
  b.acts.forEach((N, i) => {
    const A = a.acts[i], add = (node, kind = 'resync') => out.push({ act: i, node, kind });
    const keys = [...new Set([...Object.keys(A), ...Object.keys(N)])];
    if (keys.some(k => !HANDLED.has(k) && !eq(A[k], N[k]))) return add('act');
    if (!eq(A.words, N.words)) return add('film');
    if (!eq(noEdit(A.camera), noEdit(N.camera))) return add('act');   // a camera that is not the studio's edit: the page's camera path (swapCamera) does not cover it
    if (!eq(A.camera?.edit, N.camera?.edit)) add('camera', 'info');
    if (!eq(A.place, N.place)) return add('set');
    // light: the light, grade and haze are in place; look and the make entries (a sky, a production look) are built with the act
    if (others(A.light, N.light, LIGHT).length) return add('act');
    if (LIGHT.some(k => !eq(A.light?.[k], N.light?.[k]))) add('light', 'info');
    // people: a cast entry's figure fields rebuild its figure; the rest of the entry and its keys compile again; the other keys are built with the act
    if (others(A.people, N.people, PEOPLE).length) return add('act');
    const names = [...new Set([...Object.keys(A.people?.cast || {}), ...Object.keys(N.people?.cast || {})])];
    for (const n of names) {
      const x = A.people?.cast?.[n], y = N.people?.cast?.[n];
      if (!x || !y || !same(x, y, FIGURE)) { if (!eq(x, y)) add(`cast:${n}`); }
      else if (!eq(x, y) || !eq(A.people?.anim?.[n], N.people?.anim?.[n])) add(`acting:${n}`);
    }
    for (const n of Object.keys(N.people?.anim || {})) if (!names.includes(n) && !eq(A.people?.anim?.[n], N.people?.anim?.[n])) add(`acting:${n}`);
    for (const n of Object.keys(A.people?.anim || {})) if (!names.includes(n) && !(n in (N.people?.anim || {}))) add(`acting:${n}`);
    for (const [tab, tag] of [['things', 'thing'], ['effects', 'fx']])
      for (const id of new Set([...Object.keys(A[tab] || {}), ...Object.keys(N[tab] || {})])) if (!eq(A[tab]?.[id], N[tab]?.[id])) add(`${tag}:${id}`);
    if (!eq(A.beats, N.beats)) add('beats');
  });
  return out;
}

const STANDALONE_FX = new Set(['dust', 'smoke']);
const isFire = (b, names) => b?.do === 'fire' && names.includes(b.who);
export function fxOnlyNames(a, b, ds) {
  const names = [];
  for (const d of ds) {
    if (d.node === 'beats') continue;
    const m = /^fx:(.+)$/.exec(d.node); if (!m) return null;
    const x = a.effects?.[m[1]], y = b.effects?.[m[1]];
    if ([x, y].some(o => o && !STANDALONE_FX.has(o.kind))) return null;
    names.push(m[1]);
  }
  if (!names.length) return null;
  const rest = A => (A.beats || []).filter(o => !isFire(o, names));
  return eq(rest(a), rest(b)) ? names : null;
}
