import { elementForHandle } from "../editingHandles.js";
import { CLIP_NODES } from "../clipNodes.js";
import { findPageCompositionRoot, isMountHost, isMountedCompositionRoot, mountedRootHost, } from "../flattenedRoot.js";
const NEVER_CLIPS = new Set([
    "html",
    "head",
    "body",
    "script",
    "style",
    "link",
    "meta",
    "template",
    "noscript",
]);
const isRootComposition = (element) => Boolean(element.ownerDocument && element === findPageCompositionRoot(element.ownerDocument));
const isProtectedRoot = (element) => isRootComposition(element) || isMountedCompositionRoot(element);
function wrapsProtectedRoot(element) {
    if (isMountHost(element))
        return false;
    for (const node of element.querySelectorAll("[data-composition-id], [data-hf-inner-root]")) {
        if (isRootComposition(node))
            return true;
        if (isMountedCompositionRoot(node)) {
            const host = mountedRootHost(node);
            if (!host || !element.contains(host))
                return true;
        }
    }
    return false;
}
export function isRemovableNode(element) {
    return Boolean(element &&
        !NEVER_CLIPS.has(element.localName) &&
        !isProtectedRoot(element) &&
        !wrapsProtectedRoot(element));
}
function removableClip(element) {
    return isRemovableNode(element) && element.matches(CLIP_NODES);
}
/** Deduplicates handles so a node inside another named node leaves with it and counts once. */
export function outermostElements(elements) {
    return [...new Set(elements)].filter((element, _, all) => !all.some((other) => other !== element && other.contains(element)));
}
/** Removes every named clip, or none when any handle is stale or names something that is not a clip. */
export function removeElements({ handles }) {
    const elements = handles.map(elementForHandle);
    if (!elements.every(removableClip))
        return { removed: 0 };
    const outermost = outermostElements(elements);
    for (const element of outermost)
        element.remove();
    return { removed: outermost.length };
}
