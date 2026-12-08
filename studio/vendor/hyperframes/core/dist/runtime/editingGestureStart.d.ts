import type { EditingElementHandle } from "./editingElement.js";
import { type Grow } from "./drawnBox.js";
import { type CssRotationStart } from "./editing/cssRotation.js";
import { type EditingElementBox, type EditingElementGeometry } from "./editingGeometry.js";
export interface EditingGestureStart extends EditingElementGeometry {
    /** Frame px its centre moves per px of translate, columns `a, b` (x) and `c, d` (y); null when it does not move measurably. */
    move: {
        a: number;
        b: number;
        c: number;
        d: number;
    } | null;
    /** Frame px its centre moves per px of drawn width, `a, b`, and height, `c, d`; null when it has no box. */
    grow: Grow;
    /** Set when GSAP owns its position: x/y, whether a tween moves it. `gsapAt`: read when null; 0, 0 with no GSAP. */
    gsap: {
        x: number;
        y: number;
        moving: boolean;
        drawsTranslate: true;
    } | null;
    gsapAt: {
        x: number;
        y: number;
    };
    /** GSAP's rotation now when it owns the element's turn; null when it turns by its own CSS `rotate`. */
    gsapRotation: number | null;
    cssRotation: CssRotationStart | null;
    planar: {
        a: number;
        b: number;
        c: number;
        d: number;
    } | null;
}
export declare const MOVES: string[];
export declare const rendersTransform: (element: Element) => boolean;
export declare function withoutGsapTakeover<T>(element: Element, read: () => T): T;
export type EditingGestureBase = {
    x: number;
    y: number;
    opacity: number;
    scale: number;
    drawsProps?: true;
};
export declare function gestureBase(handle: EditingElementHandle): EditingGestureBase | null;
/** GSAP's x/y when it owns the element's position: it renders its transform, or a tween writes it. */
export declare function gsapPosition(element: Element): EditingGestureStart["gsap"];
/** Each handle's gesture start, null as in `describe`, and the snap boxes of the page around them. */
export declare function gestureStart(handles: readonly EditingElementHandle[]): {
    elements: Array<EditingGestureStart | null>;
    snap: EditingElementBox[];
};
