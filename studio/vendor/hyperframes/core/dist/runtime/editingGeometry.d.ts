import { type EditingElementHandle, type EditingRect } from "./editingElement.js";
export type EditingCorner = "nw" | "ne" | "sw" | "se";
export type EditingCorners = Record<EditingCorner, {
    x: number;
    y: number;
}>;
export interface EditingElementBox {
    rect: EditingRect;
    /** The rotation it paints under, in degrees; 0 below ROTATION_GATE_EPSILON_DEG. */
    angle: number;
    /** Set for a rotated element only. */
    corners: EditingCorners | null;
    /** The nearest source-file boundary's rect and declared `data-width`/`data-height`. */
    source: {
        width: number;
        height: number;
        declaredWidth: number | null;
        declaredHeight: number | null;
    } | null;
    /** Inline `clip-path`, else the computed one; null when longer than MAX_ELEMENT_VALUE. */
    clipPath: string | null;
    layout: {
        width: number;
        height: number;
    };
}
export interface EditingElementGeometry extends EditingElementBox {
    /** It and every ancestor render: displayed, not hidden, not transparent. */
    visible: boolean;
    /** A `data-hf-group` wrapper's members' rects, up to MAX_ELEMENT_ENTRIES; null for other elements. */
    members: EditingRect[] | null;
}
export declare const MAX_GEOMETRY_CHILDREN = 60;
/** Below this the element reads as unrotated: matrix noise, not a rotation. */
export declare const ROTATION_GATE_EPSILON_DEG = 0.0001;
/**
 * Does `el` render, given everything above it? `memo` serves one synchronous pass over many
 * elements, where siblings share their chain; the caller drops it after the pass.
 */
export declare function isElementVisibleThroughAncestors(el: HTMLElement, memo?: Map<HTMLElement, boolean>): boolean;
export interface ElementTransformSnapshot {
    matrix: DOMMatrix;
    cs: CSSStyleDeclaration;
}
export declare function readElementTransformSnapshot(win: Window, element: HTMLElement, memo?: Map<HTMLElement, DOMMatrix | null>): ElementTransformSnapshot | null;
/** The matrix's rotation in degrees, clockwise positive: atan2(b, a), whatever its scale or skew. */
export declare function rotationDegreesFromMatrix(matrix: Pick<DOMMatrix, "a" | "b" | "c" | "d">): number;
/**
 * The border box's corners as painted, in viewport px: each local corner through the transform,
 * then anchored by matching their bounding box to the element's real one. Null when unmeasurable.
 */
export declare function elementCornerPoints(win: Window, element: HTMLElement, { matrix, cs }: ElementTransformSnapshot): EditingCorners | null;
export declare function boxOf(element: HTMLElement, memo: Map<HTMLElement, DOMMatrix | null>): EditingElementBox;
export declare const MAX_SNAP_TARGETS = 80;
/**
 * The elements a moved box can snap to, in document order below `root`: each rendered element
 * outside `exclude`, not a nested composition's host, and not in a subtree that is hidden. Once
 * `max` are found no further subtree is entered; the children of one being walked are all listed.
 */
export declare function snapCandidates(root: Element, exclude: ReadonlySet<Element>, max?: number): HTMLElement[];
/** One entry per handle, null as in `describe`, and the boxes of `children`'s descendants. */
export declare function elementGeometry(handles: readonly EditingElementHandle[], children: EditingElementHandle | undefined): {
    elements: Array<EditingElementGeometry | null>;
    children: EditingElementBox[] | null;
};
