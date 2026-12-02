// The hall props' shared tools now live in the kit's prop-making library (kit/props/craft/, 02/12): the signed-distance
// sculpt and its triangle budget (craft/sdf.js, craft/nets.js), the bake that paints a sculpt's detail into a texture or its
// vertices (craft/bake.js), painted canvases (craft/canvas.js), the shared materials (craft/material.js) and the mesh
// helpers (craft/mesh.js). This file keeps the names the hall props and sets import.
export { v3, clamp01, mix, smooth } from '../craft/math.js';
export { sph, ell, rcone, rbox, torusY, smin, smax, rotY, rotX, rotZ } from '../craft/sdf.js';
export { surfaceNets, netsBudget, sculptBudget, trisOf } from '../craft/nets.js';
export { canvas, texOf, css, INK, normalFrom, once } from '../craft/canvas.js';
export { sphereUV, bakeSphere, paintVerts } from '../craft/bake.js';
export { castPainted, painted, flat, metal, glowMat, markGlow } from '../craft/material.js';
export { mesh, lathe, extrude, boxUV, flameGeo, settle } from '../craft/mesh.js';
