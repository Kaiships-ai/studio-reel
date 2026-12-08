// `watch-pointer`: while the parent's pointer rests on the frame, the frame hit-tests that point each animation frame
// and pushes the `pointer-targets` answer only when it changes, until a null point, pagehide, or the release. A hidden
// page pauses it.
import { portMap, postOnPort } from "../runtimePort.js";
import { EDITING_ELEMENT_HANDLE, MAX_ELEMENT_VALUE, MAX_POINT_STACK, } from "../editingElement.js";
import { swallow } from "../diagnostics.js";
import { pointerTargetsAt } from "../editingTargets.js";
export const MAX_POINTER_WATCHERS = 8;
export const MAX_POINT_SEQ = 2 ** 31 - 1;
const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
const keysAre = (value, keys) => isRecord(value) && Object.keys(value).sort().join() === keys;
const finite = (value) => Number.isFinite(value);
const isSeq = (value) => Number.isSafeInteger(value) && value >= 0 && value <= MAX_POINT_SEQ;
const seqOf = (fields) => (isSeq(fields.seq) ? { seq: fields.seq } : {});
export function parseWatchPointer(params) {
    if (!keysAre(params, "point") && !(keysAre(params, "point,seq") && isSeq(params.seq)))
        return null;
    const { point } = params;
    if (point === null)
        return { point: null };
    return keysAre(point, "x,y") && finite(point.x) && finite(point.y)
        ? { point: { x: point.x, y: point.y }, ...seqOf(params) }
        : null;
}
const isHit = (value) => keysAre(value, "handle,rect,tag") &&
    typeof value.handle === "string" &&
    EDITING_ELEMENT_HANDLE.test(value.handle) &&
    typeof value.tag === "string" &&
    value.tag.length <= MAX_ELEMENT_VALUE &&
    keysAre(value.rect, "height,width,x,y") &&
    [value.rect.x, value.rect.y, value.rect.width, value.rect.height].every(finite);
/** One pushed message off the port, or null for anything with a field it does not allow. */
export function pointerEvent(data, version) {
    const tagged = keysAre(data, "at,event,seq,stack,target,v") && isSeq(data.seq);
    if ((!tagged && !keysAre(data, "at,event,stack,target,v")) || data.v !== version)
        return null;
    const { at, target, stack } = data;
    if (data.event !== "pointer-targets" || !finite(at) || !Array.isArray(stack))
        return null;
    if (stack.length > MAX_POINT_STACK || !stack.every(isHit))
        return null;
    return target === null || isHit(target) ? { at, target, stack, ...seqOf(data) } : null;
}
const watches = portMap();
let wireVersion = 0;
let nextFrame = 0;
function check(port, watch, at) {
    const { target, stack } = pointerTargetsAt(watch.x, watch.y);
    const answer = JSON.stringify([target, stack]);
    if (answer === watch.last)
        return;
    watch.last = answer;
    try {
        const seq = watch.seq === undefined ? {} : { seq: watch.seq };
        postOnPort(port, { v: wireVersion, event: "pointer-targets", at, target, stack, ...seq });
    }
    catch {
        watches.delete(port);
    }
}
function checkAll() {
    nextFrame = 0;
    const at = performance.timeOrigin + performance.now();
    try {
        watches.forEach((watch, port) => check(port, watch, at));
    }
    catch (err) {
        swallow("watchPointer.check", err);
    }
    finally {
        schedule();
    }
}
function schedule() {
    if (watches.size() && !document.hidden) {
        nextFrame ||= requestAnimationFrame(checkAll);
        return;
    }
    if (nextFrame)
        cancelAnimationFrame(nextFrame);
    nextFrame = 0;
}
/** Stops `port`'s watch, or every watch when no port is named. */
export function stopWatchingPointer(port) {
    if (port)
        watches.delete(port);
    else
        watches.clear();
    schedule();
}
const stopAll = () => stopWatchingPointer();
export function watchPointer(port, { point, seq }, version) {
    if (!point)
        watches.delete(port);
    else if (watches.has(port) || watches.size() < MAX_POINTER_WATCHERS)
        watches.set(port, { x: point.x, y: point.y, last: null, seq });
    else
        throw new Error(`at most ${MAX_POINTER_WATCHERS} ports may watch the pointer`);
    wireVersion = version;
    window.addEventListener("pagehide", stopAll);
    // A hidden page checks nothing; its watch resumes when shown, so the parent never holds an answer it thinks is live.
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return { watching: point !== null };
}
