import { type EditingElementHit } from "../editingElement.js";
export declare const MAX_POINTER_WATCHERS = 8;
export declare const MAX_POINT_SEQ: number;
/** `point` is in fractions of the root's box, as `pointer-targets` takes it; null stops the watch. */
export type WatchPointerParams = {
    point: {
        x: number;
        y: number;
    } | null;
    seq?: number;
};
/** `at` is `performance.timeOrigin + performance.now()` in the frame when it hit-tested. */
export type EditingPointerEvent = {
    at: number;
    target: EditingElementHit | null;
    stack: EditingElementHit[];
    seq?: number;
};
export declare function parseWatchPointer(params: unknown): WatchPointerParams | null;
/** One pushed message off the port, or null for anything with a field it does not allow. */
export declare function pointerEvent(data: unknown, version: number): EditingPointerEvent | null;
/** Stops `port`'s watch, or every watch when no port is named. */
export declare function stopWatchingPointer(port?: MessagePort): void;
export declare function watchPointer(port: MessagePort, { point, seq }: WatchPointerParams, version: number): {
    watching: boolean;
};
