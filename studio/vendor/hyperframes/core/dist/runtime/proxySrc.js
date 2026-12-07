/** Media elements swapped to their proxy, each with the src attribute it had before the swap. */
export const swappedElements = new WeakMap();
const openedAtInPoint = new WeakMap();
export const inPointOf = (el) => openedAtInPoint.get(el);
export const heldForCopy = new WeakMap();
export function recordOpenedAtInPoint(el, authored, written, holdsWhenIdle = openedAtInPoint.get(el)?.holdsWhenIdle ?? false) {
    openedAtInPoint.set(el, { authored, written, holdsWhenIdle });
}
/** True for a clip the runtime holds whenever it is not due, while its src is still the runtime's. */
export function holdsWhenIdle(el) {
    return isOpenedAtInPoint(el) && openedAtInPoint.get(el).holdsWhenIdle;
}
/** True while the src is still the one the runtime wrote: a script or binding that sets another ends it. */
function isOpenedAtInPoint(el) {
    const record = openedAtInPoint.get(el);
    return record !== undefined && record.written === el.getAttribute("src");
}
export function isHeldUntilDue(el) {
    return isOpenedAtInPoint(el) && openedAtInPoint.get(el).written === null;
}
/** The src the author wrote for a clip the runtime opened or holds. */
export function authoredSrcOf(el) {
    return openedAtInPoint.get(el)?.authored ?? null;
}
export function unproxiedSrc(el) {
    if (swappedElements.has(el))
        return swappedElements.get(el) ?? null;
    return isOpenedAtInPoint(el) ? openedAtInPoint.get(el).authored : el.getAttribute("src");
}
/** Videos showing a still of their last frame as poster across a copy swap: the poster they had before, and when. */
export const heldPosters = new WeakMap();
export function unheldPoster(el) {
    return heldPosters.has(el) ? (heldPosters.get(el)?.poster ?? null) : el.getAttribute("poster");
}
const STILL_STANDS_IN_MS = 2000;
/** The video shows a still while its new copy loads, so the film need not wait for it. */
export function stillStandsIn(el) {
    const held = heldPosters.get(el);
    return held !== undefined && performance.now() - held.since < STILL_STANDS_IN_MS;
}
