type Frame = Pick<VideoFrameCallbackMetadata, "mediaTime" | "width" | "height">;
/** Install before authored scripts: Three's VideoTexture registers its first callback in its constructor. */
export declare function installPausedVideoCallbacks(): void;
export declare function stagePausedVideoCallbacks(video: HTMLVideoElement, frame: Frame): void;
/** Notify once before composition redraw; callbacks registered from a callback wait for the next frame. */
export declare function flushPausedVideoCallbacks(video: HTMLVideoElement): void;
export declare function releasePausedVideoCallbacks(video: HTMLVideoElement): void;
/** Recovery must observe native frames even while authored callbacks still see staged pixels. */
export declare function observeNativeVideoFrames(video: HTMLVideoElement, onFrame: () => boolean): () => void;
export {};
