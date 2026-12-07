/** Tests only: stand-in ports and events from another realm (jsdom over Node) keep their own methods. */
export declare function allowPortStandInsForTests(): void;
/** A channel made with the browser's own constructor and getters read at load; null when they could not be read. */
export declare function openRuntimeChannel(): {
    keep: MessagePort;
    give: MessagePort;
} | null;
export declare function postOnPort(port: MessagePort, message: unknown, transfer?: Transferable[]): void;
export declare function onPortMessage(port: MessagePort, handler: (data: unknown) => void): void;
export declare function closePort(port: MessagePort): void;
/** A Map keyed by ports whose calls never reach a patched Map.prototype. */
export interface PortMap<V> {
    get(port: MessagePort): V | undefined;
    set(port: MessagePort, value: V): void;
    has(port: MessagePort): boolean;
    delete(port: MessagePort): boolean;
    clear(): void;
    forEach(each: (value: V, port: MessagePort) => void): void;
    size(): number;
}
export declare function portMap<V>(): PortMap<V>;
