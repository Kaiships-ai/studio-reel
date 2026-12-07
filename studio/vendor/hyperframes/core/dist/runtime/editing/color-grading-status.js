const MAX_TARGET_TEXT = 2_000;
const TARGET_KEYS = "hfId,id,selector,selectorIndex";
// editingPort.ts imports this file, so taking its isPlainRecord would make a cycle.
export const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
/** The page's colour grading runtime, when it has one. */
export const gradingRuntime = () => Reflect.get(window, "__hf")?.colorGrading;
const isTargetText = (value) => value === null || (typeof value === "string" && value.length <= MAX_TARGET_TEXT);
/** The media element a colour grading request names, in the shape Studio sends: every key, each nullable. */
export function colorGradingTarget(value) {
    if (!isRecord(value) || Object.keys(value).sort().join() !== TARGET_KEYS)
        return null;
    const { id, hfId, selector, selectorIndex } = value;
    const index = selectorIndex === null ||
        (Number.isSafeInteger(selectorIndex) && selectorIndex >= 0);
    return isTargetText(id) && isTargetText(hfId) && isTargetText(selector) && index
        ? value
        : null;
}
export function parseColorGradingStatusParams(params) {
    if (!isRecord(params) || Object.keys(params).join() !== "target")
        return null;
    const target = colorGradingTarget(params.target);
    return target ? { target } : null;
}
export function colorGradingStatus({ target, }) {
    return { status: gradingRuntime()?.getStatus(target) ?? null };
}
