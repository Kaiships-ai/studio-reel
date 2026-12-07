// The key of a picture the studio keeps on the server (films/<name>/.studio/pics/<key>.jpg): `<sig>-<frame>`. The sig is a short
// hash of what decides that frame's picture: the acts whose window (+- 16 f for a dissolve) holds it, as film.json has them (camera
// edits, place, light, people, effects), the frame rate and the caption settings, and `build`: the code and film assets that draw it
// (the studio server's /api/tag, tools/run/studio.mjs buildTag). A film edited in any of those, or drawn by other code, has another key, so
// a picture drawn from the old one is never found. No browser API here: the poster script, the page and the unit test share it.
const DISSOLVE = 16;
const h53 = s => { let a = 0xdeadbeef, b = 0x41c6ce57;   // cyrb53, two 32-bit lanes kept as 53 bits
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
export const picSig = (fj, f, build = '') => h53(JSON.stringify([fj.acts.map((a, i) => a.frames[0] - DISSOLVE <= f && f <= a.frames[1] + DISSOLVE ? [i, a] : 0), fj.acts[0]?.fps || 30, fj.acts[0]?.words?.captions || 0, build]));
export const picKey = (fj, f, build = '') => `${picSig(fj, f, build)}-${f}`;
// a picture drawn before the fill passed its frame (not exact; it does not show at card size) is kept under this key, and replaced under its own
export const roughKey = key => key.replace('-', 'x-');
export const momentFrame = (f0, f1) => Math.min(f1 - 1, f0 + Math.min(60, Math.floor((f1 - f0) / 2)));
export const restamp = (fj, pics, build = '') => pics.filter(p => { const k = picKey(fj, p.f, build); if (k === p.key) return false; p.key = k; p.on = p.exact = p.rough = false; return true; });
export const picPlan = (pics, { m0, a0, actAt, scope = null }) => pics.filter(p => !p.exact && (!p.on || p.rough) && (!scope || scope.has(p)))
  .sort((x, y) => (x.m === m0 ? 0 : 1) - (y.m === m0 ? 0 : 1) || (actAt(x.f) === a0 ? 0 : 1) - (actAt(y.f) === a0 ? 0 : 1) || x.f - y.f);
