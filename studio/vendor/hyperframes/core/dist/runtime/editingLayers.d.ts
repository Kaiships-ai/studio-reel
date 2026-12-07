import { type EditingElementHandle } from "./editingElement.js";
import type { EditingParams, EditingResult } from "./editingPort.js";
export type LayerKind = "image" | "video" | "audio" | "vector" | "group" | "text" | "shape";
export interface EditingLayer {
    handle: EditingElementHandle;
    depth: number;
    childCount: number;
    zIndex: number;
    kind: LayerKind;
}
export declare function isCompositionHost(el: Element): boolean;
export declare function hasOnlyFormattingChildren(element: HTMLElement): boolean;
/** What a Layers row tells a person an element is: its media tag, a group, text, or else a shape. */
export declare function layerKindOf(el: Element, hasChildren: boolean): LayerKind;
/** The inline `z-index`, else the computed one; 0 for `auto` or none. */
export declare function elementZIndex(element: HTMLElement): number;
/**
 * `layers`: the composition's layers, or the drilled-into group's when `group` names one, from the
 * `offset`th on. A `group` this page no longer has lists nothing, so Studio can leave the drill-in.
 */
export declare function layersOf(group?: EditingElementHandle, offset?: number): {
    layers: EditingLayer[];
    truncated: boolean;
    missingGroup: boolean;
};
/**
 * Tags that never paint, so they take no z slot in a stacking family: audio (the qa-clean audio
 * element), script/style/link/meta, and template/noscript, whose markup a renumber must not touch.
 */
export declare const NON_PAINTING_TAGS: Set<string>;
export interface EditingStackingSibling {
    handle: EditingElementHandle;
    zIndex: number;
}
export declare function stackingFamily({ handle, }: EditingParams<"stacking-family">): EditingResult<"stacking-family">;
