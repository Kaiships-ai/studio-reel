# Stick-man Quầy: the Tủ and Thiết kế on the live figure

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
- Thiết kế (✎ Thiết kế, or `?tab=design`): the right pane's controls come from `inspect(look, CATALOG)`
  (`engine/figure/inspect.js`) through `controls()` in `quay/design.js`: one per number and colour param of the body
  (`BODY_PARAMS` in `engine/figure/plan.js`: Cao, Rộng vai, Cỡ đầu, Màu da) and of every worn part (Màu tóc on a toon hair;
  a hat's colours and tilt); an enum is a Tủ tile, not a control. A control tagged "đổi ngay" (cost live) moves the figure once a
  frame while dragged; "áp khi thả" (a size on a dressed figure, girth always, a hat) applies on release, the long state first
  when a draped outfit is sewn for the new body. A typed value out of range is clamped with one line under the control. The
  presets are the start and the catalog's cast Looks (`CATALOG.cast`); Lưu Look JSON downloads the Look, Mở Look JSON or
  `?look=<json>` opens one. An opaque Look (`?opaque=1`) shows the controls locked; a tab hidden mid-drag keeps the last value
  the figure took.
- Numbers: `node --test test/unit/quay-inspect.test.mjs` (about 4 s): the start shows the prototype's five controls, one control
  per number and colour param of every catalog part with its label, range and default, every control's patch at its tagged cost
  read back, the clamp line, every preset turning the figure into its Look, the opaque Look locked.
- GPU, on the Mac Pro: `lookbench.mjs design-lanes --out <dir>` (Q2's lanes 1-9), `lookbench.mjs perf-quay-design --out <dir>`
  (a drag frame's work for every live control; fails at a p95 over 16 ms or a frame that applied nothing), `lookbench.mjs
  design-video --out <dir>` (Q2-review.mp4).
- The Cỡ & khung button is there but off; the Mặt, Chuyển động, Đồ vật, Bối cảnh and Tiếng shelves are off
  and show no count.

## Puppet (Q3)

`◎ Puppet` (`quay/puppet.js`) plays a clip of the motion library on the live figure in the outfit it wears: the 54 Mixamo
captures first (`motion-lib/ref/mixamo`, `breathing_idle` plays on open), then the library's own clips for its body. The
transport plays, pauses and scrubs; four dots on the hands and feet pin them (a pinned hand is an ik target, a foot a foot
target; a double-click lets go). Puppet writes the pose and the clip choice only, never the Look. `?tab=puppet` opens on it,
`&clip=<id>` (`mixamo:<name>`, `kit:<clip>`) or `&clip=none`.

- States: playing (the default clip); dragging a dot ("đang kéo tay phải"); a long capture read the first time ("Đang nạp …
  lần đầu"); a clip the fits table blocks for this hair or outfit (`kit/compat.json`: red card, the old clip keeps playing);
  no clip (the figure stands, the scrub off); read-only Look (`?opaque=1`: the clip still plays). A library clip a hanging
  garment is not clean in shows clothsafe's note, as clothgate does.
- Numbers: `node --test test/unit/quay-puppet.test.mjs` (about 3 s): the Mixamo list against the folder, the figure's
  fingerprint and Look the same after clips, frames and pins (with a control that a figure left where a clip took it fails),
  pins on target, a blocked pair refused.
- GPU, on the Mac Pro: `lookbench.mjs puppet-lanes --out <dir>` (Q3's lanes 1-9), `lookbench.mjs perf-quay-puppet --out <dir>`
  (a clip played while a dot is dragged; fails at a p95 frame over 16 ms; with `perf-idle` at trunk and head beside it),
  `lookbench.mjs puppet-video --out <dir>` (Q3-review.mp4).
