/** The Layers walk `layers` answers; Studio walks a frame it scripts by the same rules. */
import { isRichTextFormattingTag } from "../utils/richTextSanitize.js";
import { isClipHiddenByRuntime } from "../studioPreviewMark.js";
import { MAX_QUERY_MATCHES } from "./editingElement.js";
import { elementForHandle, handleFor } from "./editingHandles.js";
import { isDomLayerElement } from "./editingTargets.js";
import { isElementNode } from "./domRealm.js";
export function isCompositionHost(el) {
    return el.hasAttribute("data-composition-src") || el.hasAttribute("data-composition-file");
}
export function hasOnlyFormattingChildren(element) {
    for (const child of Array.from(element.children)) {
        if (!isRichTextFormattingTag(child.tagName))
            return false;
        if (child.namespaceURI !== "http://www.w3.org/1999/xhtml")
            return false;
        // Formatting nests, and a structural child hidden inside a span is still structural.
        if (!hasOnlyFormattingChildren(child))
            return false;
    }
    return true;
}
/** What a Layers row tells a person an element is: its media tag, a group, text, or else a shape. */
export function layerKindOf(el, hasChildren) {
    const tag = el.tagName.toLowerCase();
    if (tag === "img" || tag === "picture")
        return "image";
    if (tag === "video")
        return "video";
    if (tag === "audio")
        return "audio";
    if (tag === "svg")
        return "vector";
    if (el.hasAttribute("data-hf-group") || isCompositionHost(el))
        return "group";
    if (hasOnlyFormattingChildren(el) && el.textContent?.trim())
        return "text";
    return hasChildren ? "group" : "shape";
}
/** The inline `z-index`, else the computed one; 0 for `auto` or none. */
export function elementZIndex(element) {
    const inline = element.style?.zIndex;
    if (inline && inline !== "auto") {
        const parsed = parseInt(inline, 10);
        if (Number.isFinite(parsed))
            return parsed;
    }
    const value = element.ownerDocument?.defaultView?.getComputedStyle(element).zIndex;
    if (!value || value === "auto")
        return 0;
    const parsed = parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : 0;
}
const layerChildren = (el) => Array.from(el.children).filter((child) => isElementNode(child) && isDomLayerElement(child)).length;
/** Every layer under `roots`, in document order, with its depth among layers. */
function walkLayers(roots, max = Number.POSITIVE_INFINITY) {
    const layers = [];
    let truncated = false;
    const visit = (el, depth) => {
        if (truncated || isClipHiddenByRuntime(el))
            return;
        const layer = isDomLayerElement(el);
        if (layer) {
            if (layers.length === max) {
                truncated = true;
                return;
            }
            layers.push({ element: el, depth, childCount: layerChildren(el) });
        }
        for (const child of Array.from(el.children)) {
            if (isElementNode(child))
                visit(child, layer ? depth + 1 : depth);
        }
    };
    for (const root of roots)
        if (isElementNode(root))
            visit(root, 0);
    return { layers, truncated };
}
/**
 * `layers`: the composition's layers, or the drilled-into group's when `group` names one, from the
 * `offset`th on. A `group` this page no longer has lists nothing, so Studio can leave the drill-in.
 */
export function layersOf(group, offset = 0) {
    const scope = group ? elementForHandle(group) : null;
    if (group && !scope)
        return { layers: [], truncated: false, missingGroup: true };
    const root = document.querySelector("[data-composition-id]") ?? document.documentElement;
    const roots = scope ? Array.from(scope.children) : root ? [root] : [];
    const walk = walkLayers(roots, offset + MAX_QUERY_MATCHES);
    return {
        truncated: walk.truncated,
        missingGroup: false,
        layers: walk.layers.slice(offset).map(({ element, depth, childCount }) => ({
            handle: handleFor(element),
            depth,
            childCount,
            zIndex: elementZIndex(element),
            kind: layerKindOf(element, childCount > 0),
        })),
    };
}
/**
 * Tags that never paint, so they take no z slot in a stacking family: audio (the qa-clean audio
 * element), script/style/link/meta, and template/noscript, whose markup a renumber must not touch.
 */
export const NON_PAINTING_TAGS = new Set([
    "AUDIO",
    "SCRIPT",
    "STYLE",
    "LINK",
    "META",
    "TEMPLATE",
    "NOSCRIPT",
]);
export function stackingFamily({ handle, }) {
    const element = elementForHandle(handle);
    const parent = element?.parentElement;
    if (!element || !parent)
        return { family: null, locked: false };
    const siblings = Array.from(parent.children).filter((child) => child === element || (isElementNode(child) && !NON_PAINTING_TAGS.has(child.tagName)));
    return {
        family: siblings.length > MAX_QUERY_MATCHES
            ? null
            : siblings.map((child) => ({
                handle: handleFor(child),
                zIndex: elementZIndex(child),
            })),
        locked: !!element.closest("[data-timeline-locked]"),
    };
}
