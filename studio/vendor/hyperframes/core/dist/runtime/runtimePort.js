// The runtime's MessagePort calls, bound to built-ins read when the runtime first evaluates, before any
// composition script runs. Best-effort: it covers the port, channel, event-data and container calls the
// runtime makes with a port; a built-in reached some other way after load is not covered.
const apply = Reflect.apply;
const protoOf = Object.getPrototypeOf;
const descriptor = Object.getOwnPropertyDescriptor;
const NativeMessageChannel = typeof MessageChannel !== "undefined" ? MessageChannel : null;
function accessor(proto, name, kind) {
    for (let at = proto; at; at = protoOf(at)) {
        const found = descriptor(at, name)?.[kind];
        if (found)
            return found;
    }
    return null;
}
// Browsers expose a channel's ports through prototype getters; Node keeps them as the channel's own data.
function channelPort(channel, getter, name) {
    return (getter ? apply(getter, channel, []) : descriptor(channel, name)?.value);
}
const native = (() => {
    if (!NativeMessageChannel)
        return null;
    try {
        const probe = new NativeMessageChannel();
        const channelProto = protoOf(probe);
        const port1 = accessor(channelProto, "port1", "get");
        const port2 = accessor(channelProto, "port2", "get");
        const proto = protoOf(channelPort(probe, port1, "port1"));
        const setOnMessage = accessor(proto, "onmessage", "set");
        const eventProto = typeof MessageEvent !== "undefined" ? MessageEvent.prototype : null;
        const eventData = accessor(eventProto, "data", "get");
        if (!setOnMessage)
            return null;
        const methods = {
            proto,
            post: proto.postMessage,
            close: proto.close,
            setOnMessage,
            port1,
            port2,
            eventData,
            eventProto,
        };
        apply(methods.close, channelPort(probe, port1, "port1"), []);
        apply(methods.close, channelPort(probe, port2, "port2"), []);
        return methods;
    }
    catch {
        return null;
    }
})();
let standIns = false;
/** Tests only: stand-in ports and events from another realm (jsdom over Node) keep their own methods. */
export function allowPortStandInsForTests() {
    standIns = true;
}
function bound(port) {
    if (native && protoOf(port) === native.proto)
        return native;
    if (standIns)
        return null;
    throw new Error("not a runtime port");
}
/** A channel made with the browser's own constructor and getters read at load; null when they could not be read. */
export function openRuntimeChannel() {
    if (!NativeMessageChannel || (!native && !standIns))
        return null;
    const channel = new NativeMessageChannel();
    return {
        keep: channelPort(channel, native?.port1 ?? null, "port1"),
        give: channelPort(channel, native?.port2 ?? null, "port2"),
    };
}
export function postOnPort(port, message, transfer) {
    const methods = bound(port);
    if (methods)
        apply(methods.post, port, [message, transfer ?? []]);
    else if (transfer)
        port.postMessage(message, transfer);
    else
        port.postMessage(message);
}
export function onPortMessage(port, handler) {
    const methods = bound(port);
    const onMessage = (event) => {
        const read = native?.eventData;
        if (read && protoOf(event) === native?.eventProto)
            handler(apply(read, event, []));
        else if (standIns)
            handler(event.data);
    };
    if (methods)
        apply(methods.setOnMessage, port, [onMessage]);
    else
        port.onmessage = onMessage;
}
export function closePort(port) {
    const methods = bound(port);
    if (methods)
        apply(methods.close, port, []);
    else
        port.close();
}
const mapGet = Map.prototype.get;
const mapSet = Map.prototype.set;
const mapHas = Map.prototype.has;
const mapDelete = Map.prototype.delete;
const mapClear = Map.prototype.clear;
const mapForEach = Map.prototype.forEach;
const mapSize = accessor(Map.prototype, "size", "get");
export function portMap() {
    const map = new Map();
    return {
        get: (port) => apply(mapGet, map, [port]),
        set: (port, value) => void apply(mapSet, map, [port, value]),
        has: (port) => apply(mapHas, map, [port]),
        delete: (port) => apply(mapDelete, map, [port]),
        clear: () => void apply(mapClear, map, []),
        forEach: (each) => void apply(mapForEach, map, [each]),
        size: () => apply(mapSize, map, []),
    };
}
