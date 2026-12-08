// Paused video frames for a frame Studio cannot script: the runtime asks over a port Studio handed it, and Studio
// decodes. An ask names a path on the frame's own server and the proxy options it played, never a URL: Studio
// resolves it against its own project before reading anything.
import { closePort, onPortMessage, postOnPort } from "../runtimePort.js";
import { sourceFactsOfSrc } from "../mediaSourceLookup.js";
import { isMessageList } from "../protocol.js";
/** The query options the runtime's media proxy adds to a src; any other key never leaves the frame. */
export const PAUSED_FRAME_PARAMS = [
    "hf-proxy",
    "hf-proxy-box",
    "hf-proxy-light",
    "hf-proxy-retry",
];
const PARAM_VALUE = /^[\w.:-]{1,64}$/;
/** The most image bytes one decode may hand back; the runtime presents no more at once either. */
export const PAUSED_FRAME_BYTES = 128 * 1024 * 1024;
/** The most sources one decode may name. */
export const PAUSED_FRAME_SOURCES = 4;
/** The largest requested decode width a frame may ask for, matching the proxy size ladder. */
const PAUSED_FRAME_MAX_WIDTH = 8192;
const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
const isId = (value) => Number.isSafeInteger(value) && Number(value) >= 0;
const finite = (value) => typeof value === "number" && Number.isFinite(value);
function parseParams(value) {
    if (!isRecord(value))
        return null;
    const known = PAUSED_FRAME_PARAMS;
    const entries = Object.entries(value);
    const valid = entries.every(([key, param]) => known.includes(key) && typeof param === "string" && PARAM_VALUE.test(param));
    return valid ? Object.fromEntries(entries) : null;
}
function isSeekMode(value) {
    return value === "drag" || value === "commit";
}
function isMaxWidth(value) {
    return (typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 1 &&
        value <= PAUSED_FRAME_MAX_WIDTH);
}
function withHints(target, from) {
    const hinted = target;
    if (finite(from.frameRate) && from.frameRate > 0)
        hinted.frameRate = from.frameRate;
    if (typeof from.variableFrameRate === "boolean")
        hinted.variableFrameRate = from.variableFrameRate;
    if (from.seekMode !== undefined) {
        if (!isSeekMode(from.seekMode))
            return null;
        hinted.seekMode = from.seekMode;
    }
    if (from.maxWidth !== undefined) {
        if (!isMaxWidth(from.maxWidth))
            return null;
        hinted.maxWidth = from.maxWidth;
    }
    return hinted;
}
function parseAsk(value) {
    if (!isRecord(value) || typeof value.path !== "string" || !finite(value.time))
        return null;
    const params = parseParams(value.params);
    return params ? withHints({ path: value.path, params, time: value.time }, value) : null;
}
/** One message from the frame, or null for anything off-shape. Paths are checked by the host, not here. */
export function parsePausedFrameAsk(data) {
    if (!isRecord(data))
        return null;
    if (data.type === "close")
        return { type: "close" };
    if (!isId(data.id))
        return null;
    if (data.type === "abort" || data.type === "suspend")
        return { type: data.type, id: data.id };
    if (data.type !== "decode" || !isMessageList(data.asks, PAUSED_FRAME_SOURCES))
        return null;
    const asks = data.asks.map(parseAsk);
    return asks.every((ask) => ask !== null)
        ? { type: "decode", id: data.id, asks }
        : null;
}
/** The ask for one request: only a src on the document's own server, by path and proxy options. */
export function pausedFrameAsk(request) {
    let url;
    try {
        url = new URL(request.source, document.baseURI);
    }
    catch {
        return null;
    }
    if (url.origin !== new URL(document.baseURI).origin)
        return null;
    const params = {};
    for (const key of PAUSED_FRAME_PARAMS) {
        const value = url.searchParams.get(key);
        if (value !== null)
            params[key] = value;
    }
    const facts = sourceFactsOfSrc(request.source);
    const ask = { path: url.pathname, params, time: request.time };
    if (facts?.frameRate)
        ask.frameRate = facts.frameRate;
    if (facts?.variableFrameRate !== undefined)
        ask.variableFrameRate = facts.variableFrameRate;
    if (isSeekMode(request.seekMode))
        ask.seekMode = request.seekMode;
    if (request.maxWidth !== undefined && finite(request.maxWidth)) {
        const rounded = Math.round(request.maxWidth);
        if (isMaxWidth(rounded))
            ask.maxWidth = rounded;
    }
    return ask;
}
const aborted = () => new DOMException("Preview cancelled", "AbortError");
/** The runtime's provider over `port`: each decode is one ask, answered by Studio with transferred images. */
export function portPausedVideoProvider(port) {
    const pending = new Map();
    let lastId = 0;
    let disposed = false;
    const closeImages = (reply) => {
        if (!isRecord(reply) || !Array.isArray(reply.frames))
            return;
        for (const frame of reply.frames)
            if (isRecord(frame))
                frame.image?.close?.();
    };
    onPortMessage(port, (reply) => {
        const entry = isRecord(reply) && isId(reply.id) ? pending.get(reply.id) : undefined;
        if (!entry)
            return closeImages(reply);
        pending.delete(reply.id);
        entry.resolve(reply);
    });
    const ask = (message, signal) => new Promise((resolve, reject) => {
        if (disposed)
            return reject(aborted());
        const onAbort = () => {
            if (!pending.delete(message.id))
                return;
            postOnPort(port, { type: "abort", id: message.id });
            reject(aborted());
        };
        pending.set(message.id, {
            resolve: (reply) => {
                signal?.removeEventListener("abort", onAbort);
                resolve(reply);
            },
            reject,
        });
        signal?.addEventListener("abort", onAbort, { once: true });
        postOnPort(port, message);
    });
    const provider = {
        async decode(requests, signal) {
            signal.throwIfAborted();
            if (requests.length > PAUSED_FRAME_SOURCES)
                throw new Error("Preview decode over budget");
            const asks = requests.map(pausedFrameAsk);
            if (asks.some((a) => a === null))
                throw new Error("Preview source is not on the preview server");
            const reply = await ask({ type: "decode", id: ++lastId, asks: asks }, signal);
            if (reply.type === "failed")
                throw new Error(reply.message);
            if (reply.type !== "frames")
                throw new Error("Preview frames malformed");
            if (signal.aborted || disposed) {
                closeImages(reply);
                throw aborted();
            }
            return reply.frames.map((frame) => {
                let released = false;
                return {
                    source: frame.image,
                    timestamp: frame.timestamp,
                    duration: frame.duration,
                    width: frame.width,
                    height: frame.height,
                    release() {
                        if (released)
                            return;
                        released = true;
                        frame.image.close();
                    },
                };
            });
        },
        async suspend() {
            await ask({ type: "suspend", id: ++lastId }).catch(() => { });
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            for (const entry of pending.values())
                entry.reject(aborted());
            pending.clear();
            try {
                postOnPort(port, { type: "close" });
            }
            catch { }
            closePort(port);
            window.removeEventListener("pagehide", onPageHide);
        },
    };
    const onPageHide = () => provider.dispose();
    window.addEventListener("pagehide", onPageHide, { once: true });
    return provider;
}
