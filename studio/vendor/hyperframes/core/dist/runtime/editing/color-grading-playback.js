import { colorGradingTarget, gradingRuntime, isRecord } from "./color-grading-status.js";
// One preview plays at a time, as Studio hovers one card at a time.
let stopPlaying = null;
export function parseColorGradingPlaybackParams(params) {
    if (!isRecord(params) || Object.keys(params).join() !== "target")
        return null;
    const { target } = params;
    if (target === null)
        return { target };
    const parsed = colorGradingTarget(target);
    return parsed ? { target: parsed } : null;
}
export function colorGradingPlayback({ target, }) {
    stopPlaying?.();
    stopPlaying = target ? (gradingRuntime()?.startPreviewPlayback(target) ?? null) : null;
    return { started: stopPlaying !== null };
}
