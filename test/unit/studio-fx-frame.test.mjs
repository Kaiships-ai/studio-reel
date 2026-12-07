import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWorld } from '../../styles/stick-man/studio/world.js';
import { applyEdits } from '../../styles/stick-man/engine/camedit.js';
import { projUV } from '../../styles/stick-man/engine/camproj.js';

const F0 = JSON.parse(readFileSync(new URL('../../films/bulls-allout/film.json', import.meta.url)));

test('an effect added at a frame sits inside that frame\'s shot, whoever is selected', () => {
  const A0 = F0.acts[0], rows = applyEdits(A0.camera.direct, A0.camera.edit), names = Object.keys(A0.people.cast);
  for (const f of [A0.frames[0] + 3, Math.round((A0.frames[0] + A0.frames[1]) / 2), A0.frames[1] - 3]) {
    const cam = rows.find(r => r.at.f === f).cam;
    for (const who of [null, ...names]) {
      const F = structuredClone(F0); applyWorld(F, { kind: 'fxAdd', act: 0, fx: 'dust', f, who });
      const at = F.acts[0].effects[`dust_${f}`].at, uv = projUV(cam, at, 9 / 16);
      assert.ok(uv && uv[0] > 0 && uv[0] < 1 && uv[1] > 0 && uv[1] < 1, `frame ${f} who ${who}: ${at} lands at ${uv}`);
    }
  }
});

test('a person who is in the shot gets the effect at their feet', () => {
  const A0 = F0.acts[0], f = A0.frames[0] + 3, cam = applyEdits(A0.camera.direct, A0.camera.edit).find(r => r.at.f === f).cam;
  const who = Object.keys(A0.people.cast).find(n => { const p = A0.people.cast[n].at, uv = projUV(cam, [p[0], p[1], 1], 9 / 16); return uv && uv[0] > 0.1 && uv[0] < 0.9 && uv[1] > 0.1 && uv[1] < 0.9; });
  assert.ok(who, 'someone is in the first shot');
  const F = structuredClone(F0); applyWorld(F, { kind: 'fxAdd', act: 0, fx: 'dust', f, who });
  assert.deepEqual(F.acts[0].effects[`dust_${f}`].at.slice(0, 2), A0.people.cast[who].at.slice(0, 2));
});
