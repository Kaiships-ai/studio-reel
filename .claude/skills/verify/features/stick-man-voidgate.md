# Void gate (tools/gates/voidgate.mjs, voidpass.html)

The camera never sees past the edge of the world. The film's own page is posed frame by frame and drawn once more with an id
material into a float target; per pixel: sky or nothing below +3 deg, fog and air over 0.85 fade, ground farther than 6 m from
anything built (void), and the back of a one-sided set surface of 3 m or more (back). Fails on 3 frames in a row over
VOID_MAX 0.10 or BACK_MAX 0.005 (limits written before the first measure).

Proof: `node styles/stick-man/tools/gates/voidgate.mjs films/ow3-whatif` FAILS at 10.2-11.3 s and 26.9-30.9 s (the hop over the
fog, the rooftop's haze); a street-only film passes. Writes review/void.json (every frame) and review/void.md. ~30 s for 1000
frames at 90x160.

Regression, no render: `node --test test/unit/gate-contract.test.mjs` runs the gate's controls (a street passes, the A1
floating room and an exposed back face fail, one frame of void passes).

Layers (world r2, `tools/gates/layergate.mjs` on the same pass; a mesh under a stick root is now its own class, so a figure's
face and hair no longer widen the built footprint): per frame the depth bands round the main figure (else the frame's middle):
near (under 0.65 x its depth, off the floor), mid, far (past 1.5 x, built, not fogged). A frame has 3 layers when they cover
3 %, 5 % and 20 % of it; FAIL when more than 10 % of the frames have fewer. Also reports the shots (camera jumps), whether each
drifts, and the main figure's height. Proof: `node styles/stick-man/tools/gates/layergate.mjs films/<slug> --cached 1` after
voidgate (cast r1 draft: 7.6 %; the place layer: 35.5 %); `test/unit/stick-layergate.test.mjs` holds measured frames (a
lamp at the lens passes, the A1 floating room and an open street fail).
