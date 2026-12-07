// `watch-geometry`: the frame pushes the named elements' `geometry` fields once per animation frame,
// stamped on the clock both windows share, until an empty list, the page hiding, or the parent's release.
import { portMap, postOnPort } from "../runtimePort.js";
import { EDITING_ELEMENT_HANDLE, MAX_DRAFT_PX, MAX_ELEMENT_ENTRIES, MAX_ELEMENT_VALUE, } from "../editingElement.js";
import { swallow } from "../diagnostics.js";
import { elementGeometry } from "../editingGeometry.js";
export const MAX_WATCHED_GEOMETRY = 32;
export const MAX_GEOMETRY_WATCHERS = 8;
const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
const keysAre = (value, keys) => isRecord(value) && Object.keys(value).sort().join() === keys;
const finite = (value) => Number.isFinite(value);
const finiteOrNull = (value) => value === null || finite(value);
export function parseWatchGeometry(params) {
    if (!keysAre(params, "handles") || !Array.isArray(params.handles))
        return null;
    const { handles } = params;
    if (handles.length > MAX_WATCHED_GEOMETRY)
        return null;
    const valid = handles.every((h) => typeof h === "string" && EDITING_ELEMENT_HANDLE.test(h));
    return valid ? { handles } : null;
}
const isRect = (value) => keysAre(value, "height,width,x,y") && [value.x, value.y, value.width, value.height].every(finite);
const isPoint = (value) => keysAre(value, "x,y") && finite(value.x) && finite(value.y);
const isCorners = (value) => value === null || (keysAre(value, "ne,nw,se,sw") && Object.values(value).every(isPoint));
const isSource = (value) => value === null ||
    (keysAre(value, "declaredHeight,declaredWidth,height,width") &&
        finite(value.width) &&
        finite(value.height) &&
        finiteOrNull(value.declaredWidth) &&
        finiteOrNull(value.declaredHeight));
const isClipPath = (value) => value === null || (typeof value === "string" && value.length <= MAX_ELEMENT_VALUE);
const isLayout = (value) => keysAre(value, "height,width") &&
    [value.width, value.height].every((side) => finite(side) && side >= 0 && side <= MAX_DRAFT_PX);
const isMembers = (value) => value === null ||
    (Array.isArray(value) && value.length <= MAX_ELEMENT_ENTRIES && value.every(isRect));
function isGeometry(value) {
    if (!keysAre(value, "angle,clipPath,corners,layout,members,rect,source,visible"))
        return false;
    return (isRect(value.rect) &&
        isLayout(value.layout) &&
        finite(value.angle) &&
        isCorners(value.corners) &&
        isSource(value.source) &&
        isClipPath(value.clipPath) &&
        typeof value.visible === "boolean" &&
        isMembers(value.members));
}
/** One pushed message off the port, or null for anything with a field it does not allow. */
export function geometryEvent(data, version) {
    if (!keysAre(data, "at,elements,event,v") || data.v !== version || data.event !== "geometry") {
        return null;
    }
    const { at, elements } = data;
    if (!finite(at) || !Array.isArray(elements) || elements.length > MAX_WATCHED_GEOMETRY)
        return null;
    return elements.every((e) => e === null || isGeometry(e)) ? { at, elements } : null;
}
const watches = portMap();
let wireVersion = 0;
function pushTo(port, handles, at) {
    const { elements } = elementGeometry(handles, undefined);
    try {
        postOnPort(port, { v: wireVersion, event: "geometry", at, elements });
    }
    catch {
        watches.delete(port);
    }
}
function push() {
    observer?.unobserve(document.documentElement);
    observing = false;
    const at = performance.timeOrigin + performance.now();
    try {
        watches.forEach((handles, port) => pushTo(port, handles, at));
    }
    catch (err) {
        swallow("watchGeometry.push", err);
    }
    finally {
        schedule();
    }
}
// The measure runs in the frame's ResizeObserver step: after every rAF callback and layout, just before paint.
// observe() resets the last reported size, so the root reports once each frame it is observed, resized or not.
// A frame with no size has nothing to report: a hidden frame's pushes pause until it gets one.
let observer = null;
let observing = false;
let nextFrame = 0;
function observeThisFrame() {
    nextFrame = 0;
    if (!watches.size())
        return;
    observer ??= new ResizeObserver(push);
    observer.observe(document.documentElement);
    observing = true;
}
function schedule() {
    if (watches.size() && !nextFrame && !observing)
        nextFrame = requestAnimationFrame(observeThisFrame);
    if (watches.size())
        return;
    if (nextFrame)
        cancelAnimationFrame(nextFrame);
    if (observing)
        observer?.unobserve(document.documentElement);
    nextFrame = 0;
    observing = false;
}
/** Stops `port`'s watch, or every watch when no port is named. */
export function stopWatchingGeometry(port) {
    if (port)
        watches.delete(port);
    else
        watches.clear();
    schedule();
}
const stopAll = () => stopWatchingGeometry();
export function watchGeometry(port, { handles }, version) {
    if (!handles.length)
        watches.delete(port);
    else if (watches.has(port) || watches.size() < MAX_GEOMETRY_WATCHERS)
        watches.set(port, handles);
    else
        throw new Error(`at most ${MAX_GEOMETRY_WATCHERS} ports may watch geometry`);
    wireVersion = version;
    window.addEventListener("pagehide", stopAll);
    schedule();
    return { watching: handles.length };
}
