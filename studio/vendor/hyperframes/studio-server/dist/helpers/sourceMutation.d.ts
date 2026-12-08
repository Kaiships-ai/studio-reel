import { HoldsCompositionRootOptions } from '@hyperframes/parsers/sub-composition-validity';

interface SourceMutationTarget {
    id?: string | null;
    hfId?: string;
    selector?: string;
    selectorIndex?: number;
}
declare function parseSourceDocument(raw: string): {
    document: Document;
    wrappedFragment: boolean;
};
declare function serializeSourceDocument(page: {
    document: Document;
    wrappedFragment: boolean;
}): string;
declare function findTargetElement(document: Document, target: SourceMutationTarget): Element | null;
/**
 * Removes every target in one parse and one serialization. A target nested inside one already
 * removed no longer matches, which is a normal outcome rather than a failure.
 */
declare function removeElementsFromHtml(source: string, targets: readonly SourceMutationTarget[], options?: HoldsCompositionRootOptions): string;
/** removeElementsFromHtml on a parsed page, so several edits share one parse; whether any went. */
declare function removeElementsFromDocument(document: Document, targets: readonly SourceMutationTarget[], options?: HoldsCompositionRootOptions): boolean;
declare function removeElementFromHtml(source: string, target: SourceMutationTarget, options?: HoldsCompositionRootOptions): string;
declare function isHTMLElement(el: Node): el is HTMLElement;
declare function dedupeClonedCompositionId(document: Document, clone: Element): void;
interface PatchOperation {
    /** `ensure-id` keeps the element's id, else writes `value` made unique in this file and `takenIds`. */
    type: "inline-style" | "attribute" | "html-attribute" | "text-content" | "rich-text" | "ensure-id";
    property: string;
    value: string | null;
    childSelector?: string;
    childIndex?: number;
}
declare function patchElementInHtml(source: string, target: SourceMutationTarget, operations: PatchOperation[], takenIds?: ReadonlySet<string>): {
    html: string;
    matched: boolean;
    elementId?: string | null;
};
declare function nextUniqueId(document: Document, base: string, takenIds?: ReadonlySet<string>): string;
/** Whether each target exists in `source`; the document is parsed once however many targets ask. */
declare function probeElementsInSource(source: string, targets: readonly SourceMutationTarget[]): boolean[];
declare function probeElementInSource(source: string, target: SourceMutationTarget): boolean;
/** Why a split changed nothing: the cut route says it, so a report names the cause and not just "rejected". */
type SplitRefusal = "target-not-found" | "reference-without-range" | "no-duration" | "outside-clip";
interface SplitElementResult {
    html: string;
    matched: boolean;
    newId: string | null;
    originalId?: string | null;
    refusal?: SplitRefusal;
}
declare function splitElementInHtml(source: string, target: SourceMutationTarget, splitTime: number, newId: string | null, fallbackTiming?: {
    start: number;
    duration: number;
    playbackStart?: number;
    playbackRate?: number;
    track?: number;
}): SplitElementResult;
/** splitElementInHtml on a parsed page, changed in place; a refused split leaves it as it was. */
declare function splitElementInDocument(document: Document, target: SourceMutationTarget, splitTime: number, newId: string | null, fallbackTiming?: Parameters<typeof splitElementInHtml>[4]): Omit<SplitElementResult, "html">;
interface WrapElementsResult {
    html: string;
    matched: boolean;
    groupId: string | null;
    error?: string;
}
interface UnwrapElementsResult {
    html: string;
    unwrapped: boolean;
    /** The unwrapped wrapper's id, so callers can strip GSAP that targeted it
     *  (the wrapper is gone; a leftover `gsap.set("#id")` would throw at runtime). */
    unwrappedGroupId?: string;
    /** Members (id'd children) with their absolute layout centres (post un-rebase),
     *  so the caller can BAKE the group's GSAP transform into each member before
     *  stripping it — otherwise the group's moves are lost on ungroup. */
    members?: Array<{
        id: string;
        cx: number;
        cy: number;
    }>;
    /** The wrapper's layout centre — the pivot for baking the group's rotation/scale. */
    groupCenter?: {
        cx: number;
        cy: number;
    };
}
interface ElementRebase {
    target: SourceMutationTarget;
    left: number;
    top: number;
    /** The member's current resolved track (authored, or the runtime's
     * positional-index fallback). Stamped explicitly so moving it into the
     * wrapper can't shift its computed row — same hazard split closes. */
    track?: number;
}
declare function wrapElementsInHtml(source: string, targets: SourceMutationTarget[], groupId: string, bbox: {
    left: number;
    top: number;
    width: number;
    height: number;
}, rebases: ElementRebase[]): WrapElementsResult;
interface UnwrapChildTrack {
    target: SourceMutationTarget;
    /** The child's current resolved track, same hazard and fix as wrap's members. */
    track?: number;
}
declare function unwrapElementsFromHtml(source: string, groupTarget: SourceMutationTarget, childTracks?: UnwrapChildTrack[]): UnwrapElementsResult;
/** After a cut, give each linked group's right halves their own `data-link` and `data-sync-origin`. */
declare function relinkSplitHalvesInHtml(source: string, rightHalfIds: readonly string[]): string;

export { type ElementRebase, type PatchOperation, type SourceMutationTarget, type SplitElementResult, type SplitRefusal, type UnwrapChildTrack, type UnwrapElementsResult, type WrapElementsResult, dedupeClonedCompositionId, findTargetElement, isHTMLElement, nextUniqueId, parseSourceDocument, patchElementInHtml, probeElementInSource, probeElementsInSource, relinkSplitHalvesInHtml, removeElementFromHtml, removeElementsFromDocument, removeElementsFromHtml, serializeSourceDocument, splitElementInDocument, splitElementInHtml, unwrapElementsFromHtml, wrapElementsInHtml };
