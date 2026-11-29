// The Tủ's stage: one GL canvas that draws the live figure, and the tile thumbnails between its frames (the same renderer,
// so a thumbnail compiles nothing the figure did not and the figure's next frame is drawn before the browser paints).
//   const st = await openStage(host)        the canvas goes in host, drawn at W x H and scaled by css
//   st.show(S)                              S (a figure's fig.S) drawn standing, its whole body framed
//   st.thumb(S, view, hide)                 S drawn alone ('head' or 'body' framing) while hide (the live figure's root) is
//                                           hidden, as a small jpeg data URL
//   st.sync()                               waits for the GPU to finish the frame (one pixel read back)
//   st.grab()                               the canvas as a png data URL
import * as THREE from 'three';
import { createStage, lin } from '#engine/look.js';
import { useFaceStyle } from '#engine/facestyles/index.js';

export const W = 720, H = 480, THUMB = 132;
export const POSE = { neck: { nod: 6, turn: 12 }, spine: { bend: 8, twist: 6 }, armR: { raise: 30 } };
const toB = v => [v.x, -v.z, v.y], DIR = new THREE.Vector3(0.35, 0.05, 1).normalize(), TAN = 18 / 50;   // (setCamera's 50 mm lens on a 36 mm tall sensor: tan of half the vertical view)
const GRADE = { exp: 1, lift: 0, sat: 1, haze: 0, sky: false, air: false };

// the world box of S's head ball: the drawn sphere alone, not the hair, a hat or the face cards
export const headBall = S => new THREE.Box3().setFromObject(S.parts.head.children.find(o => o.isMesh && o.geometry?.type === 'SphereGeometry'));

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
  const draw = (S, view) => {
    S.pose2(POSE); S.root.updateMatrixWorld(true);
    const head = S.parts.head.getWorldPosition(new THREE.Vector3());
    // h: the height framed, the head's centre plus what a head larger than the default puts above it (its ball's extra radius,
    // 1.6x for the hair on it), so Thiết kế's Cỡ đầu 150 is not cut by the frame's top; a default head frames as before
    const hk = S.spec?.headScale ?? 1, h = head.y + (hk > 1 ? 1.6 * (headBall(S).max.y - head.y) * (1 - 1 / hk) : 0);
    const aim = view === 'head' ? head.clone().setY(head.y + 0.02) : head.clone().setY(h * 0.53);
    const cam = aim.clone().addScaledVector(DIR, view === 'head' ? 1.05 : 1.15 * (h + 0.22) / (2 * TAN));
    stage.setCamera(toB(cam), toB(aim), 50); stage.setSun(toB(DIR.clone().multiplyScalar(-0.8).setY(-0.5)), toB(head), 2.2);
    S.face({ t: 0, expr: 'neutral', cam: toB(cam) });
    stage.scene.updateMatrixWorld(true); stage.render({ grade: GRADE }); pin();
  };
  const small = document.createElement('canvas'); small.width = small.height = THUMB;
  return {
    stage, canvas,
    add: o => stage.scene.add(o),
    show: S => draw(S, 'body'),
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
