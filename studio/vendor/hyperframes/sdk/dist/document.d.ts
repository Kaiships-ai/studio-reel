/**
 * SDK document model — adaptation layer on top of @hyperframes/core.
 *
 * F6 decision: SDK builds ON core, no parser duplication.
 * - ensureHfIds (from core) is the parse entry point: all construction starts here.
 * - DOMParser is NOT used (browser-only). linkedom is the node-safe primitive.
 * - ParsedHtml (core) is the Studio timeline view (timed elements only).
 *   HyperFramesElement is the editing view (ALL editable elements, with raw attrs).
 */
import type { HyperFramesElement, SdkDocument } from "./types.js";
/**
 * Every GSAP tween id `parseLocatedCached` finds in the script, with no DOM
 * matching at all — the same id space the server-side script ops
 * (removeAllKeyframesFromScript et al.) resolve against. Unlike
 * buildAnimationIdMap's per-element map, this never drops an id just because
 * its selector doesn't currently CSS-match a live element — that gap is what
 * caused a false animation_not_found divergence in the resolver-shadow
 * tripwire (a tween on a renamed/duplicate/scoped selector still resolves on
 * the server, which reads the script directly).
 */
export declare function parsedAnimationIds(script: string): Set<string>;
/**
 * Build the element tree from an already-parsed (hf-id-stamped) linkedom Document.
 * Walks the live DOM directly — no serialize/re-parse round trip. This is what
 * the session's query API uses against its mutable document.
 */
export declare function buildRoots(document: Document): HyperFramesElement[];
/**
 * Parse an HTML string into the SDK document model.
 * Calls ensureHfIds first so every element has a stable data-hf-id.
 * Uses linkedom — node-safe (works in agents, CI, server-side).
 */
export declare function buildDocument(html: string): SdkDocument;
/** Flat walk of the element tree — returns every element in document order */
export declare function flatElements(roots: readonly HyperFramesElement[]): HyperFramesElement[];
