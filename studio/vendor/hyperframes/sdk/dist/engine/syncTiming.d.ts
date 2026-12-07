import type { HfId } from "../types.js";
export type SyncFix = {
    kind: "move";
    start: number;
} | {
    kind: "slip";
    name: "data-media-start" | "data-playback-start";
    value: string;
};
/** Frames `id` sits from its source partner; null when unpaired or at another rate. */
export declare function syncOffsetOf(document: Document, id: HfId, fps: number): number | null;
/** The one attribute write that brings `id` back into sync, by moving or slipping it. */
export declare function syncFixFor(document: Document, id: HfId, mode: "move" | "slip"): SyncFix;
