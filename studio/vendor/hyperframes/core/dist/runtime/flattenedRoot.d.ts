import { findPageCompositionRoot } from "@hyperframes/parsers/sub-composition-validity";
export { findPageCompositionRoot };
/**
 * Shared between the build-time bundler (htmlBundler) and the runtime
 * composition loader: when a sub-composition's inner root is flattened into
 * its host, these timing/identity attributes must be stripped and the
 * authored id preserved as data — identical semantics in both worlds.
 */
export declare const FLATTENED_INNER_ROOT_STRIP_ATTRS: string[];
/** Strip timing attrs, demote the authored id, and mark the flattened root. */
export declare function markFlattenedInnerRoot(prepared: Element): void;
export declare function isMountHost(el: Element): boolean;
/** The mounted host owning a flattened or preserved sub-composition root, else null. */
export declare function mountedRootHost(node: Element): Element | null;
/** Whether `node` is a mounted sub-composition's own root (flattened or preserved). */
export declare function isMountedCompositionRoot(node: Element): boolean;
