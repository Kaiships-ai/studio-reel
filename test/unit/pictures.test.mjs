// The words-have-pictures gate's dark / light measure on the promised light sources (lib/pictures.mjs srcDiscs, litShare discs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../../styles/stick-man/tools/gates/pictures.mjs';
import { litShare, srcDiscs } from '../../styles/stick-man/tools/gates/lib/pictures.mjs';

const W = 135, H = 240, WARM = [255, 200, 120];
const row = { camera: { pos: [0, -10, 1.5], target: [0, 0, 1.5], fov: 40 }, px: [1080, 1920], actors: {} };
// a frame: a warm lit wall over the top `wall` rows, and a warm lamp disc (radius 20 px) round the frame centre when `lamp`
function frame(wall, lamp) {
  const px = Buffer.alloc(W * H * 3, 10);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (y < wall || (lamp && (x + 0.5 - 67.5) ** 2 + (y + 0.5 - 120) ** 2 <= 400)) WARM.forEach((v, k) => { px[3 * (y * W + x) + k] = v; });
  return px;
}
const scene = () => { const rowAt = {}, pix = {};   // the lamp goes out at f 10 while the wall gets a little more light
  for (let f = 0; f <= 30; f++) { rowAt[f] = row; pix[f] = f < 10 ? frame(60, true) : frame(70, false); }
  return { rowAt, pix };
};

test('pictures dark: a small lamp going out beside a big warm wall that stays lit falls >= 0.5 on the lamp, not on the whole frame', () => {
  const { rowAt, pix } = scene(), p = { line: 'L05', kind: 'dark', word: 'out', f: 10, frames: [0, 30] };
  const whole = measure(p, rowAt, pix), onLamp = measure({ ...p, src: [[0, 0, 1.5]] }, rowAt, pix);
  assert.ok(whole < 0.5, `whole frame fall ${whole}`);
  assert.ok(onLamp >= 0.5, `lamp fall ${onLamp}`);
});

test('pictures src: a source behind the camera or off screen adds nothing', () => {
  assert.deepEqual(srcDiscs(row, [[0, -20, 1.5]], 0.6, W, H), []);
  assert.deepEqual(srcDiscs(row, [[40, 0, 1.5]], 0.6, W, H), []);
  const d = srcDiscs(row, [[0, 0, 1.5]], 0.6, W, H);
  assert.equal(d.length, 1); assert.ok(Math.abs(d[0][0] - 67.5) < 1e-6 && Math.abs(d[0][1] - 120) < 1e-6 && d[0][2] > 15, JSON.stringify(d));
  assert.ok(srcDiscs(row, [[0, 200, 1.5]], 0.01, W, H)[0][2] === 2, 'a far source is at least 2 px');
  const { rowAt, pix } = scene();
  assert.equal(measure({ kind: 'dark', f: 10, frames: [0, 30], src: [[0, -20, 1.5], [40, 0, 1.5]] }, rowAt, pix), 0);
  assert.equal(measure({ kind: 'dark', f: 10, frames: [0, 30], src: [[0, 0, 1.5]] }, { 7: {}, 20: {} }, pix), null, 'no camera is unmeasured');
});

test('pictures without src: the old whole-frame numbers hold', () => {
  const w = 20, h = 20, px = Buffer.alloc(w * h * 3, 10);
  const put = (x, y, rgb) => rgb.forEach((v, k) => { px[3 * (y * w + x) + k] = v; });
  for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) put(x, y, [255, 200, 120]);
  assert.equal(litShare(px, w, h), 4);
  assert.equal(litShare(px, w, h, [[0, 0, 0.5, 0.5]]), 0);
  const { rowAt, pix } = scene();
  assert.equal(measure({ kind: 'dark', f: 10, frames: [0, 30] }, rowAt, pix), +(litShare(pix[7], W, H) - litShare(pix[20], W, H)).toFixed(3));
});
