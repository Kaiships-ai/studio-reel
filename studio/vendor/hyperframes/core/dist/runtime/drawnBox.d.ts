/**
 * How a draft draws an element's box, shared by the frame's editing channel and a parent that scripts
 * the frame itself, so both measure a resize the same way. Reads the DOM only when called.
 */
import type { StylableElement as Styled } from "./domRealm.js";
export declare const SIZE_PROPERTIES: readonly ["box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height"];
export declare function layoutOf(element: Element): {
    width: number;
    height: number;
};
export declare const DRAFT_DRAWN: readonly ["translate", "rotate", "transform", "box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height"];
export declare const PROBE_PX = 100;
export declare const MIN_PROBE_RESPONSE = 0.01;
/** Frame px its centre moves per px of drawn width, `a, b`, and height, `c, d`; null when it has no box. */
export type Grow = {
    a: number;
    b: number;
    c: number;
    d: number;
} | null;
export declare function computedTranslateAxes(element: Styled): string[];
export declare function movedTranslate([x, y, z]: string[], offset: {
    x: number;
    y: number;
}): string;
export declare function writeDrawnSize(style: CSSStyleDeclaration, size: {
    width: number;
    height: number;
}): void;
/** Where its centre goes as a draft draws its size, so a resize can pin it; its inline size put back. */
export declare function measureGrowResponse(element: Styled, layout: {
    width: number;
    height: number;
}): Grow;
