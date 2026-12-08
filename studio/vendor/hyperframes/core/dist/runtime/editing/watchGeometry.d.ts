import { type EditingElementHandle } from "../editingElement.js";
import { type EditingElementGeometry } from "../editingGeometry.js";
export declare const MAX_WATCHED_GEOMETRY = 32;
export declare const MAX_GEOMETRY_WATCHERS = 8;
export type WatchGeometryParams = {
    handles: EditingElementHandle[];
};
/** `at` is `performance.timeOrigin + performance.now()` in the frame when it measured. */
export type EditingGeometryEvent = {
    at: number;
    elements: Array<EditingElementGeometry | null>;
};
export declare function parseWatchGeometry(params: unknown): WatchGeometryParams | null;
/** One pushed message off the port, or null for anything with a field it does not allow. */
export declare function geometryEvent(data: unknown, version: number): EditingGeometryEvent | null;
/** Stops `port`'s watch, or every watch when no port is named. */
export declare function stopWatchingGeometry(port?: MessagePort): void;
export declare function watchGeometry(port: MessagePort, { handles }: WatchGeometryParams, version: number): {
    watching: number;
};
