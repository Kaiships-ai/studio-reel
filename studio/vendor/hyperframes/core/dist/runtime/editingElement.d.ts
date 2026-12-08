/** Names an element's source file. The parent resolves it: `file`, else its composition map. */
export interface EditingElementSource {
    /** `data-composition-file`, else `data-composition-src`, of the nearest element with either. */
    file: string | null;
    /** The nearest `data-composition-id`, and that element's `data-hf-original-composition-id`. */
    compositionId: string | null;
    originalCompositionId: string | null;
}
/** `<load>:<n>`, never reused. One from another page load, or of a removed element, reads as null. */
export type EditingElementHandle = string;
export declare const EDITING_ELEMENT_HANDLE: RegExp;
export interface EditingRect {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface EditingElementHit {
    handle: EditingElementHandle;
    tag: string;
    /** `getBoundingClientRect()`, in the frame's CSS pixels. */
    rect: EditingRect;
}
/**
 * An element as plain data, cut at the MAX_ELEMENT_* limits; a `data:` value over its limit keeps only its header.
 * `truncated` says something was cut, so the description is not safe to write back to source.
 */
export interface EditingElementDescription extends EditingElementHit {
    label?: string;
    parent: EditingElementHandle | null;
    id: string | null;
    selector: string | null;
    /**
     * A class selector's earlier matches, counted per source. The element's index in its file is the
     * sum of the counts whose source resolves to that file. Null for other selectors, or too many.
     */
    matchesBefore: Array<{
        source: EditingElementSource;
        count: number;
    }> | null;
    source: EditingElementSource;
    /** The element or an ancestor carries `data-timeline-locked`. */
    locked: boolean;
    /** Every attribute but `style`. */
    attributes: Array<[name: string, value: string]>;
    inlineStyles: Record<string, string>;
    /** Rendered-tree text: `<script>` and `<style>` contents are left out, as from `children`. */
    text: string;
    children: Array<{
        handle: EditingElementHandle;
    } | {
        text: string;
    }>;
    truncated: boolean;
    textMarkup?: boolean;
    layout?: {
        width: number;
        height: number;
    };
}
export interface EditingElementMatch {
    handle: EditingElementHandle;
    source: EditingElementSource;
}
export declare const MAX_ELEMENT_ENTRIES = 256;
export declare const MAX_ELEMENT_TEXT = 10000;
export declare const MAX_ELEMENT_VALUE = 2000;
export declare const MAX_DRAFT_PX = 100000;
export declare const MAX_SOURCE_GROUPS = 64;
export declare const MAX_DESCRIBE_HANDLES = 256;
export declare const MAX_POINT_STACK = 64;
export declare const MAX_QUERY_MATCHES = 2048;
export declare const MAX_TIMELINE_TEXT = 200;
export declare function isEditableTextLeaf(el: HTMLElement): boolean;
/** A text layer's words and computed look, as its timeline row draws them. */
export interface TextLayerRead {
    value: string;
    fontFamily: string;
    fontWeight: string;
    color: string;
    backgroundColor: string;
}
/** A layer that paints only text on a flat colour, read; null for anything painted beyond that. */
export declare function readTextLayer(el: Element): TextLayerRead | null;
/** A text layer as the runtime's clip list sends it: the words and each style value capped. */
export declare function readSentTextLayer(el: Element): TextLayerRead | null;
export declare function escapeCssString(value: string): string;
export declare function buildStableSelector(el: Element): string | undefined;
/** Is `selector` one `buildStableSelector` makes for an element whose id is `id`. */
export declare function isStableSelector(selector: string, id: string | null): boolean;
export declare function getPreferredClassSelector(el: Element): string | undefined;
export declare function readElementSource(el: Element): EditingElementSource;
