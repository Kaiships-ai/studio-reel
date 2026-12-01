# Void gate (tools/gates/voidgate.mjs, voidpass.html)

The camera never sees past the edge of the world. The film's own page is posed frame by frame and drawn once more with an id
material into a float target; per pixel: sky or nothing below +3 deg, fog and air over 0.85 fade, ground farther than 6 m from
anything built (void), and the back of a one-sided set surface of 3 m or more (back). Fails on 3 frames in a row over
VOID_MAX 0.10 or BACK_MAX 0.005 (limits written before the first measure).

Proof: `node styles/stick-man/tools/gates/voidgate.mjs films/ow3-whatif` FAILS at 10.2-11.3 s and 26.9-30.9 s (the hop over the
fog, the rooftop's haze); a street-only film passes. Writes review/void.json (every frame) and review/void.md. ~30 s for 1000
frames at 90x160.
