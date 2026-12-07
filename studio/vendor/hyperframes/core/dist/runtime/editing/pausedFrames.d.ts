import type { PausedVideoFrameProvider, PausedVideoFrameRequest } from "../pausedVideoFrames.js";
/** The query options the runtime's media proxy adds to a src; any other key never leaves the frame. */
export declare const PAUSED_FRAME_PARAMS: readonly ["hf-proxy", "hf-proxy-box", "hf-proxy-light", "hf-proxy-retry"];
/** The most image bytes one decode may hand back; the runtime presents no more at once either. */
export declare const PAUSED_FRAME_BYTES: number;
/** The most sources one decode may name. */
export declare const PAUSED_FRAME_SOURCES = 4;
export interface PausedFrameAsk {
    path: string;
    params: Record<string, string>;
    time: number;
    /** Hints from the frame: they shape decode timing and size, never what is read. */
    frameRate?: number;
    variableFrameRate?: boolean;
    seekMode?: "drag" | "commit";
    maxWidth?: number;
}
export interface PausedFrameImage {
    image: ImageBitmap;
    timestamp: number;
    duration: number;
    width: number;
    height: number;
}
export type PausedFrameAskMessage = {
    type: "decode";
    id: number;
    asks: PausedFrameAsk[];
} | {
    type: "abort";
    id: number;
} | {
    type: "suspend";
    id: number;
} | {
    type: "close";
};
export type PausedFrameReply = {
    type: "frames";
    id: number;
    frames: PausedFrameImage[];
} | {
    type: "failed";
    id: number;
    message: string;
} | {
    type: "suspended";
    id: number;
};
/** One message from the frame, or null for anything off-shape. Paths are checked by the host, not here. */
export declare function parsePausedFrameAsk(data: unknown): PausedFrameAskMessage | null;
/** The ask for one request: only a src on the document's own server, by path and proxy options. */
export declare function pausedFrameAsk(request: PausedVideoFrameRequest): PausedFrameAsk | null;
/** The runtime's provider over `port`: each decode is one ask, answered by Studio with transferred images. */
export declare function portPausedVideoProvider(port: MessagePort): PausedVideoFrameProvider;
