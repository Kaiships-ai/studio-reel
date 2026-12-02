// Shared fixture for the station 5 tests (stick-stations-accept, stick-stations-probes): a film folder in a temp dir with
// a spec sheet for a gold chalice, a 20 cm box glTF, a CC0 licence row naming its sha256, a style frame, a dailies still,
// a reference frame and right-object reads (judge.mjs checklist) from distinct judges bound to both by sha256. Not a test file itself.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
const { specOf } = await import('../../styles/stick-man/stations/spec.mjs');

export const sha = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
// a real PNG, w x h, one grey (seed changes the grey, so two frames differ)
export function png(file, w = 72, h = 128, seed = 128) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 0;
  const raw = Buffer.alloc((w + 1) * h, seed); for (let y = 0; y < h; y++) raw[y * (w + 1)] = 0;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
// a box glTF, h metres tall, 2w wide (x) and 2d deep (z), 12 triangles, its buffer inline
export function box(file, h, w = 0.08, d = w) {
  const p = new Float32Array([-w, 0, -d, w, 0, -d, w, h, -d, -w, h, -d, -w, 0, d, w, 0, d, w, h, d, -w, h, d]);
  const ix = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2]);
  const buf = Buffer.concat([Buffer.from(p.buffer), Buffer.from(ix.buffer)]);
  fs.writeFileSync(file, JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: buf.length, uri: `data:application/octet-stream;base64,${buf.toString('base64')}` }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 96, byteLength: 72 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [-w, 0, -d], max: [w, h, d] }, { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' }] }));
}
export function setup() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stations-accept-'));
  for (const s of ['specs', 'refs', 'cc0/goblet', 'dailies', 'accepted']) fs.mkdirSync(path.join(d, s), { recursive: true });
  png(path.join(d, 'refs/S2_m.jpg'), 72, 128, 90); png(path.join(d, 'frame.png'), 72, 128, 140); png(path.join(d, 'dailies/still-0.png'), 72, 128, 150);
  const asset = path.join(d, 'cc0/goblet/goblet.gltf'); box(asset, 0.2);
  const lic = rows => fs.writeFileSync(path.join(d, 'cc0/LICENSES.json'), JSON.stringify({ items: rows }));
  lic([{ id: 'goblet', sha256: sha(asset), licence: 'CC0 1.0', source_url: 'https://example.invalid/goblet' }]);
  const line = { id: 'M01-goblet', cat: 'prop', name: 'gold chalice', key: 'goblet', status: 'missing', reason: 'nothing', shots: ['S2'], detail: ['on the arm'], hero: false };
  const ctx = { filmDir: d, era: 'period', storyboard: { shots: [{ id: 'S2', size: 'MCU', light: 'soft frontal', cast: ['king (red robe)'], panels: ['shots/S2_m.jpg'] }] },
    bible: { place: 'A kingdom. Everything is drawn as a clean 2D cartoon painting.', rules: 'Rules: gold.', palette: [{ where: 'Hall (S2)', shots: ['S2'], colours: ['#574235'] }] } };
  const spec = specOf(line, ctx), sf = path.join(d, 'specs/M01-goblet.json'); fs.writeFileSync(sf, JSON.stringify(spec));
  const frame = path.join(d, 'frame.png'), ref = path.join(d, 'refs/S2_m.jpg');
  // checklist reads from distinct judges, each naming the frame and the reference it saw: an entry is 'yes' (every answer
  // yes) or { question: answer } over all yes; o overrides fields of every read
  const yes = { object: 'yes', colour: 'yes', pattern: 'yes', size: 'yes', era: 'yes' }, evidence = Object.fromEntries(Object.keys(yes).map(q => [q, `what the judge saw for ${q}`]));
  const reads = (s, o = {}) => { const f = path.join(d, `reads-${Math.random().toString(36).slice(2, 9)}.json`);
    fs.writeFileSync(f, JSON.stringify({ reads: s.map((a, i) => ({ judge: `j${i + 1}`, answers: a === 'yes' ? yes : { ...yes, ...a }, evidence, frameSha256: sha(frame), refSha256: sha(ref), ...o })) })); return f; };
  return { d, spec, sf, reads, lic, pantry: path.join(d, 'pantry.json'), store: path.join(d, 'accepted'), asset, frame, ref, dailies: path.join(d, 'dailies') };
}
