// Capture-first preview key handler: runs armed Delete/nudge in-frame and forwards Studio shortcuts.
import { matchCombo, parseCombo } from "../../keyCombo.js";
import { capturePageIn, markedForStudio } from "../../studioPreviewMark.js";
import { swallow } from "../diagnostics.js";
import { isDomNode, isElementNode, isStylableElement } from "../domRealm.js";
import { postOnPort } from "../runtimePort.js";
import { drawDrafts } from "../editingDraft.js";
import { EDITING_ELEMENT_HANDLE, MAX_DESCRIBE_HANDLES, } from "../editingElement.js";
import { gsapPosition } from "../editingGestureStart.js";
import { elementForHandle } from "../editingHandles.js";
import { isRemovableNode, outermostElements } from "./removeElements.js";
import { isActiveTextEditTarget } from "./textEdit.js";
export const MAX_CANVAS_KEY_COMBOS = 96;
const MAX_COMBO_LENGTH = 64;
const MAX_STEP_PX = 1_000;
const SHIELD_EVENTS = ["keydown", "keyup", "keypress", "beforeinput", "input"];
const isRecord = (value) => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
const isHandle = (value) => typeof value === "string" && EDITING_ELEMENT_HANDLE.test(value);
const isNonNegInt = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isValidComboText = (value) => typeof value === "string" && value.length <= MAX_COMBO_LENGTH && parseCombo(value) !== null;
function parseHandles(value, max = MAX_DESCRIBE_HANDLES) {
    if (!Array.isArray(value) || value.length > max)
        return null;
    return value.every(isHandle) ? value : null;
}
function parseCombos(value, max = MAX_CANVAS_KEY_COMBOS) {
    if (!Array.isArray(value) || value.length > max)
        return null;
    return value.every(isValidComboText) ? value : null;
}
function isStep(value) {
    return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= MAX_STEP_PX;
}
function parseNudgeCombo(value) {
    if (!isRecord(value) || Object.keys(value).sort().join() !== "combo,dx,dy")
        return null;
    if (!isValidComboText(value.combo) || !isStep(value.dx) || !isStep(value.dy))
        return null;
    return { combo: value.combo, dx: value.dx, dy: value.dy };
}
function parseNudge(value) {
    if (value === null)
        return null;
    if (!isRecord(value) || Object.keys(value).sort().join() !== "combos,handles")
        return undefined;
    const handles = parseHandles(value.handles);
    if (!handles || !handles.length || !Array.isArray(value.combos) || value.combos.length > 32)
        return undefined;
    const combos = value.combos.map(parseNudgeCombo);
    return combos.includes(null) ? undefined : { handles, combos: combos };
}
export function parseArmCanvasKeys(params) {
    if (!isRecord(params) || !isNonNegInt(params.revision))
        return null;
    const keys = Object.keys(params).sort().join();
    const validKeys = keys === "deleteCombos,deleteHandles,forwardCombos,nudge,revision" ||
        keys === "deleteCombos,deleteHandles,focus,forwardCombos,nudge,revision";
    if (!validKeys)
        return null;
    if ("focus" in params && typeof params.focus !== "boolean")
        return null;
    const deleteHandles = parseHandles(params.deleteHandles);
    const deleteCombos = parseCombos(params.deleteCombos, 16);
    const forwardCombos = parseCombos(params.forwardCombos);
    const nudge = parseNudge(params.nudge);
    if (!deleteHandles || !deleteCombos || !forwardCombos || nudge === undefined)
        return null;
    return {
        revision: params.revision,
        ...("focus" in params ? { focus: params.focus } : {}),
        deleteHandles,
        deleteCombos,
        nudge,
        forwardCombos,
    };
}
export function parseResolveCanvasKeyAction(params) {
    if (!isRecord(params) || Object.keys(params).sort().join() !== "actionId,outcome")
        return null;
    if (!isNonNegInt(params.actionId))
        return null;
    if (params.outcome !== "commit" && params.outcome !== "rollback")
        return null;
    return { actionId: params.actionId, outcome: params.outcome };
}
const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
function isBaseGsapMap(value) {
    if (!isRecord(value))
        return false;
    return Object.entries(value).every(([k, v]) => isHandle(k) &&
        isRecord(v) &&
        Object.keys(v).sort().join() === "x,y" &&
        isFiniteNumber(v.x) &&
        isFiniteNumber(v.y));
}
function isDraftMap(value) {
    if (!isRecord(value))
        return false;
    return Object.entries(value).every(([k, v]) => isHandle(k) && typeof v === "number" && Number.isSafeInteger(v) && v >= 0);
}
export function canvasKeyActionEvent(data, version) {
    if (!isRecord(data) || data.v !== version || data.event !== "canvas-key-action")
        return null;
    if (!isNonNegInt(data.actionId) || !isNonNegInt(data.revision))
        return null;
    const handles = parseHandles(data.handles);
    if (!handles || !handles.length)
        return null;
    if (data.action === "delete") {
        if (Object.keys(data).sort().join() !== "action,actionId,event,handles,revision,v")
            return null;
        return { action: "delete", actionId: data.actionId, revision: data.revision, handles };
    }
    if (data.action === "nudge") {
        const keys = Object.keys(data).sort().join();
        if (keys !== "action,actionId,baseGsap,drafts,dx,dy,event,handles,revision,totalDx,totalDy,v")
            return null;
        if (!isStep(data.dx) ||
            !isStep(data.dy) ||
            !isFiniteNumber(data.totalDx) ||
            !isFiniteNumber(data.totalDy) ||
            !isDraftMap(data.drafts) ||
            !isBaseGsapMap(data.baseGsap))
            return null;
        return {
            action: "nudge",
            actionId: data.actionId,
            revision: data.revision,
            handles,
            dx: data.dx,
            dy: data.dy,
            totalDx: data.totalDx,
            totalDy: data.totalDy,
            drafts: data.drafts,
            baseGsap: data.baseGsap,
        };
    }
    return null;
}
// Native references captured at script evaluation time before any composition script runs.
const nativeStopImmediatePropagation = typeof Event !== "undefined" ? Event.prototype.stopImmediatePropagation : null;
const nativePreventDefault = typeof Event !== "undefined" ? Event.prototype.preventDefault : null;
const nativeIsTrustedGetter = typeof Event !== "undefined"
    ? Object.getOwnPropertyDescriptor(Event.prototype, "isTrusted")?.get
    : undefined;
function stopEvent(event) {
    if (nativeStopImmediatePropagation)
        nativeStopImmediatePropagation.call(event);
    else
        event.stopImmediatePropagation();
}
function preventEvent(event) {
    if (nativePreventDefault)
        nativePreventDefault.call(event);
    else
        event.preventDefault();
}
function isTrustedEvent(event) {
    if (nativeIsTrustedGetter) {
        try {
            return nativeIsTrustedGetter.call(event) === true;
        }
        catch {
            // Test realms may define isTrusted directly on the event instance.
        }
    }
    return event.isTrusted === true;
}
let armed = null;
let lastActionId = 0;
const pendingDeletes = new Map();
let shieldDispose = null;
let shieldWindow = null;
const frameKeydownListeners = new Set();
export function listenFrameKeydown(view, listener) {
    if (view !== shieldWindow) {
        view.addEventListener("keydown", listener, true);
        return () => view.removeEventListener("keydown", listener, true);
    }
    frameKeydownListeners.add(listener);
    return () => frameKeydownListeners.delete(listener);
}
function round3(value) {
    return Math.round(value * 1000) / 1000;
}
function resolveNudgeBases(handles) {
    return handles.map((handle) => {
        const el = elementForHandle(handle);
        const owned = el ? gsapPosition(el) : null;
        if (!owned || !el || !isStylableElement(el))
            return { handle, gsap: null };
        const rotDeg = Number.parseFloat(el.style.getPropertyValue("--hf-studio-rotation")) || 0;
        const rad = (-rotDeg * Math.PI) / 180;
        return {
            handle,
            gsap: { x: owned.x, y: owned.y, cos: Math.cos(rad), sin: Math.sin(rad) },
        };
    });
}
function runLocalDelete(state) {
    const pairs = [];
    for (const handle of state.deleteHandles) {
        const element = elementForHandle(handle);
        if (isRemovableNode(element) && element.isConnected)
            pairs.push({ handle, element });
    }
    const kept = new Set(outermostElements(pairs.map((p) => p.element)));
    const targets = pairs.filter((p) => kept.has(p.element));
    state.deleteHandles = [];
    state.nudge = null;
    if (!targets.length)
        return;
    const detached = [];
    for (const { element } of targets) {
        const parent = element.parentNode;
        const index = parent ? Array.prototype.indexOf.call(parent.childNodes, element) : -1;
        detached.push({
            element,
            parent,
            previousSibling: element.previousSibling,
            nextSibling: element.nextSibling,
            index,
        });
        element.remove();
    }
    const actionId = ++lastActionId;
    pendingDeletes.set(actionId, detached);
    postOnPort(state.port, {
        v: state.version,
        event: "canvas-key-action",
        action: "delete",
        actionId,
        revision: state.revision,
        handles: targets.map((t) => t.handle),
    });
}
function runLocalNudge(state, nudge, dx, dy) {
    nudge.totalDx += dx;
    nudge.totalDy += dy;
    nudge.bases ??= resolveNudgeBases(nudge.handles);
    const drafts = nudge.bases.map((base) => {
        if (!base.gsap) {
            return {
                handle: base.handle,
                translate: { x: round3(nudge.totalDx), y: round3(nudge.totalDy) },
                size: null,
            };
        }
        const adjX = nudge.totalDx * base.gsap.cos - nudge.totalDy * base.gsap.sin;
        const adjY = nudge.totalDx * base.gsap.sin + nudge.totalDy * base.gsap.cos;
        return {
            handle: base.handle,
            translate: {
                x: round3(base.gsap.x + adjX),
                y: round3(base.gsap.y + adjY),
                route: "gsap",
            },
            size: null,
        };
    });
    const reply = drawDrafts(drafts);
    const baseGsap = {};
    for (const { handle, gsap } of nudge.bases)
        if (gsap)
            baseGsap[handle] = { x: gsap.x, y: gsap.y };
    const actionId = ++lastActionId;
    postOnPort(state.port, {
        v: state.version,
        event: "canvas-key-action",
        action: "nudge",
        actionId,
        revision: state.revision,
        handles: nudge.handles,
        dx,
        dy,
        totalDx: nudge.totalDx,
        totalDy: nudge.totalDy,
        drafts: reply.drafts,
        baseGsap,
    });
}
function forwardTrustedKey(state, event) {
    postOnPort(state.port, {
        v: state.version,
        event: "key",
        key: {
            type: event.type === "keyup" ? "keyup" : "keydown",
            key: event.key,
            code: event.code,
            altKey: event.altKey,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            shiftKey: event.shiftKey,
            repeat: event.repeat,
        },
    });
}
function handleTrustedKeyDown(state, event) {
    if (!event.repeat &&
        state.deleteHandles.length > 0 &&
        state.deleteCombos.some((combo) => matchCombo(event, combo))) {
        preventEvent(event);
        runLocalDelete(state);
        return;
    }
    const nudgeHit = state.nudge?.combos.find(({ combo }) => matchCombo(event, combo));
    if (state.nudge && nudgeHit) {
        preventEvent(event);
        runLocalNudge(state, state.nudge, nudgeHit.dx, nudgeHit.dy);
        return;
    }
    if (state.forwardCombos.some((combo) => matchCombo(event, combo)))
        preventEvent(event);
    state.down.add(event.code || event.key);
    forwardTrustedKey(state, event);
}
function isFilmEditableTarget(target) {
    if (!isElementNode(target))
        return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT")
        return true;
    return target.isContentEditable === true;
}
function handleShieldKey(state, event) {
    if (event.type === "keydown") {
        if (isFilmEditableTarget(event.target))
            preventEvent(event);
        handleTrustedKeyDown(state, event);
        return;
    }
    if (state.down.delete(event.code || event.key))
        forwardTrustedKey(state, event);
}
function hear(listener, event) {
    try {
        listener(event);
    }
    catch (err) {
        swallow("canvasKeys.frameKeydown", err);
    }
}
function onShieldEvent(event) {
    if (event.type === "keydown")
        for (const listener of frameKeydownListeners)
            hear(listener, event);
    const state = armed;
    if (!state || !isTrustedEvent(event) || isActiveTextEditTarget(event.target))
        return;
    stopEvent(event);
    if (event.type !== "keydown" && event.type !== "keyup")
        return preventEvent(event);
    handleShieldKey(state, event);
}
function isExportRenderEnvironment() {
    return Boolean(window.__HF_EXPORT_RENDER_SEEK_CONFIG);
}
/**
 * Installs capture-first window key listeners in opaque-origin Studio preview frames only (never
 * in same-origin previews, renders, captures, exports, or third-party pages). Idempotent.
 */
export function installPreviewKeyShield(targetWindow = window, parentWindow = targetWindow.parent) {
    if (shieldDispose)
        return shieldDispose;
    if (parentWindow === targetWindow ||
        targetWindow.origin !== "null" ||
        !markedForStudio(targetWindow.document) ||
        capturePageIn(targetWindow.document) ||
        isExportRenderEnvironment()) {
        return () => { };
    }
    for (const type of SHIELD_EVENTS) {
        targetWindow.addEventListener(type, onShieldEvent, { capture: true });
    }
    shieldWindow = targetWindow;
    shieldDispose = () => {
        for (const type of SHIELD_EVENTS) {
            targetWindow.removeEventListener(type, onShieldEvent, { capture: true });
        }
        shieldDispose = null;
        shieldWindow = null;
    };
    return shieldDispose;
}
function ensureBodyFocusable() {
    const body = document.body;
    if (!body)
        return null;
    if (!body.hasAttribute("tabindex"))
        body.setAttribute("tabindex", "-1");
    if (!body.style.outline)
        body.style.outline = "none";
    return body;
}
function focusFrameSurface() {
    const body = ensureBodyFocusable();
    if (!body || isActiveTextEditTarget(document.activeElement))
        return;
    body.focus({ preventScroll: true });
    window.focus();
}
export function armCanvasKeys(port, params, version) {
    const hasActions = params.deleteHandles.length > 0 || params.nudge !== null || params.forwardCombos.length > 0;
    if (!hasActions || !shieldDispose) {
        if (armed?.port === port)
            armed = null;
        return { armed: false, revision: params.revision };
    }
    ensureBodyFocusable();
    const down = armed?.port === port ? armed.down : new Set();
    armed = {
        port,
        version,
        revision: params.revision,
        deleteHandles: [...params.deleteHandles],
        deleteCombos: params.deleteCombos.map((text) => parseCombo(text)),
        nudge: params.nudge
            ? {
                handles: [...params.nudge.handles],
                combos: params.nudge.combos.map((entry) => ({
                    combo: parseCombo(entry.combo),
                    dx: entry.dx,
                    dy: entry.dy,
                })),
                totalDx: 0,
                totalDy: 0,
                bases: null,
            }
            : null,
        forwardCombos: params.forwardCombos.map((text) => parseCombo(text)),
        down,
    };
    if (params.focus)
        focusFrameSurface();
    return { armed: true, revision: params.revision };
}
function restoreAnchorFor(parent, previousSibling, nextSibling, index) {
    if (nextSibling && nextSibling.parentNode === parent)
        return nextSibling;
    if (previousSibling && previousSibling.parentNode === parent)
        return previousSibling.nextSibling;
    return index >= 0 ? (parent.childNodes[Math.min(index, parent.childNodes.length)] ?? null) : null;
}
function restoreDetachedNode({ element, parent, previousSibling, nextSibling, index, }) {
    if (!parent || element.isConnected)
        return false;
    if (isDomNode(parent) && !parent.isConnected)
        return false;
    parent.insertBefore(element, restoreAnchorFor(parent, previousSibling, nextSibling, index));
    return true;
}
export function resolveCanvasKeyAction({ actionId, outcome, }) {
    const detached = pendingDeletes.get(actionId);
    if (!detached)
        return { resolved: false, restored: 0 };
    pendingDeletes.delete(actionId);
    if (outcome === "commit")
        return { resolved: true, restored: 0 };
    let restored = 0;
    for (let i = detached.length - 1; i >= 0; i--) {
        if (restoreDetachedNode(detached[i]))
            restored += 1;
    }
    return { resolved: true, restored };
}
export function resetCanvasKeys(disposeShield = false) {
    armed = null;
    pendingDeletes.clear();
    if (disposeShield)
        shieldDispose?.();
}
