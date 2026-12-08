/**
 * Browser-only editing-affordance resolver. Reads live layout (getComputedStyle)
 * from a rendered element and combines it with the SDK model element to call the
 * pure core resolver. MUST NOT be imported on the static/Node SDK path — it
 * touches getComputedStyle and only resolves meaningfully against a laid-out DOM.
 */
import { resolveEditingAffordances } from "@hyperframes/core/editing";
export function resolveElementAffordances(liveEl, modelEl, ctx = {}) {
    const view = liveEl.ownerDocument.defaultView;
    const cs = view ? view.getComputedStyle(liveEl) : null;
    const computedStyles = cs
        ? {
            position: cs.getPropertyValue("position"),
            left: cs.getPropertyValue("left"),
            top: cs.getPropertyValue("top"),
            width: cs.getPropertyValue("width"),
            height: cs.getPropertyValue("height"),
            transform: cs.getPropertyValue("transform"),
        }
        : undefined;
    // Core reads position only from computedStyles; inlineStyles supplies the
    // authored left/top/width/height that override the computed layout.
    const inlineStyles = {
        left: liveEl.style.getPropertyValue("left"),
        top: liveEl.style.getPropertyValue("top"),
        width: liveEl.style.getPropertyValue("width"),
        height: liveEl.style.getPropertyValue("height"),
    };
    return resolveEditingAffordances({
        hasStableTarget: true,
        tag: liveEl.tagName.toLowerCase(),
        inlineStyles,
        computedStyles,
        isCompositionHost: ctx.isCompositionHost ?? false,
        isCompositionRoot: ctx.isCompositionRoot ?? false,
        isInsideLockedComposition: ctx.isInsideLockedComposition ?? false,
        isMasterView: ctx.isMasterView ?? false,
        existsInSource: modelEl != null,
        hasEditableText: modelEl?.text != null,
        hasTimingStart: modelEl ? modelEl.start != null : liveEl.hasAttribute("data-start"),
        animationCount: modelEl?.animationIds.length ?? 0,
        hasAudio: isAudibleVideo(liveEl),
    });
}
function isAudibleVideo(el) {
    if (el.tagName.toLowerCase() !== "video" || el.hasAttribute("muted"))
        return false;
    const hasAudio = el.getAttribute("data-has-audio");
    return hasAudio === null || hasAudio === "true";
}
