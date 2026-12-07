import { press, edit, snap, check } from '../helpers.mjs';
import fs from 'node:fs';
import { outsideGlobs } from '../pure.mjs';

const cx = b => (b[0] + b[2]) / 2;
const yawErr = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const DRAG = 86, TOL = 10;
const POSE_ONLY = ['acts@*/people/cast/you/at*', 'acts@*/people/anim/you[f=*]/pos*'];
const FACE_ONLY = ['acts@*/people/cast/you/yaw*', 'acts@*/people/cast/you/focus*', 'acts@*/people/cast/you/facing*', 'acts@*/people/anim/you[f=*]/yaw*'];
const one = r => Object.values(r.bones)[0];

async function drag(s) {
  const before = one(await snap(s, 'here', { who: ['you'] }));
  await press(s, { a: 'p-drag' });
  const r = await edit(s, { person: 'you', at: 0.4 }, { expect: '.pbox', drag: { by: [DRAG, 0], steps: 8 } });
  check(s, { name: 'press: top element under the finger, and where pointerdown landed', measured: { top: s.state.last.top, downTarget: s.state.last.downTarget, at: [s.state.last.x, s.state.last.y] }, bar: '.pbox or a child', source: 'tester choice', ok: s.state.last.hit });
  const a = r.bones.you, b = before.you, cam = before.cam;
  const dep = Math.hypot(cam.pos[0] - b.pos[0], cam.pos[1] - b.pos[1]), ppm = 960 / (2 * dep * Math.tan(cam.fov * Math.PI / 360));
  const head = cx(a.head) - cx(b.head), feetL = (a.feet.L[0] - b.feet.L[0]) * ppm, feetR = (a.feet.R[0] - b.feet.R[0]) * ppm, bar = `${DRAG} px +-${TOL}`, within = x => Math.abs(x - DRAG) <= TOL;
  check(s, { name: 'head moved with the drag', measured: { head: Math.round(head * 10) / 10, edit: r.edit, parked: r.parked, written: r.written, film: r.film.slice(0, 6).map(c => `${c.op} ${c.path}`), bonesBefore: { head: b.head, feet: b.feet }, bonesAfter: { head: a.head, feet: a.feet } }, bar, source: 'tester choice', ok: within(head) });
  check(s, { name: 'feet moved with the drag', measured: [Math.round(feetL * 10) / 10, Math.round(feetR * 10) / 10], bar, source: 'tester choice', ok: within(feetL) && within(feetR) });
  const out = outsideGlobs(r.film, POSE_ONLY);
  check(s, { name: 'film.json changes only his position', measured: out.map(c => `${c.op} ${c.path}`).slice(0, 6), bar: 'only people/cast/you/at and anim/you[f]/pos', source: 'spec', ok: out.length === 0 && r.film.length > 0 });
  check(s, { name: 'page errors', measured: s.pageErrors().length, bar: '0', source: 'tester choice', ok: s.pageErrors().length === 0 });
}
async function face(s, to) {
  const r = await edit(s, { a: 'p-face', v: to });
  const b = r.bones;
  // the bull is not in the engine's actor list: its position is the herobull key of the act under the playhead in film.json (the studio's own rule: last key at or before f, else [4, 4.94])
  const film = JSON.parse(s.pristine.toString()), act = film.acts.find(x => x.frames[0] <= r.f && r.f <= x.frames[1]);
  const ks = Object.values(act.people?.make || {}).find(m => m.kind === 'herobull')?.keys, bullPos = ks?.length ? (ks.findLast(k => k.f <= r.f) || ks[0]).p : [4, 4.94];
  const tgt = to === 'bull' ? bullPos : b.cam.pos;
  const want = Math.atan2(tgt[0] - b.you.pos[0], -(tgt[1] - b.you.pos[1])) * 180 / Math.PI;   // yaw 0 = looking toward -y (the camera side), as the studio's yawTo
  const err = want == null ? null : Math.round(yawErr(b.you.yaw, want) * 10) / 10;
  check(s, { name: `faces the ${to}`, measured: { yaw: b.you.yaw, want, err }, bar: '<= 1 degree', source: 'tester choice', ok: err != null && err <= 1 });
  const out = outsideGlobs(r.film, FACE_ONLY);
  check(s, { name: `film.json changes only his facing (${to})`, measured: out.map(c => `${c.op} ${c.path}`).slice(0, 6), bar: 'only cast/you yaw, focus, facing and anim/you[f]/yaw', source: 'spec', ok: out.length === 0 && r.film.length > 0 });
}

export default {
  id: 'E5', o: { at: 520, runs: 3, profile: 'warm', tab: 'People', pick: 'you' },
  body: async s => {
    await drag(s);
    await s.reset(); await face(s, 'bull');
    await s.reset(); await face(s, 'camera');
  },
};
