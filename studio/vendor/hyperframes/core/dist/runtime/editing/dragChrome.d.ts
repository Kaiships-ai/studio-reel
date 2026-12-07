export type EditingDragChromeTag = "div" | "span" | "svg" | "path";
/** One node of Studio's chrome: `look` is its computed paint, set once; `children` in document order. */
export type EditingDragChromeNode = {
    tag: EditingDragChromeTag;
    look: Record<string, string>;
    attrs?: Record<string, string>;
    children?: EditingDragChromeNode[];
};
/** `place` is each node's inline style this step, in document order; `origin` and `scale` map overlay px
 * to the frame's (frame = (overlay - origin) / scale). `nodes` (re)mounts the copy; null clears it. */
export type EditingDragChrome = {
    origin: {
        x: number;
        y: number;
    };
    scale: {
        x: number;
        y: number;
    };
    place: Array<Record<string, string>>;
    nodes?: EditingDragChromeNode[];
} | null;
export declare const MAX_DRAG_CHROME_NODES = 64;
export declare const MAX_DRAG_CHROME_BYTES = 32768;
/** The chrome a draft request carries, or undefined when it is malformed or over the caps. */
export declare function parseDragChrome(value: unknown): EditingDragChrome | undefined;
export declare const isDragChromeHost: (element: Element) => boolean;
/** Mounts, places or clears the chrome in the drafts' turn; false when this place fits no mounted copy. */
export declare function drawDragChrome(chrome: EditingDragChrome): boolean;
export declare function clearDragChrome(): void;
/** Runs `read` with the chrome host out of the document, so nothing it reads carries it. */
export declare function withoutDragChrome<T>(read: () => T): T;
