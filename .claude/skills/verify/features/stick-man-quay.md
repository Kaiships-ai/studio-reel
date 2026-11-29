# Stick-man Quầy: the Tủ on the live figure

The Quầy is Kai's engine dashboard (dev only, never ships). Its Tủ (`styles/stick-man/quay/`) shows one live three.js
stick-man figure and the shelves of the catalog (`kit/cast/catalog.js`): Dáng (Kai's five bodies), Tóc (the toon styles, the
older hair parts, every hat and glasses part, the draft styles) and Quần áo (the costume sheet's 15 looks). A tile click is one
`fig.apply(patch)` (`engine/figure.js`) on the live figure, drawn on the next frame; no shelf count is typed, `shelves(CATALOG)`
(`quay/closet.js`) reads them all.

## How to get to it (user POV)

`node styles/stick-man/tools/run/lookbench.mjs serve`, then open the `quay` URL it prints
(`/styles/stick-man/quay/index.html`). `?empty=1` opens with no figure, `?opaque=1` a read-only Look from an old film,
`?hold=1` holds the cold-open state until `window.__release()`.

## Driving it

- States: normal (adult, side hair, doctor); a click under 100 ms shows "✓ đổi trong N ms"; a draped outfit worn for the first
  time on a body (kit/cast/drape.js settles it) shows the long state first ("Đang may … lần đầu", a moving bar); a refused patch
  (a draft hair, the thin body in the doctor's coat: the fits table blocks its stethoscope) shows the red card with the field,
  what is allowed and why, and the figure stays as it was; empty; read-only (opaque Look: tiles locked); phone width (390 px).
- Numbers: `node --test test/unit/quay-shelves.test.mjs` (about 6 s): every shelf count against the catalog counted from its
  parts, the five bodies against the golden body cases, the draped looks, every tile applied on one figure (worn after its
  click; refused ones listed exactly, the Look unchanged).
- GPU, on the Mac Pro: `lookbench.mjs quay-lanes --out <dir>` (Q1's lanes 1-9: open, bodies, every hair and outfit tile against
  a fresh build pixel by pixel, counts, cold open, refused patch, every shelf's thumbnails, phone width),
  `lookbench.mjs perf-quay-closet --out <dir>` (a real click to the frame ready with the GPU synced, warm; fails at a p95 of 100 ms or more; the headless frame-clock wait after it is reported apart),
  `lookbench.mjs quay-video --out <dir>` (the review video).
- The Thiết kế, Puppet and Cỡ & khung buttons are there but off until Q2 and Q3; the Mặt, Chuyển động, Đồ vật, Bối cảnh and
  Tiếng shelves are off and show no count.
