const shim = () => globalThis.__HF_VIRTUAL_TIME__;
export function wallSetTimeout(handler, timeout, ...args) {
    return (shim()?.originalSetTimeout ?? setTimeout)(handler, timeout, ...args);
}
export function wallClearTimeout(id) {
    (shim()?.originalClearTimeout ?? clearTimeout)(id ?? undefined);
}
export function wallSetInterval(handler, timeout, ...args) {
    return (shim()?.originalSetInterval ?? setInterval)(handler, timeout, ...args);
}
export function wallClearInterval(id) {
    (shim()?.originalClearInterval ?? clearInterval)(id ?? undefined);
}
