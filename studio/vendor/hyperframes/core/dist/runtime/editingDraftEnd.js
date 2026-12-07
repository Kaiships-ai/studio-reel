import { EDITING_ELEMENT_HANDLE } from "./editingElement.js";
const isRecord = (value) => Object.prototype.toString.call(value) === "[object Object]";
export function parseDraftEnd(value) {
    if (!isRecord(value))
        return null;
    const { handle, end, draft } = value;
    if (typeof handle !== "string" || !EDITING_ELEMENT_HANDLE.test(handle))
        return null;
    const keys = Object.keys(value).sort().join();
    if (keys === "end,handle")
        return end === "keep" || end === "restore" || end === "clear" ? { handle, end } : null;
    if (keys !== "draft,end,handle" || !Number.isSafeInteger(draft) || draft < 1)
        return null;
    return end === "keep" || end === "restore" || end === "keep-size" || end === "clear"
        ? { handle, end, draft: draft }
        : null;
}
