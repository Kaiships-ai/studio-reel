/**
 * Same-origin iframe PreviewAdapter — WS-A1 (hit-test + selection) +
 * WS-A2 (applyDraft / commitPreview / cancelPreview → moveElement) +
 * WS-G (image-alpha hit-test, phase 1).
 *
 * Requirements:
 * - The iframe MUST be same-origin (srcdoc / blob URL). Cross-origin access to
 *   contentDocument throws a DOMException; this adapter does not guard that —
 *   the caller is responsible for ensuring same-origin.
 *
 * Image-alpha (phase 1):
 * - Replaces elementFromPoint with elementsFromPoint (z-stack) so transparent
 *   image hits fall through to the element behind.
 * - For <img> hits, maps the client point to the natural-pixel coordinate
 *   (object-fit/object-position aware), draws to an offscreen canvas (cached
 *   by src + natural dimensions, so a srcset re-render gets a fresh canvas),
 *   samples alpha. Transparent pixel → miss, continue the stack.
 * - Cross-origin images taint the canvas → getImageData throws SecurityError
 *   → falls back to treating the pixel as OPAQUE (never drop an unverifiable
 *   hit) and warns once per src. Callers must ensure CORS or accept the fallback.
 * - A CSS rotation/skew on the image or an ancestor also falls back to opaque
 *   (the axis-aligned rect mapping can't sample a rotated image correctly);
 *   transform-inverse mapping is phase 2.
 * - Images above a pixel budget skip alpha-testing (opaque) to bound canvas
 *   memory. Limitation: animated <img> (gif) or src swaps invalidate the cache
 *   only when currentSrc/dimensions change. Phase 1 is optimized for static images.
 * - Phase 2 (full per-pixel alpha via drawElement rasterization) is NOT built
 *   here — gated on a perf spike.
 *
 * Paint query (isProvablyEmptyAt):
 * - Answers "is this point provably free of ink", which is a different question from
 *   "what element is here" and needs a different traversal. elementsFromPoint omits
 *   `pointer-events: none` nodes; those still paint, so a paint query built on the
 *   z-stack reports no ink over visible artwork. The walk therefore covers element
 *   BOXES geometrically and is blind to pointer-events and z-index.
 * - Ink itself is a computed-style heuristic (background, border, own text, intrinsic
 *   media) EXCEPT for <img>, which routes through the alpha sampler above — so a
 *   transparent PNG only paints where its pixels do.
 */
import type { PreviewAdapter, ElementAtPointResult, PaintQueryOptions } from "./types.js";
import type { EditOp } from "../types.js";
/**
 * Walk from `el` upward through parentElement, looking for the nearest node
 * that carries `[data-hf-id]` and is NOT `[data-hf-root]`.
 *
 * Returns null when:
 * - The walk exits the tree without finding `[data-hf-id]`
 * - The matching node is `[data-hf-root]` (transparent to hit-testing)
 * - `isVisible(node)` returns false for the matching node
 *
 * Keeping this a pure function (no elementFromPoint, no window access) makes
 * it unit-testable in a plain Node environment.
 */
export declare function resolveNearestHfElement(el: Element | null, isVisible: (el: Element) => boolean): ElementAtPointResult | null;
/**
 * Compute the new absolute x/y for a moveElement op given:
 * - the element's current `data-x` / `data-y` string values (may be null)
 * - the accumulated drag delta (dx, dy) from applyDraft calls
 *
 * `data-x` / `data-y` default to 0 when absent or non-numeric.
 */
export declare function computeDraftPosition(dataX: string | null, dataY: string | null, dx: number, dy: number): {
    x: number;
    y: number;
};
/**
 * Returns true when the first pixel in `imageData` has alpha >= threshold.
 *
 * Pure — no DOM access; unit-testable with a plain Uint8ClampedArray.
 * threshold defaults to 1 so a fully-transparent pixel (a=0) is a miss.
 */
export declare function alphaIsOpaque(imageData: ImageData, threshold?: number): boolean;
/**
 * Map a client-space point to the natural-pixel coordinates of the image.
 *
 * Handles object-fit: fill | cover | contain (default=fill when unset).
 * object-position is parsed as two percentage/px values (default "50% 50%").
 *
 * Returns null when the point falls outside the rendered image area (e.g.
 * the letterbox region of a contain-fitted image). A null result means the
 * image does not own this pixel — the caller should continue the z-stack.
 *
 * Pure — no DOM/window access; unit-testable with plain objects.
 */
export declare function mapPointToImagePixel(rect: {
    left: number;
    top: number;
    width: number;
    height: number;
}, natural: {
    width: number;
    height: number;
}, objectFit: string, objectPosition: string, point: {
    x: number;
    y: number;
}): {
    px: number;
    py: number;
} | null;
/**
 * Cache of offscreen canvases keyed by image currentSrc.
 *
 * Canvases are drawn once; the same canvas is reused across hit-tests.
 * Animated images (gif) or dynamic src swaps are NOT tracked — this is a
 * phase-1 static-image optimization. A tainted entry stores null to record
 * that the image is cross-origin and all pixels should be treated as opaque.
 *
 * Exported for tests that need to reset the cache between runs.
 */
export declare const _imgCanvasCache: Map<string, OffscreenCanvas | null>;
/**
 * Sample the alpha at (clientX, clientY) for an <img> element.
 *
 * Returns true (opaque) when:
 * - The image has not finished loading (naturalWidth/naturalHeight === 0)
 * - The point maps outside the rendered image area (not this image's pixel)
 * - The canvas is tainted (cross-origin, SecurityError) — fallback: opaque
 * - Alpha >= 1
 *
 * Returns false (transparent/miss) only when the canvas is readable AND the
 * alpha at the mapped pixel is 0. A click on the element's border/padding maps
 * outside the content box → also false (the click falls through to the layer
 * behind), since border/padding pixels aren't part of the image — intentional.
 *
 * `win` is the iframe's contentWindow, used to call getComputedStyle on the
 * element which lives in the iframe's document.
 */
export declare function imageAlphaOpaqueAt(img: HTMLImageElement, clientX: number, clientY: number, win: Window & typeof globalThis, 
/** Set to true only when pixels were actually read (or the point provably missed the
 *  rendered image). Lets callers tell a measured answer from a fail-safe assumption. */
probe?: {
    sampled: boolean;
}): boolean;
/**
 * Elements that paint by virtue of what they are, whatever their CSS says.
 *
 * `img` and `picture` look redundant against the branches above them in `elementPaintsInk`,
 * and are not: those branches need a `point` to sample alpha against, so a point-free call
 * ("could this paint at all?") falls through to this set — as does any environment without
 * `window.HTMLImageElement`. The set is also exported, where it reads as a description of
 * intrinsic painters rather than a switch in one function.
 */
export declare const INTRINSIC_PAINT_TAGS: ReadonlySet<string>;
export declare function elementPaintsInk(el: Element, win: Window & typeof globalThis, point?: {
    x: number;
    y: number;
}): boolean;
/**
 * Does the composition in `doc` put ink at (x, y)?
 *
 * A GEOMETRIC walk, not a z-stack one: every element whose border box contains the
 * point is a candidate, regardless of pointer-events, z-index, or what paints over
 * it. That is what makes the answer "is there artwork here" rather than "what would
 * receive this click" — an author's `pointer-events: none` overlay still paints.
 *
 * Candidates are ordered smallest-box-first (deeper node wins a near-tie, matching
 * the way a host picks the most specific element) and ink is evaluated lazily down
 * that order, so the common case costs at most one alpha sample rather than one per
 * candidate.
 *
 * Exported so a host whose hit-test policy differs can reuse the ink test without
 * taking the adapter with it. Two preconditions come with that:
 *
 * - `doc` must be hf-id-stamped (what `openComposition` produces). Against an unstamped
 *   document the default walk matches nothing and every point answers a hard `false`,
 *   indistinguishable from genuinely empty — pass `addressableOnly: false` there.
 * - `x`/`y` are the DOCUMENT's own client coordinates, not the host page's. A host with a
 *   CSS-scaled iframe has to divide out that scale first, or it samples the wrong pixel.
 *
 * Note the polarity: this answers "does it paint", the positive question, and cannot say
 * "not knowable". A caller that wants the fail-safe contract — every uncertainty resolving
 * toward keeping the composition clickable — wants `PreviewAdapter.isProvablyEmptyAt`.
 */
export declare function compositionPaintsAt(doc: Document, win: Window & typeof globalThis, x: number, y: number, opts?: PaintQueryOptions): boolean;
export declare function createIframePreviewAdapter(iframe: HTMLIFrameElement, dispatch?: (op: EditOp) => void): PreviewAdapter;
