/**
 * The one matrix every overlay measure reads: each node's `rotate`, `scale` and `transform`, in CSS's
 * order, parsed and composed by the browser's `DOMMatrix`; null once a node or the chain leaves the plane. `translate`
 * never changes a shape (callers re-anchor to the measured box) and `DOMMatrix` refuses its `50%`.
 */
/** Computed `rotate` (`45deg`, `x 30deg`, `1 1 0 30deg`) as its transform function; "" for none. */
export declare function rotateFunction(value: string | undefined): string;
/** Computed `scale` (`2`, `2 3`, `1 1 2`) as its transform function; "" for none. */
export declare function scaleFunction(value: string | undefined): string;
/**
 * The element's transform composed with every ancestor's, up to the composition root; an ancestor
 * applies outside its child. Null when some node's transform cannot be parsed, so the caller falls back.
 *
 * `memo` holds each node's composed chain for a caller walking many elements in one synchronous pass:
 * siblings share everything above them. Valid only for that pass, which is why the caller owns it.
 */
export declare function composeElementTransform(element: HTMLElement, Matrix: typeof DOMMatrix, getStyle: (node: HTMLElement) => CSSStyleDeclaration | null, memo?: Map<HTMLElement, DOMMatrix | null>): DOMMatrix | null;
