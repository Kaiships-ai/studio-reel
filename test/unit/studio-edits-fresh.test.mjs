// The studio frame after an edit equals a fresh open: a Place edit names its builder (setModule), and the frame cache never
// shows the decoded picture of a frame that put() has just replaced.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { applyWorld } = await import('../../styles/stick-man/studio/world.js');

test('a Place edit on an oneworld.js act sets the worlds.js builder and drops the spots', () => {
  const F = { acts: [{ frames: [0, 9], place: { set: 'world-one', setModule: '/styles/stick-man/kit/sets/oneworld.js', setOpts: { sky: 'city', spots: [{ world: 'city', x: 0 }] } } }] };
  applyWorld(F, { kind: 'place', act: 0, place: { world: 'home' } });
  assert.equal(F.acts[0].place.setModule, '/styles/stick-man/kit/sets/worlds.js');
  assert.deepEqual(F.acts[0].place.setOpts, { world: 'home' });
  assert.equal(F.acts[0].place.set, 'world-home');
});

test('a frame replaced by put() drops its decoded picture and an older decode in flight', async () => {
  const store = new Map(), closed = [];
  const hostCanvas = { style: {}, getContext: () => ({ drawImage() {} }), toBlob: cb => cb(new Blob(['x'])) };
  globalThis.location = { href: 'http://x/' };
  globalThis.document = { createElement: () => ({ ...hostCanvas, style: {} }) };
  globalThis.crypto ??= (await import('node:crypto')).webcrypto;
  globalThis.caches = { open: async () => ({
    keys: async () => [...store.keys()].map(url => ({ url })), delete: async u => { for (const k of [...store.keys()]) if (k.startsWith(typeof u === 'string' ? u.split('?')[0] : '')) store.delete(k); },
    put: async (u, r) => { store.set(u, r); }, match: async u => { const r = store.get(u); return r && { blob: async () => new Blob(['x']) }; } }) };
  let n = 0, release;
  globalThis.createImageBitmap = async () => { const id = ++n; if (id === 1) await new Promise(r => (release = r)); return { id, close: () => closed.push(id) }; };
  const { openFrameCache } = await import('../../styles/stick-man/engine/framecache.js');
  const fj = { acts: [{ frames: [0, 5], camera: { edit: 1 } }] }, host = { appendChild() {} };
  const c = await openFrameCache({ key: 'k', fj, F1: 5, host, w: 2, h: 2 });
  await c.put(1, {}, {}); await c.markComplete();
  const old = c.wish(1);                       // decode #1 starts, held
  await new Promise(r => setTimeout(r, 0));
  fj.acts[0].camera.edit = 2;                  // an edit: the frame is drawn again under the new signature
  await c.put(1, {}, {});
  release(); await new Promise(r => setTimeout(r, 5));
  assert.ok(closed.includes(1), 'the decode started before the put is closed, not kept');
  assert.equal(c.show(1), false, 'no decoded picture of the old frame is shown');
});
