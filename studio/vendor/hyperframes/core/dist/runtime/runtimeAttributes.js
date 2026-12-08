const addedByRuntime = new WeakMap();
export function recordRuntimeAttribute(el, name) {
    const names = addedByRuntime.get(el) ?? new Set();
    names.add(name);
    addedByRuntime.set(el, names);
}
export function forgetRuntimeAttribute(el, name) {
    return addedByRuntime.get(el)?.delete(name) === true;
}
export function isRuntimeAttribute(el, name) {
    return addedByRuntime.get(el)?.has(name) === true;
}
export function setRuntimePreload(media, value) {
    if (media.hasAttribute?.("preload") === false)
        recordRuntimeAttribute(media, "preload");
    media.preload = value;
}
