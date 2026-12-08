import { geometryEvent, parseWatchGeometry, } from "./editing/watchGeometry.js";
import { parseWatchPointer, pointerEvent, } from "./editing/watchPointer.js";
import { EDITING_ELEMENT_HANDLE, MAX_DESCRIBE_HANDLES, MAX_DRAFT_PX, } from "./editingElement.js";
import { parseGsapSet } from "./editing/gsapSet.js";
import { parsePatchTweensRequest } from "./editing/patchTween.js";
import { parseDraftEnd } from "./editingDraftEnd.js";
import { parseDragChrome } from "./editing/dragChrome.js";
import { parseRestoreAttributesRerun, parseSoftReload, } from "./editing/softReload.js";
import { parseHoldScenes, parseMarkScenesStale, parseSwapScenes, } from "./editing/scenes.js";
import { parseLiveRetime, } from "./editing/liveRetime.js";
import { wallClearTimeout, wallSetTimeout } from "./wallClock.js";
import { parseCombo } from "../keyCombo.js";
import { captionWordsParams, } from "./editing/captionWords.js";
import { captionTransformParams, } from "./editing/captionTransform.js";
import { parseColorGradingStatusParams, } from "./editing/color-grading-status.js";
import { parseColorGradingPreviewsParams, } from "./editing/color-grading-previews.js";
import { parseColorGradingPlaybackParams, } from "./editing/color-grading-playback.js";
import { parseAssignAudioGroup } from "./editing/assignAudioGroup.js";
import { parseAudioMeter } from "./editing/audioMeter.js";
import { parseSetAudioGroupAttribute, } from "./editing/setAudioGroupAttribute.js";
import { parseEditElement, } from "./editing/editElement.js";
import { parseStageMeasureParams, } from "./editing/stageMeasure.js";
import { parseStageActParams, stageActReadyEvent, stageInputEvent, } from "./editing/stageAct.js";
import { parseTextEdit, textEditAwayEvent, textEditEndedEvent, textEditSelectionEvent, } from "./editing/textEdit.js";
import { canvasKeyActionEvent, parseArmCanvasKeys, parseResolveCanvasKeyAction, } from "./editing/canvasKeys.js";
export { buildStableSelector, escapeCssString, getPreferredClassSelector, isEditableTextLeaf, readElementSource, readTextLayer, EDITING_ELEMENT_HANDLE, MAX_DESCRIBE_HANDLES, MAX_ELEMENT_ENTRIES, MAX_ELEMENT_TEXT, MAX_ELEMENT_VALUE, MAX_TIMELINE_TEXT, MAX_POINT_STACK, MAX_QUERY_MATCHES, MAX_SOURCE_GROUPS, isStableSelector, } from "./editingElement.js";
export { elementCornerPoints, isElementVisibleThroughAncestors, readElementTransformSnapshot, rotationDegreesFromMatrix, snapCandidates, MAX_GEOMETRY_CHILDREN, MAX_SNAP_TARGETS, ROTATION_GATE_EPSILON_DEG, } from "./editingGeometry.js";
export { MAX_CAPTION_TRANSFORM } from "./editing/captionTransform.js";
export { MAX_EDIT_ENTRIES } from "./editing/editElement.js";
export { MAX_DRAG_CHROME_BYTES, MAX_DRAG_CHROME_NODES, parseDragChrome, } from "./editing/dragChrome.js";
export { MAX_FONT_FACES } from "./editing/textStyleReads.js";
export { MAX_STAGE_CLIP_KEYS, MAX_STAGE_ITEMS, } from "./editing/stageMeasure.js";
export { isStageColour, MAX_STAGE_ACTS, readStageActHeld, readStageRect, STAGE_ACT_BORROWS, STAGE_ACT_STYLES, } from "./editing/stageAct.js";
export { MAX_STAGE_GHOST_MARKUP } from "./editing/stageGhost.js";
export { rotateBy, scaleBy, translateBy } from "./editing/transformValues.js";
export { MAX_SNAPSHOT_CHANNELS, MAX_SNAPSHOT_FIELDS, MAX_SNAPSHOT_TARGETS, MAX_SNAPSHOT_TEXT, MAX_SNAPSHOT_TWEENS, MAX_VARS_DEPTH, TARGET_FIELDS, TIMELINE_FIELDS, } from "./editing/gsapSnapshotLimits.js";
export { compositionPoint, coversComposition, isDomLayerElement, isInspectableLayerElement, pointerTarget, pointerTargets, resolveAllVisualDomEditTargets, resolveLayerSelector, } from "./editingTargets.js";
export { elementZIndex, hasOnlyFormattingChildren, NON_PAINTING_TAGS, isCompositionHost, layerKindOf, } from "./editingLayers.js";
export const EDITING_PROTOCOL_VERSION = 1;
export const DRAFT_CHROME = "draft-chrome";
/** Parent to frame, on the window: the ask every released editor sends; the runtime answers with a fresh port. */
export const EDITING_CONNECT = "editing-connect";
/** Frame to parent, on the window, once per page as the runtime loads: carries its port in the transfer list. */
export const EDITING_PORT = "editing-port";
export const EDITING_REQUEST_KINDS = [
    "hello",
    "runtime-snapshot",
    "wait-for-seek",
    "set-loop-start",
    "computed-styles",
    "authored-styles",
    "font-faces",
    "elements-at-point",
    "pointer-targets",
    "describe",
    "ancestors",
    "query",
    "geometry",
    "layers",
    "draft",
    "gesture-start",
    "gesture-base",
    "console-errors",
    "watch-keys",
    "restore-attributes",
    "caption-words",
    "caption-transform",
    "color-grading-status",
    "color-grading-previews",
    "color-grading-playback",
    "watch-geometry",
    "watch-pointer",
    "audio-meter",
    "document-markup",
    "set-audio-group-attribute",
    "assign-audio-group",
    "gsap-snapshot",
    "motion-path-home",
    "max-z-index",
    "crop-lift",
    "edit-element",
    "remove-elements",
    "stacking-family",
    "gsap-set",
    "patch-tweens",
    "soft-reload",
    "hold-scenes",
    "mark-scenes-stale",
    "swap-scenes",
    "live-retime",
    "rebind-timing",
    "assets-unloaded",
    "text-edit",
    "serve-paused-frames",
    "frame-presented",
    "arm-canvas-keys",
    "resolve-canvas-key-action",
    "stage-measure",
    "stage-act",
];
export { MAX_DRAFT_PX };
export const EDITING_REQUEST_TIMEOUT_MS = 5_000;
export const MAX_DRAFT_DEG = 36_000;
export const MAX_WATCHED_KEYS = 32;
export const DRAFT_GSAP_PROPS = [
    "x",
    "y",
    "opacity",
    "scale",
    "rotation",
    "rotationX",
    "rotationY",
    "z",
];
const MAX_FRAME_PRESENTED_WAIT_MS = 15_000;
export function isPlainRecord(value) {
    return Object.prototype.toString.call(value) === "[object Object]";
}
const MAX_SELECTOR_LENGTH = 2_000;
const MAX_STYLE_PROPERTIES = 64;
const MAX_STYLE_PROPERTY_LENGTH = 256;
const STYLE_PROPERTY = /^(?:[a-z][a-z0-9-]*|--[\w\u0080-\uffff-]+)$/;
const hasKeys = (params, keys) => isPlainRecord(params) && Object.keys(params).sort().join() === keys;
const noParams = (params) => params === undefined || (isPlainRecord(params) && Object.keys(params).length === 0) ? {} : null;
function parseFramePresented(params) {
    if (noParams(params))
        return {};
    if (!hasKeys(params, "waitMs"))
        return null;
    const { waitMs } = params;
    const bounded = typeof waitMs === "number" &&
        Number.isFinite(waitMs) &&
        waitMs > 0 &&
        waitMs <= MAX_FRAME_PRESENTED_WAIT_MS;
    return bounded ? { waitMs } : null;
}
const clientWaitPastFrameDeadline = (kind, params) => kind === "frame-presented" && isPlainRecord(params) && typeof params.waitMs === "number"
    ? params.waitMs + 1_000
    : 0;
const isSelector = (value) => typeof value === "string" && value.length > 0 && value.length <= MAX_SELECTOR_LENGTH;
const isHandle = (value) => typeof value === "string" && EDITING_ELEMENT_HANDLE.test(value);
function styleTarget(params) {
    const keys = Object.keys(params).sort().join();
    const { selector, handle, every, properties } = params;
    if (keys === "properties,selector" && isSelector(selector))
        return { selector };
    if (keys === "every,properties,selector" && every === true && isSelector(selector))
        return everyMatchProperties(properties) ? { selector, every } : null;
    return keys === "handle,properties" && isHandle(handle) ? { handle } : null;
}
const EVERY_MATCH_STYLES = ["display"];
const everyMatchProperties = (properties) => Array.isArray(properties) && properties.every((name) => EVERY_MATCH_STYLES.includes(name));
function styleProperties(properties) {
    if (!Array.isArray(properties) || properties.length > MAX_STYLE_PROPERTIES)
        return null;
    const names = properties.filter((name) => typeof name === "string" &&
        name.length <= MAX_STYLE_PROPERTY_LENGTH &&
        STYLE_PROPERTY.test(name));
    return names.length === properties.length ? names : null;
}
function handleList(params) {
    if (!hasKeys(params, "handles") || !Array.isArray(params.handles))
        return null;
    const { handles } = params;
    if (!handles.length || handles.length > MAX_DESCRIBE_HANDLES)
        return null;
    return handles.every(isHandle) ? { handles } : null;
}
function point(params) {
    if (!hasKeys(params, "x,y"))
        return null;
    const { x, y } = params;
    return Number.isFinite(x) && Number.isFinite(y) ? { x: x, y: y } : null;
}
const isOffset = (value) => Number.isSafeInteger(value) && value >= 0;
function layerParams(params) {
    if (!isPlainRecord(params))
        return null;
    const { group, offset, ...rest } = params;
    const valid = [
        Object.keys(rest).length === 0,
        group === undefined || isHandle(group),
        offset === undefined || isOffset(offset),
    ];
    if (valid.includes(false))
        return null;
    return { ...(isHandle(group) && { group }), ...(isOffset(offset) && { offset }) };
}
const isDraftPx = (value, min) => Number.isFinite(value) && value >= min && Math.abs(value) <= MAX_DRAFT_PX;
function draftPart(value, keys, min) {
    if (value === null)
        return true;
    if (!hasKeys(value, keys))
        return false;
    return keys.split(",").every((key) => isDraftPx(value[key], min));
}
const TRANSFORM_CALL = /^(?:(?:translate|scale|rotate)(?:[XYZ]|3d)?|skew[XY]?|matrix(?:3d)?|perspective|calc|var|min|max|clamp)$/;
const INNER_CALL = /([\w-]+)\(([\w\s.,%+\-*/]*)\)/g;
// Innermost known calls fold to a token until none is left: an unclosed paren or a comment never folds.
export function isTransformList(value) {
    if (typeof value !== "string" || value.length > 512 || value.includes("/*"))
        return false;
    let rest = value;
    for (let last = ""; rest !== last;) {
        last = rest;
        rest = rest.replace(INNER_CALL, (call, name) => TRANSFORM_CALL.test(name) ? "0" : call);
    }
    return /^[\s0]*$/.test(rest);
}
const isRotateRoute = (value) => (hasKeys(value, "angle,route") && (value.route === "css" || value.route === "gsap")) ||
    (hasKeys(value, "angle,route,value") &&
        value.route === "transform" &&
        isTransformList(value.value));
function draftTranslate(value) {
    if (!hasKeys(value, "route,x,y"))
        return draftPart(value, "x,y", -MAX_DRAFT_PX);
    return (value.route === "gsap" && isDraftPx(value.x, -MAX_DRAFT_PX) && isDraftPx(value.y, -MAX_DRAFT_PX));
}
function draftRotate(value) {
    if (value === undefined || value === null)
        return true;
    if (!isRotateRoute(value))
        return false;
    return Number.isFinite(value.angle) && Math.abs(value.angle) <= MAX_DRAFT_DEG;
}
function draftEntry(value) {
    if (!isPlainRecord(value) || !isHandle(value.handle))
        return null;
    if ("end" in value)
        return parseDraftEnd(value);
    return drawnParts(value) ? value : null;
}
function drawnParts(value) {
    const { handle: _handle, translate, size, rotate, props, ...rest } = value;
    if (Object.keys(rest).length || !("translate" in value) || !("size" in value))
        return false;
    const parts = [
        draftTranslate(translate),
        draftPart(size, "height,width", 0),
        draftRotate(rotate),
    ];
    return !parts.includes(false) && draftPropsWithOneXYWriter(props, translate);
}
const isPropsShape = (value) => hasKeys(value, "seconds,values") &&
    isPlainRecord(value.values) &&
    Number.isFinite(value.seconds) &&
    value.seconds >= 0;
const isDraftValue = ([key, value]) => DRAFT_GSAP_PROPS.includes(key) && isDraftPx(value, -MAX_DRAFT_PX);
const setsPosition = (keys) => keys.includes("x") || keys.includes("y");
function draftPropsWithOneXYWriter(value, translate) {
    if (value === undefined || value === null)
        return true;
    if (!isPropsShape(value))
        return false;
    const entries = Object.entries(value.values);
    if (!entries.length || (translate !== null && setsPosition(entries.map(([key]) => key))))
        return false;
    return entries.every(isDraftValue);
}
function gsapSetWithDrafts(params) {
    if (!isPlainRecord(params) || !("drafts" in params))
        return parseGsapSet(params);
    const { drafts, ...set } = params;
    const parsed = parseGsapSet(set);
    const drawn = draftsOnly({ drafts });
    return parsed && drawn ? { ...parsed, drafts: drawn.drafts } : null;
}
function draftList(params) {
    if (!isPlainRecord(params) || !("chrome" in params))
        return draftsOnly(params);
    const { chrome, ...rest } = params;
    const drawn = draftsOnly(rest, true);
    const parsed = parseDragChrome(chrome);
    return drawn && parsed !== undefined ? { ...drawn, chrome: parsed } : null;
}
function draftsOnly(params, chromeOnly = false) {
    if (!hasKeys(params, "drafts") || !Array.isArray(params.drafts))
        return null;
    const { drafts } = params;
    if ((!drafts.length && !chromeOnly) || drafts.length > MAX_DESCRIBE_HANDLES)
        return null;
    const parsed = drafts.map(draftEntry);
    return parsed.includes(null) ? null : { drafts: parsed };
}
const MAX_COMBO_LENGTH = 64;
function comboList(params) {
    if (!hasKeys(params, "combos") || !Array.isArray(params.combos))
        return null;
    const { combos } = params;
    if (combos.length > MAX_WATCHED_KEYS)
        return null;
    const valid = combos.every((combo) => typeof combo === "string" && combo.length <= MAX_COMBO_LENGTH && parseCombo(combo));
    return valid ? { combos } : null;
}
const KEY_EVENT_FIELDS = "altKey,code,ctrlKey,key,metaKey,repeat,shiftKey,type";
const KEY_FLAGS = ["altKey", "ctrlKey", "metaKey", "shiftKey", "repeat"];
function keyEvent(value) {
    if (!hasKeys(value, KEY_EVENT_FIELDS))
        return null;
    const { type, key, code } = value;
    if (type !== "keydown" && type !== "keyup")
        return null;
    const short = (text) => typeof text === "string" && text.length <= MAX_COMBO_LENGTH;
    if (!short(key) || !short(code))
        return null;
    return KEY_FLAGS.every((flag) => typeof value[flag] === "boolean")
        ? value
        : null;
}
const PARAM_PARSERS = {
    hello: noParams,
    "runtime-snapshot": noParams,
    "wait-for-seek": noParams,
    "set-loop-start": (params) => {
        if (!isPlainRecord(params) || Object.keys(params).join() !== "seconds")
            return null;
        const { seconds } = params;
        if (seconds === null)
            return { seconds };
        return typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0
            ? { seconds }
            : null;
    },
    "computed-styles": (params) => {
        if (!isPlainRecord(params))
            return null;
        const target = styleTarget(params);
        const properties = styleProperties(params.properties);
        return target && properties ? { ...target, properties } : null;
    },
    "authored-styles": (params) => {
        if (!hasKeys(params, "handle,properties") || !isHandle(params.handle))
            return null;
        const properties = styleProperties(params.properties);
        return properties?.length ? { handle: params.handle, properties } : null;
    },
    "font-faces": noParams,
    "elements-at-point": point,
    "pointer-targets": point,
    describe: handleList,
    ancestors: handleList,
    query: (params) => hasKeys(params, "selector") && isSelector(params.selector)
        ? { selector: params.selector }
        : null,
    geometry: (params) => {
        if (!isPlainRecord(params))
            return null;
        const { children, ...rest } = params;
        const list = handleList(rest);
        if (!list || !("children" in params))
            return list;
        return isHandle(children) ? { ...list, children } : null;
    },
    layers: (params) => noParams(params) ?? layerParams(params),
    draft: draftList,
    "gesture-start": handleList,
    "gesture-base": handleList,
    "console-errors": (params) => hasKeys(params, "from") && isOffset(params.from) ? { from: params.from } : null,
    "watch-keys": comboList,
    "restore-attributes": parseRestoreAttributesRerun,
    "caption-words": captionWordsParams,
    "caption-transform": captionTransformParams,
    "color-grading-status": parseColorGradingStatusParams,
    "color-grading-previews": parseColorGradingPreviewsParams,
    "color-grading-playback": parseColorGradingPlaybackParams,
    "watch-geometry": parseWatchGeometry,
    "watch-pointer": parseWatchPointer,
    "audio-meter": parseAudioMeter,
    "document-markup": noParams,
    "set-audio-group-attribute": parseSetAudioGroupAttribute,
    "assign-audio-group": parseAssignAudioGroup,
    "gsap-snapshot": noParams,
    "motion-path-home": (params) => hasKeys(params, "selector") && isSelector(params.selector)
        ? { selector: params.selector }
        : null,
    "max-z-index": noParams,
    "crop-lift": (params) => hasKeys(params, "handle,lift") && isHandle(params.handle) && typeof params.lift === "boolean"
        ? { handle: params.handle, lift: params.lift }
        : null,
    "edit-element": parseEditElement,
    "remove-elements": handleList,
    "stacking-family": (params) => hasKeys(params, "handle") && isHandle(params.handle) ? { handle: params.handle } : null,
    "gsap-set": gsapSetWithDrafts,
    "patch-tweens": parsePatchTweensRequest,
    "soft-reload": parseSoftReload,
    "hold-scenes": parseHoldScenes,
    "mark-scenes-stale": parseMarkScenesStale,
    "swap-scenes": parseSwapScenes,
    "live-retime": parseLiveRetime,
    "rebind-timing": (params) => {
        if (!isPlainRecord(params) || Object.keys(params).join() !== "time")
            return null;
        const { time } = params;
        return typeof time === "number" && Number.isFinite(time) && time >= 0 ? { time } : null;
    },
    "assets-unloaded": noParams,
    "text-edit": parseTextEdit,
    "serve-paused-frames": (params) => hasKeys(params, "channel") && params.channel instanceof MessagePort
        ? { channel: params.channel }
        : null,
    "frame-presented": parseFramePresented,
    "arm-canvas-keys": parseArmCanvasKeys,
    "resolve-canvas-key-action": parseResolveCanvasKeyAction,
    "stage-measure": parseStageMeasureParams,
    "stage-act": parseStageActParams,
};
/** Hands a push to its listeners when `parse` reads it as their event; false when it is not one. */
function pushRoute(listeners, parse) {
    return (data) => {
        const event = parse(data);
        if (!event)
            return false;
        listeners.forEach((listener) => listener(event));
        return true;
    };
}
/** Validates one request off the wire. Never throws: anything unusable becomes a typed error. */
export function parseEditingRequest(data) {
    if (!isPlainRecord(data) || !Number.isSafeInteger(data.id) || data.id < 0) {
        return { ok: false, id: null, code: "malformed", message: "request needs a numeric id" };
    }
    const id = data.id;
    if (data.v !== EDITING_PROTOCOL_VERSION) {
        return { ok: false, id, code: "unsupported-version", message: "unsupported version" };
    }
    const kind = EDITING_REQUEST_KINDS.find((known) => known === data.kind);
    if (!kind)
        return { ok: false, id, code: "unknown-kind", message: "unknown request kind" };
    const params = PARAM_PARSERS[kind](data.params);
    if (!params)
        return { ok: false, id, code: "invalid-params", message: `invalid params for ${kind}` };
    return { ok: true, id, kind, params };
}
export class EditingPortError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
        this.name = "EditingPortError";
    }
}
/** A reply's result or typed error. Anything off-shape is `malformed`, never a throw. */
function replyOutcome(data) {
    if (data.v !== EDITING_PROTOCOL_VERSION) {
        return { error: new EditingPortError("unsupported-version", "reply version") };
    }
    if (data.ok === true && "result" in data)
        return { result: data.result };
    const error = isPlainRecord(data.error) ? data.error : null;
    if (data.ok !== false || typeof error?.code !== "string") {
        return { error: new EditingPortError("malformed", "malformed reply") };
    }
    const message = typeof error.message === "string" ? error.message : error.code;
    return { error: new EditingPortError(error.code, message) };
}
/**
 * The parent's end of the editing channel for one preview frame load: `port` is the runtime's own, which the
 * parent took from the frame's load, or null when that load has none. Replies are data from the frame, so
 * callers validate results.
 */
export function createEditingPortClient(options) {
    const { timeoutMs = EDITING_REQUEST_TIMEOUT_MS } = options;
    const pending = new Map();
    const keyListeners = new Set();
    const geometryListeners = new Set();
    const pointerListeners = new Set();
    const textEditListeners = new Set();
    const awayListeners = new Set();
    const selectionListeners = new Set();
    const canvasKeyActionListeners = new Set();
    const stageReadyListeners = new Set();
    const stageInputListeners = new Set();
    let watchedGeometry = false;
    let watchedPointer = false;
    let port = null;
    let held = null;
    let unanswered;
    let disposed = false;
    let lastId = 0;
    let resolveReady;
    let rejectReady;
    const ready = new Promise((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
    });
    void ready.catch(() => { });
    const settle = (id, outcome) => {
        const entry = pending.get(id);
        if (!entry)
            return;
        pending.delete(id);
        wallClearTimeout(entry.timer);
        if ("error" in outcome)
            entry.reject(outcome.error);
        else
            entry.resolve(outcome.result);
    };
    const v = EDITING_PROTOCOL_VERSION;
    const pushRoutes = [
        pushRoute(keyListeners, (d) => d.v === v && d.event === "key" && keyEvent(d.key)),
        pushRoute(geometryListeners, (d) => geometryEvent(d, v)),
        pushRoute(pointerListeners, (d) => pointerEvent(d, v)),
        pushRoute(textEditListeners, (d) => textEditEndedEvent(d, v)),
        pushRoute(awayListeners, (d) => textEditAwayEvent(d, v)),
        pushRoute(selectionListeners, (d) => textEditSelectionEvent(d, v)),
        pushRoute(canvasKeyActionListeners, (d) => canvasKeyActionEvent(d, v)),
        pushRoute(stageReadyListeners, (d) => stageActReadyEvent(d, v)),
        pushRoute(stageInputListeners, (d) => stageInputEvent(d, v)),
    ];
    const onPush = (data) => void pushRoutes.some((route) => route(data));
    const onReply = (event) => {
        const data = event.data;
        if (!isPlainRecord(data))
            return;
        if (typeof data.id === "number")
            return settle(data.id, replyOutcome(data));
        onPush(data);
    };
    void options.port.then((runtime) => {
        if (!runtime)
            return client.dispose();
        if (disposed)
            return runtime.close();
        runtime.onmessage = (event) => {
            if (port === runtime)
                return onReply(event);
            const data = event.data;
            if (port || !isPlainRecord(data) || data.v !== EDITING_PROTOCOL_VERSION || data.ok !== true)
                return;
            port = runtime;
            wallClearTimeout(unanswered);
            resolveReady();
        };
        held = runtime;
        // Waits in the port until the runtime serves it; the reply is what makes this client ready.
        runtime.postMessage({ v: EDITING_PROTOCOL_VERSION, id: ++lastId, kind: "hello", params: {} });
        unanswered = wallSetTimeout(() => port || client.dispose(), timeoutMs);
    });
    const client = {
        ready,
        request(kind, params, requestOptions) {
            if (disposed)
                return Promise.reject(new EditingPortError("disposed", "client disposed"));
            const id = ++lastId;
            if (kind === "watch-geometry")
                watchedGeometry = true;
            if (kind === "watch-pointer")
                watchedPointer = true;
            const limit = requestOptions?.timeoutMs ?? Math.max(timeoutMs, clientWaitPastFrameDeadline(kind, params));
            const result = new Promise((resolve, reject) => {
                const timer = wallSetTimeout(() => settle(id, { error: new EditingPortError("timeout", `${kind} timed out`) }), limit);
                pending.set(id, { resolve, reject, timer });
            });
            const send = () => {
                if (!pending.has(id))
                    return;
                try {
                    port?.postMessage({ v: EDITING_PROTOCOL_VERSION, id, kind, params }, requestOptions?.transfer ?? []);
                }
                catch (err) {
                    settle(id, { error: new EditingPortError("failed", String(err)) });
                }
            };
            // A ready that rejects was disposed, which has already rejected this request.
            ready.then(send, () => { });
            return result;
        },
        onKey(listener) {
            keyListeners.add(listener);
            return () => keyListeners.delete(listener);
        },
        onGeometry(listener) {
            geometryListeners.add(listener);
            return () => geometryListeners.delete(listener);
        },
        onPointerTargets(listener) {
            pointerListeners.add(listener);
            return () => pointerListeners.delete(listener);
        },
        onTextEditEnded(listener) {
            textEditListeners.add(listener);
            return () => textEditListeners.delete(listener);
        },
        onTextEditAway(listener) {
            awayListeners.add(listener);
            return () => awayListeners.delete(listener);
        },
        onTextEditSelection(listener) {
            selectionListeners.add(listener);
            return () => selectionListeners.delete(listener);
        },
        onCanvasKeyAction(listener) {
            canvasKeyActionListeners.add(listener);
            return () => canvasKeyActionListeners.delete(listener);
        },
        onStageActReady(listener) {
            stageReadyListeners.add(listener);
            return () => stageReadyListeners.delete(listener);
        },
        onStageInput(listener) {
            stageInputListeners.add(listener);
            return () => stageInputListeners.delete(listener);
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            keyListeners.clear();
            geometryListeners.clear();
            pointerListeners.clear();
            textEditListeners.clear();
            awayListeners.clear();
            selectionListeners.clear();
            canvasKeyActionListeners.clear();
            stageReadyListeners.clear();
            stageInputListeners.clear();
            if (watchedGeometry) {
                const stop = { kind: "watch-geometry", params: { handles: [] } };
                port?.postMessage({ v: EDITING_PROTOCOL_VERSION, id: ++lastId, ...stop });
            }
            if (watchedPointer) {
                const stop = { kind: "watch-pointer", params: { point: null } };
                port?.postMessage({ v: EDITING_PROTOCOL_VERSION, id: ++lastId, ...stop });
            }
            held?.close();
            wallClearTimeout(unanswered);
            rejectReady(new EditingPortError("disposed", "client disposed"));
            for (const id of [...pending.keys()]) {
                settle(id, { error: new EditingPortError("disposed", "client disposed") });
            }
        },
    };
    return client;
}
export { elementHome, transformWDivisor } from "./editing/motionPathHome.js";
export { MAX_CANVAS_KEY_COMBOS, } from "./editing/canvasKeys.js";
export { caretRangeAt, takePlainTextOnly, textEditResult, } from "./editing/textEdit.js";
export { caretBoxIn, caretColorOf, caretSideAfterKey, placeCaretAtEnd, } from "./editing/textCaret.js";
export { parsePausedFrameAsk, PAUSED_FRAME_BYTES, PAUSED_FRAME_PARAMS, PAUSED_FRAME_SOURCES, } from "./editing/pausedFrames.js";
