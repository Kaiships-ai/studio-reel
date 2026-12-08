/**
 * Mutable document — linkedom Document wrapper for Phase 3 editing.
 *
 * The linkedom Document IS the mutable backing store. All dispatch mutations
 * go here. serialize() walks the live DOM; no separate mutable tree to sync.
 */
export interface ParsedDocument {
    document: Document;
    /** True when the input was a fragment (no <html> shell) and was wrapped. */
    wrapped: boolean;
    /** ensureHfIds-stamped original HTML — used as fallback / diff base. */
    stamped: string;
    /** Replayed deletes a script still looks up: left out of the live document, written back hidden by serialize. */
    keptDeletes?: KeptDelete[];
}
export interface KeptDelete {
    hfId: string;
    html: string;
    parentId: string | null;
    siblingIndex: number;
}
export declare function parseMutable(html: string): ParsedDocument;
export declare function findById(document: Document, id: string): Element | null;
export declare function escapeHfId(id: string): string;
/**
 * querySelectorAll that also descends into COMPOSITION `<template>` subtrees
 * (`data-composition-id` — the pattern the studio preview unwraps) — linkedom's
 * querySelectorAll does not, so template-based sub-comp content would be
 * unreachable for resolution/dispatch even though buildRoots models it.
 *
 * Implemented as a document-order DOM walk (not qsa + append) so duplicate-id
 * tiebreaks resolve in TRUE document order — appending template matches after
 * all top-level matches would make resolveScoped pick a different duplicate
 * than the preview's unwrapped DOM does. Plain templates (runtime clone
 * sources) are skipped, matching buildChildren and ensureHfIds.
 *
 * Throws like querySelectorAll on an invalid selector (Element.matches).
 */
export declare function querySelectorAllDeep(root: Document | Element, selector: string): Element[];
/**
 * Resolve a bare or scoped hf-id to its DOM element.
 *
 * Bare id ("hf-x"): top-level document search. When the bare id is ambiguous
 * (duplicated across a sub-composition and the top level), prefer the canonical
 * (top-level) instance — the one whose scopedId equals the bare id — falling
 * back to document order when no canonical match exists. This matches
 * getElement()'s resolution rule so removeElement / getElement agree on which
 * instance an ambiguous bare id targets.
 *
 * Scoped id ("hf-HOST/hf-LEAF", any depth): each segment narrows the search
 * into the subtree of the previous match. This unambiguously addresses an
 * element inside a sub-composition even when bare ids collide.
 */
export declare function resolveScoped(document: Document, id: string): Element | null;
/**
 * Bare leaf id from a scoped hf-id ("hf-HOST/hf-LEAF" → "hf-LEAF"; a bare id
 * passes through unchanged). The live DOM's `data-hf-id` attribute never
 * carries the host-chain prefix, so a consumer holding a scopedId (from
 * getElements()/getElement()) needs this to query the rendered DOM directly.
 */
export declare function bareId(scopedId: string): string;
/**
 * Returns true when this element starts a new sub-composition scope — i.e. it
 * is a host element (has data-composition-file) and is NOT the outerHTML
 * innerRoot of the SAME sub-composition (same dcf value as parent).
 *
 * outerHTML case: both host and innerRoot carry data-composition-file="sub.html".
 * The innerRoot has the SAME value as the host (its parent) → not a new boundary.
 * A genuine nested host inside a sub-comp has a DIFFERENT dcf value.
 */
export declare function isNewHostBoundary(el: Element): boolean;
/**
 * The elements carrying `data-composition-variables`, in the runtime's merge
 * order: `<html>`, then the composition root, whose entries win a shared id. A
 * wrapped template/fragment comp has a synthetic `<html>` that serialize()
 * strips, so only its root counts.
 */
export declare function declarationCarriers(document: Document, wrapped: boolean): Element[];
/**
 * Where a declaration op lands: the carrier that declares `id` (the root first,
 * as it wins), else the root if it carries declarations, else `<html>` (the
 * root div for wrapped comps).
 */
export declare function declarationElement(document: Document, wrapped: boolean, id?: string): Element | null;
export declare function findRoot(document: Document): Element | null;
export declare function toCamel(prop: string): string;
export declare function getElementStyles(el: Element): Record<string, string>;
export declare function setElementStyles(el: Element, updates: Record<string, string | null>): void;
/** Read the text target used by SDK setText. `<br>` line breaks are surfaced as
 *  "\n" so a multi-line leaf round-trips through setOwnText. */
export declare function getOwnText(el: Element): string;
/** Replace the SDK text target, keeping multi-child structure; false, writing nothing, on non-content. */
export declare function setOwnText(el: Element, text: string): boolean;
export declare function getStyleSheet(document: Document): string;
export declare function setStyleSheet(document: Document, css: string): void;
export declare function getGsapScripts(document: Document): string[];
export declare function findGsapScriptElement(document: Document): Element | null;
export declare function getGsapScript(document: Document): string | null;
export declare function setGsapScript(document: Document, newScript: string): void;
export declare function getSiblingIndex(el: Element): number;
