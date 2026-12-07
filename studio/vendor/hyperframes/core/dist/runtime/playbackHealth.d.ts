import type { PlaybackHeldBy, PlaybackMotionBlurReport, PreviewFrameShape } from "./types.js";
/** What counts as a choppy preview; every number of the rule lives here. */
export declare const PLAYBACK_HEALTH: {
    readonly windowSeconds: 3;
    readonly choppyShare: 0.25;
    readonly warmupSeconds: 1;
    readonly reportEveryMs: 1000;
};
export type PlaybackHealthInput = {
    nowMs: number;
    filmTime: number;
    fps: number;
    rate: number;
    playing: boolean;
    hidden: boolean;
    /** A playing video is waiting for data. */
    waiting: boolean;
    heldBy?: PlaybackHeldBy | null;
    frozen?: boolean;
    clock: "audio" | "webaudio" | "monotonic";
    /** Anything that changes how heavy a frame is to draw (window size, zoom). */
    layoutKey: string;
    audio?: {
        el: HTMLMediaElement;
        time: number;
    } | null;
    readMotionBlur?: () => PlaybackMotionBlurReport | null;
};
export declare function watchMediaFetches(doc: Document): () => void;
export declare function heldByMedia(el: HTMLMediaElement, nowMs: number): PlaybackHeldBy;
/** The host re-sends its scale on every resize; only a different scale restarts the window. */
export declare function noteDisplayScale(scale: number): void;
/** Restarts the window after something that stalls playback for reasons unrelated to the level. */
export declare function restartPlaybackHealth(): void;
/** One call per runtime tick: counts frames drawn against frames due while the film plays. */
export declare function notePlaybackFrame(input: PlaybackHealthInput): void;
export declare function readMotionBlurSummary(doc?: Document, win?: Window): PlaybackMotionBlurReport | null;
export declare function readPreviewFrameShape(doc?: Document, win?: Window): PreviewFrameShape;
