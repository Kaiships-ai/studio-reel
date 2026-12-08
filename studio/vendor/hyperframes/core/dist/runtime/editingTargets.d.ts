/** The canvas hit-test `pointer-targets` answers; Studio runs it on frames it scripts too. */
import { type EditingElementHit } from "./editingElement.js";
export interface EditingViewport {
    width: number;
    height: number;
}
/** A point in the frame's CSS pixels, with the composition box it is measured against. */
export interface EditingLocalPointer {
    x: number;
    y: number;
    viewport: EditingViewport;
}
export declare function coversComposition(elRect: {
    width: number;
    height: number;
}, viewport: EditingViewport): boolean;
/** Is it rendered at all: the half of being a layer that a style write can flip. */
export declare function isInspectableLayerElement(el: HTMLElement): boolean;
/** The selector a layer is addressed by; undefined for an element that cannot be one. */
export declare function resolveLayerSelector(el: HTMLElement): string | undefined;
/** Is `el` a layer, without resolving its selector's occurrence index (a whole-document query). */
export declare function isDomLayerElement(el: HTMLElement): boolean;
/** The selectable layers in a hit stack, topmost first: one per run of nested hits, its deepest. */
export declare function resolveAllVisualDomEditTargets(elementsFromPoint: Iterable<Element | null | undefined>): HTMLElement[];
/** The element a press at `point` picks, or null for empty canvas. */
export declare function pointerTarget(doc: Document, point: EditingLocalPointer): HTMLElement | null;
/** Every independently-selectable element at `point`, topmost first. */
export declare function pointerTargets(doc: Document, point: EditingLocalPointer): HTMLElement[];
/** The frame point at fractions `x` and `y` of the composition root's box, else the viewport's. */
export declare function compositionPoint(doc: Document, x: number, y: number): EditingLocalPointer | null;
/** `pointer-targets`: the pick at a composition point, and the stack a repeated press cycles. */
export declare function pointerTargetsAt(x: number, y: number): {
    target: EditingElementHit | null;
    stack: EditingElementHit[];
};
