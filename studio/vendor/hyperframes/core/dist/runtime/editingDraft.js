/**
 * Gesture drafts for the editing channel. A parent that cannot script the frame draws a drag or a
 * resize here, on the element's inline style, so the preview moves with the pointer. What the
 * element had before its first draft is kept until the parent ends the draft or the frame loads again.
 */
import { redrawGsapTimelineAt, seekGsapTimeline } from "./adapters/gsap.js";
import { isStylableElement } from "./domRealm.js";
import { elementForHandle } from "./editingHandles.js";
import { revealClip } from "./clipReveal.js";
import { clearDragChrome, drawDragChrome } from "./editing/dragChrome.js";
import { computedTranslateAxes, DRAFT_DRAWN, movedTranslate, SIZE_PROPERTIES, writeDrawnSize, } from "./drawnBox.js";
const frameGsap = () => window.gsap;
/** The film's own timeline, as the unsealed recorder finds it: Studio's `__proxied` mark is no timeline. */
function rootTimeline() {
    const timelines = window
        .__timelines;
    const found = Object.entries(timelines ?? {}).find(([key, value]) => key !== "__proxied" && typeof value?.seek === "function");
    return found?.[1] ?? null;
}
const before = new WeakMap();
const liveDrafts = new Map();
let lastDraft = 0;
function beforeOf(element) {
    let saved = before.get(element);
    if (!saved) {
        const { style } = element;
        saved = {
            draft: ++lastDraft,
            inline: DRAFT_DRAWN.map((name) => [
                name,
                style.getPropertyValue(name),
                style.getPropertyPriority(name),
            ]),
            translate: computedTranslateAxes(element),
        };
        before.set(element, saved);
    }
    return saved;
}
function restore(element, names) {
    const saved = before.get(element);
    for (const [name, value, priority] of saved?.inline ?? []) {
        if (!names.includes(name) || (name === "transform" && !saved?.drewTransform))
            continue;
        if (value)
            element.style.setProperty(name, value, priority);
        else
            element.style.removeProperty(name);
    }
}
function writeDrawnTranslate(element, saved, value) {
    element.style.setProperty("translate", value);
    saved.drawnTranslate = element.style.getPropertyValue("translate");
}
function drawTranslate(element, offset) {
    const saved = beforeOf(element);
    if (offset.route !== "gsap")
        return writeDrawnTranslate(element, saved, movedTranslate(saved.translate, offset));
    const gsap = frameGsap();
    const read = (axis) => Number(gsap?.getProperty?.(element, axis)) || 0;
    saved.gsapPosition ??= { x: read("x"), y: read("y") };
    writeDrawnTranslate(element, saved, "none");
    gsap?.set?.(element, { x: offset.x, y: offset.y });
}
export function rebaseDrawnPosition(element, props) {
    const saved = before.get(element);
    const moved = ["x", "y"].filter((axis) => Number.isFinite(props[axis]));
    if (!moved.length || !isStylableElement(element))
        return;
    if (!saved)
        element.style.setProperty("translate", "none");
    for (const entry of saved?.inline ?? [])
        if (entry[0] === "translate")
            [entry[1], entry[2]] = ["none", ""];
    for (const axis of moved)
        if (saved?.gsapPosition)
            saved.gsapPosition[axis] = props[axis];
}
function restoreGsapPosition(element) {
    const { gsapPosition } = before.get(element) ?? {};
    if (gsapPosition)
        frameGsap()?.set?.(element, { ...gsapPosition });
}
function redrawTimelines() {
    const timelines = Object.values(window.__timelines ?? {});
    for (const timeline of timelines) {
        const time = timeline.totalTime?.();
        if (typeof time !== "number")
            continue;
        seekGsapTimeline(timeline, 0, true);
        seekGsapTimeline(timeline, time, true);
    }
}
function drawSize(element, size) {
    beforeOf(element);
    writeDrawnSize(element.style, size);
}
function restoreGsapRotation(element) {
    const rotation = before.get(element)?.gsapRotation;
    if (rotation !== undefined)
        frameGsap()?.set?.(element, { rotation });
}
function drawRotate(element, rotate) {
    const saved = beforeOf(element);
    if (!rotate) {
        restore(element, ["rotate", "transform"]);
        saved.drewTransform = false;
        return restoreGsapRotation(element);
    }
    if (rotate.route === "css")
        return void element.style.setProperty("rotate", `${rotate.angle}deg`);
    if (rotate.route === "transform") {
        saved.drewTransform = true;
        return void element.style.setProperty("transform", rotate.value);
    }
    const gsap = frameGsap();
    saved.gsapRotation ??= Number(gsap?.getProperty?.(element, "rotation")) || 0;
    element.style.setProperty("rotate", "none");
    gsap?.set?.(element, { rotation: rotate.angle });
}
function drawProps(element, values) {
    const saved = beforeOf(element);
    element.style.setProperty("translate", "none");
    frameGsap()?.set?.(element, { ...values });
    saved.putMarkBack ??= revealClip(element);
    saved.propsSet = [...new Set([...(saved.propsSet ?? []), ...Object.keys(values)])];
}
function clearProps(element, saved) {
    restore(element, DRAFT_DRAWN);
    saved.putMarkBack?.();
    if (saved.propsSet?.length)
        frameGsap()?.set?.(element, { clearProps: saved.propsSet.join(",") });
    const timeline = rootTimeline();
    if (!timeline)
        return;
    redrawGsapTimelineAt(timeline, timeline.time());
    putLiveDraftsBack();
}
function settleTranslateUnderGsap(element) {
    restore(element, ["translate"]);
    const under = getComputedStyle(element).getPropertyValue("translate");
    if (under && under !== "none")
        element.style.setProperty("translate", "none");
}
function dropDrawnTranslate(element, saved) {
    if (saved.gsapPosition !== undefined)
        return settleTranslateUnderGsap(element);
    if (element.style.getPropertyValue("translate") === saved.drawnTranslate)
        restore(element, ["translate"]);
}
function end(element, ending) {
    const saved = before.get(element);
    if (!saved || ("draft" in ending && ending.draft !== saved.draft))
        return false;
    liveDrafts.delete(element);
    if (ending.end === "clear")
        clearProps(element, saved);
    if (ending.end === "restore") {
        restore(element, DRAFT_DRAWN);
        restoreGsapPosition(element);
        restoreGsapRotation(element);
    }
    if (ending.end === "keep-size")
        dropDrawnTranslate(element, saved);
    before.delete(element);
    return ending.end === "restore";
}
function carriedRotate(last, draft) {
    return !("rotate" in draft) && "rotate" in last ? { rotate: last.rotate } : {};
}
function mergedProps(last, draft) {
    if (!last.props || !draft.props)
        return {};
    return { props: { ...draft.props, values: { ...last.props.values, ...draft.props.values } } };
}
function liveDraftOf(last, draft) {
    if (!last || "end" in last || "end" in draft)
        return draft;
    return { ...draft, ...carriedRotate(last, draft), ...mergedProps(last, draft) };
}
const draftDraws = (element, part) => {
    const draft = liveDrafts.get(element);
    return !!draft && !("end" in draft) && !!(draft.props || draft[part]);
};
function apply(element, draft) {
    if ("end" in draft)
        return end(element, draft);
    liveDrafts.set(element, liveDraftOf(liveDrafts.get(element), draft));
    (window.__hf ??= {}).draftDraws = draftDraws;
    if ("rotate" in draft)
        drawRotate(element, draft.rotate ?? null);
    if (draft.translate)
        drawTranslate(element, draft.translate);
    else
        restore(element, ["translate"]);
    if (draft.size)
        drawSize(element, draft.size);
    else
        restore(element, SIZE_PROPERTIES);
    if (draft.props) {
        rootTimeline()?.seek(draft.props.seconds);
        drawProps(element, draft.props.values);
    }
    return false;
}
/** Draws only the parts a live draft carries, so a replay never resets what it leaves out. */
function redrawOwned(element, draft) {
    if ("rotate" in draft && draft.rotate)
        drawRotate(element, draft.rotate);
    if (draft.translate)
        drawTranslate(element, draft.translate);
    if (draft.size)
        drawSize(element, draft.size);
    if (draft.props)
        drawProps(element, draft.props.values);
}
function putLiveDraftsBack() {
    for (const [element, draft] of liveDrafts) {
        if (element.isConnected && !("end" in draft))
            redrawOwned(element, draft);
        else
            liveDrafts.delete(element);
    }
}
function redrawKeepingLiveDrafts() {
    redrawTimelines();
    putLiveDraftsBack();
}
/** Applies each draft in order, then `chrome`; one for an element this load no longer has is skipped. */
export function drawDrafts(drafts, chrome) {
    let drawn = 0;
    let restored = false;
    const numbers = {};
    for (const draft of drafts) {
        const element = elementForHandle(draft.handle);
        if (!isStylableElement(element))
            continue;
        restored = apply(element, draft) || restored;
        drawn++;
        const saved = before.get(element);
        if (saved)
            numbers[draft.handle] = saved.draft;
    }
    if (restored)
        redrawKeepingLiveDrafts();
    if (chrome === undefined) {
        if (!liveDrafts.size)
            clearDragChrome();
        return { drawn, drafts: numbers };
    }
    return { drawn, drafts: numbers, chromeDrawn: drawDragChrome(chrome) };
}
