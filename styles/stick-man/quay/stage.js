// The Tủ's stage: one GL canvas that draws the live figure, and the tile thumbnails between its frames (the same renderer,
// so a thumbnail compiles nothing the figure did not and the figure's next frame is drawn before the browser paints).
//   const st = await openStage(host)        the canvas goes in host, drawn at W x H and scaled by css
//   st.show(S, Q?)                          S (a figure's fig.S) drawn standing, its whole body framed; with a pose Q (a
//                                           Puppet clip frame) drawn in it, framed on where it stands at its standing height;
//                                           the face is drawn at t 0 either way (faces.js redraws only on a new key, which holds
//                                           no t: a t per frame would leave the eyes where an earlier frame put them), unmeasured (the
//                                           gates' face stats are not read here); a figure posed as last time is not posed again
//   st.thumb(S, view, hide)                 S drawn alone ('head' or 'body' framing) while hide (the live figure's root) is
//                                           hidden, as a small jpeg data URL
//   st.sync()                               waits for the GPU to finish the frame (one pixel read back)
//   st.grab()                               the canvas as a png data URL
import * as THREE from 'three';
import { createStage, lin } from '#engine/look.js';
import { useFaceStyle } from '#engine/facestyles/index.js';

export const W = 720, H = 480, THUMB = 132;
// (pos and yaw put the figure back where it stands after a Puppet clip walked or turned it)
export const POSE = { pos: [0, 0, 0], yaw: 0, neck: { nod: 6, turn: 12 }, spine: { bend: 8, twist: 6 }, armR: { raise: 30 } };
const toB = v => [v.x, -v.z, v.y], DIR = new THREE.Vector3(0.35, 0.05, 1).normalize(), TAN = 18 / 50;   // (setCamera's 50 mm lens on a 36 mm tall sensor: tan of half the vertical view)
const GRADE = { exp: 1, lift: 0, sat: 1, haze: 0, sky: false, air: false };

// the world box of S's head ball: the drawn sphere alone, not the hair, a hat or the face cards
export const headBall = S => new THREE.Box3().setFromObject(S.parts.head.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry'));

// S.pose2(Q), unless S was last posed from the same Q and body numbers: that is the same pose, so it is not posed again (a still
// figure, a colour dragged: 1.7-6.8 ms a frame, the doctor's coat laid again every time). The body's numbers and its worn hair
// are what cast.js S.setBody and S.wearHair change in place; any other change to a figure builds a new S. S.pose2 called by
// anyone else (the Puppet bench) forgets what S was posed from. A Q handed to it is never changed after (Puppet builds a new one)
export function poser() {
  const posedAs = new WeakMap(), watched = new WeakMap(), key = (S, Q) => { const s = S.spec; return [Q, s.scale, s.headScale, s.legScale, s.kg, s.hair]; };
  const watch = S => { if (watched.get(S) === S.pose2) return; const p2 = S.pose2, w = (...a) => { posedAs.delete(S); return p2(...a); }; watched.set(S, w); S.pose2 = w; };
  return (S, Q) => { watch(S); const k = key(S, Q), was = posedAs.get(S); if (was && was.every((v, i) => v === k[i])) return false; S.pose2(Q); posedAs.set(S, k); return true; };
}

export async function openStage(host) {
  await useFaceStyle();
  const stage = createStage({ width: W, height: H, faceInk: true, ao: 0.5, aoRadius: 0.4, shadowRadius: 2, sat: 1.0, con: 1.05, vig: 0, bloom: 0.04, hot: 0.1, ink: 2.4, shafts: 0 });
  stage.scene.background = lin(0.36, 0.38, 0.41); stage.hemi.intensity = 0.5; stage.fill.intensity = 0.4; stage.sun.intensity = 3.0;
  const canvas = stage.renderer.domElement, gl = stage.renderer.getContext(), px = new Uint8Array(4);
  canvas.id = 'gl'; canvas.style.width = canvas.style.height = '100%'; host.prepend(canvas);   // (setSize wrote its pixel size inline: the css fits it to the stage)
  // three.js drops a program when the last material on it is disposed: a thumbnail's figure or the figure an outfit replaced
  // would take the programs the next outfit needs with it. One extra use per program keeps it while the Tủ is open
  const pinned = new Set(), pin = () => { for (const p of stage.renderer.info.programs) if (!pinned.has(p)) { pinned.add(p); p.usedTimes++; } };
  // the camera framed on S: the whole body (its head's height decides how far back) or the head alone
  // (a clip's pose is framed on the figure's place at its standing height: a body sitting or lying keeps the camera still)
  // h: the height framed, the head's centre plus what a head larger than the default puts above it (its ball's extra radius,
  // 1.6x for the hair on it), so Thiết kế's Cỡ đầu 150 is not cut by the frame's top; a default head frames as before
  const heightOf = (S, head) => { const hk = S.spec?.headScale ?? 1; return head.y + (hk > 1 ? 1.6 * (headBall(S).max.y - head.y) * (1 - 1 / hk) : 0); };
  const headAt = S => { S.root.updateMatrixWorld(true); return S.parts.head.getWorldPosition(new THREE.Vector3()); };
  const tall = new WeakMap(), stand = S => { const head = headAt(S); tall.set(S, { y: head.y, h: heightOf(S, head) }); };
  const cost = {};   // the last draw's phases in ms (the perf bench reads them)
  const pose = poser();
  const draw = (S, view, Q = null) => {
    const t0 = performance.now();
    if (Q && !tall.has(S)) { pose(S, POSE); stand(S); }   // (once a figure: its standing height, whatever it played before)
    pose(S, Q ?? POSE); if (!Q) stand(S); const at = headAt(S), t1 = performance.now();
    const T = tall.get(S), head = Q ? S.root.getWorldPosition(new THREE.Vector3()).setY(T.y) : at, h = T.h;
    const aim = view === 'head' ? head.clone().setY(head.y + 0.02) : head.clone().setY(h * 0.53);
    const cam = aim.clone().addScaledVector(DIR, view === 'head' ? 1.05 : 1.15 * (h + 0.22) / (2 * TAN));
    stage.setCamera(toB(cam), toB(aim), 50); stage.setSun(toB(DIR.clone().multiplyScalar(-0.8).setY(-0.5)), toB(head), 2.2);
    const t2 = performance.now(); S.face({ t: 0, expr: 'neutral', cam: toB(cam), measure: false }); const t3 = performance.now();
    stage.scene.updateMatrixWorld(true); stage.render({ grade: GRADE }); pin();
    Object.assign(cost, { poseMs: t1 - t0, lightMs: t2 - t1, faceMs: t3 - t2, renderMs: performance.now() - t3 });
  };
  const small = document.createElement('canvas'); small.width = small.height = THUMB;
  return {
    stage, canvas, cost,
    add: o => stage.scene.add(o),
    show: (S, Q) => draw(S, 'body', Q),
    thumb(S, view, hide) {
      if (hide) hide.visible = false;
      try {
        draw(S, view);
        const c = small.getContext('2d'), s = Math.min(W, H), x = (W - s) / 2;
        c.drawImage(canvas, x, 0, s, s, 0, 0, THUMB, THUMB);
        return small.toDataURL('image/jpeg', 0.86);
      } finally { if (hide) hide.visible = true; }
    },
    sync: () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
    grab: () => canvas.toDataURL('image/png'),
  };
}
