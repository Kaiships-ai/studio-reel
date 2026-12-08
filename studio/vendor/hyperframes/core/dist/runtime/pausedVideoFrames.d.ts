export interface PausedVideoFrameRequest {
    video: HTMLVideoElement;
    source: string;
    time: number;
    settled?: boolean;
    seekMode?: "drag" | "commit";
    maxWidth?: number;
}
export interface PausedVideoFrame {
    source: CanvasImageSource;
    timestamp: number;
    duration: number;
    width: number;
    height: number;
    release(): void;
}
/** Decoding lives in the host; core owns composition timing and presentation. */
export interface PausedVideoFrameProvider {
    decode(requests: PausedVideoFrameRequest[], signal: AbortSignal): Promise<PausedVideoFrame[]>;
    suspend?(): Promise<void>;
    dispose(): void;
}
export interface PreparedPausedVideoFrames {
    valid(): boolean;
    present(): boolean;
    refresh(): void;
    release(): void;
}
export declare function getPausedVideoFrame(video: HTMLVideoElement): HTMLCanvasElement | null;
export declare function ownsPausedVideoTime(video: HTMLMediaElement): boolean;
export declare function getPausedExternalVideoFrame(video: HTMLVideoElement): VideoFrame | null;
export declare function captureNativeVideoFrame(video: HTMLVideoElement): HTMLCanvasElement | null;
export declare function nativeSnapshotStyle(video: HTMLVideoElement): CSSStyleDeclaration | null;
export declare function releasePausedVideoFrame(video: HTMLVideoElement): void;
/** Keeps original nodes, URLs, intrinsic sizes and the displayed source clock intact. */
export declare function createPausedVideoFrames(): {
    readonly active: boolean;
    holdNative(videos: HTMLVideoElement[]): () => void;
    skipped: (el: HTMLMediaElement) => boolean;
    retained: (el: HTMLMediaElement) => boolean;
    available: () => boolean;
    setProvider(next: PausedVideoFrameProvider | null): void;
    prepare(requests: PausedVideoFrameRequest[], signal: AbortSignal): Promise<{
        valid: () => boolean;
        present(): boolean;
        refresh(): void;
        release: () => void;
    } | null>;
    suspendProvider: () => Promise<void> | undefined;
    prepareNative(): void;
    notify(): void;
    clear: (keep?: Set<HTMLVideoElement>, current?: (video: HTMLVideoElement, presented: boolean) => boolean) => void;
    destroy(): void;
};
