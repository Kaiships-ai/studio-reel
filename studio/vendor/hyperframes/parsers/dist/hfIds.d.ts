declare const EXCLUDED_TAGS: Set<string>;
declare const isNonContentElement: (el: {
    tagName: string;
}) => boolean;
declare function mintHfId(el: Element, assigned: Set<string>): string;
declare function isCompositionTemplate(el: Element): boolean;
/**
 * Walk document-order descendants, descending through composition templates
 * while keeping plain templates inert. linkedom's querySelectorAll does not
 * expose template contents, so callers that model the served composition use
 * this traversal instead.
 */
declare function walkCompositionDescendants(root: Document | Element, visit: (el: Element) => void): void;
declare function assignHfIds(body: Element): void;

declare function ensureHfIds(html: string): string;
/** ensureHfIds for a file someone edits: the same ids, inserted into the source text so nothing else in it changes.
 * Markup whose tags the parser did not keep one-to-one falls back to ensureHfIds. */
declare function stampHfIdsInPlace(html: string): string;

export { EXCLUDED_TAGS, assignHfIds, ensureHfIds, isCompositionTemplate, isNonContentElement, mintHfId, stampHfIdsInPlace, walkCompositionDescendants };
