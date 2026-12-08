// A scene-windowed preview mounts only the scenes near the playhead. Studio holds the scenes an element
// lives in, swaps edited scenes in place, and marks scenes stale; a sealed frame does each on itself.
import { SCENE_PART_ATTR, SCENE_PARTS_META } from "../../sceneParts.js";
import { escapeCssString } from "../editingElement.js";
import { wallClearTimeout, wallSetTimeout } from "../wallClock.js";
const MAX_SCENE_NAMES = 256;
const MAX_NAME = 512;
const MAX_FILES = 256;
const MAX_FILE = 2_048;
export const MAX_SWAP_HTML = 50_000_000;
const MAX_SWAP_MS = 60_000;
const MAX_REASON = 500;
const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
const stringList = (value, count, length) => Array.isArray(value) &&
    value.length <= count &&
    value.every((item) => typeof item === "string" && item.length <= length);
/** Each preview file is inlined under a host marked with it; clearing a scene's hash makes the next swap redo it. */
export function markScenesStaleIn(doc, files) {
    const meta = doc.querySelector(`meta[name="${SCENE_PARTS_META}"]`);
    if (!meta)
        return;
    let parts;
    try {
        parts = JSON.parse(meta.content);
    }
    catch {
        return;
    }
    for (const file of files) {
        const hosts = doc.querySelectorAll(`[data-composition-file="${escapeCssString(file)}"]`);
        if (hosts.length === 0 && file.endsWith(".html"))
            parts.shared = "";
        for (const host of hosts) {
            const scene = host.closest(`[${SCENE_PART_ATTR}]`)?.getAttribute(SCENE_PART_ATTR);
            if (scene && scene in parts.scenes)
                parts.scenes[scene] = "";
        }
    }
    meta.content = JSON.stringify(parts);
}
export function parseHoldScenes(params) {
    if (!isRecord(params) || Object.keys(params).join() !== "names")
        return null;
    return stringList(params.names, MAX_SCENE_NAMES, MAX_NAME) ? { names: params.names } : null;
}
export function parseMarkScenesStale(params) {
    if (!isRecord(params) || Object.keys(params).join() !== "files")
        return null;
    return stringList(params.files, MAX_FILES, MAX_FILE) ? { files: params.files } : null;
}
export function parseSwapScenes(params) {
    if (!isRecord(params) || Object.keys(params).sort().join() !== "html,timeoutMs")
        return null;
    const { html, timeoutMs } = params;
    if (typeof html !== "string" || html.length === 0 || html.length > MAX_SWAP_HTML)
        return null;
    const okTimeout = typeof timeoutMs === "number" && timeoutMs > 0 && timeoutMs <= MAX_SWAP_MS;
    return okTimeout ? { html, timeoutMs } : null;
}
/** Waits until the named scenes are mounted; false when this preview mounts every scene anyway. */
export async function holdScenes({ names }) {
    const hold = window.__hfHoldScenes;
    if (typeof hold !== "function")
        return { held: false };
    await hold(names);
    return { held: true };
}
export function markScenesStale({ files }) {
    markScenesStaleIn(document, files);
    return { marked: true };
}
/** Swaps the edited scenes from the preview document Studio fetched; a swap past its time is aborted. */
export async function swapScenes({ html, timeoutMs }) {
    const swap = window.__hfSwapScenes;
    if (typeof swap !== "function")
        return { swapped: false, reason: "the preview cannot swap scenes" };
    const deadline = new AbortController();
    const timer = wallSetTimeout(() => deadline.abort(new Error("the swap took too long")), timeoutMs);
    try {
        await swap(html, deadline.signal);
        return { swapped: true };
    }
    catch (error) {
        return { swapped: false, reason: String(error).slice(0, MAX_REASON) };
    }
    finally {
        wallClearTimeout(timer);
    }
}
