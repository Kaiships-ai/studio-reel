import { BigIntStats } from 'node:fs';
import { PreviewProxyBox } from '@hyperframes/core';
import { ProxyVariant } from './mediaCodecMap.js';

/**
 * Transcodes browser-hostile local video sources (HEVC, ProRes, ...) into a
 * cached, seekable authoring proxy. Consumed by the preview/play/static
 * project routes (U3/U4) to serve a `?hf-proxy=` request; never used on
 * the render path (render always sees the original file).
 *
 * Every caller of a cache key shares one ffmpeg child (in-flight dedupe below). A
 * caller's `signal` detaches that caller; once no caller is left, the copy is
 * dropped from the queue or its ffmpeg is killed.
 */
declare const PROXY_PARAMS_VERSION = "v8";
declare const CACHE_DIR_NAME = ".transcode-cache";
/** A copy that makes no progress this long is ended: a hung encode, not a slow one. */
declare const TRANSCODE_STALL_MS: number;
/** A longer source is copied in pieces this long; a stopped copy keeps its finished pieces and loses at most one. */
declare const PROXY_CHUNK_SECONDS = 15;
declare const PROXY_PENDING_RETRY_AFTER_SECONDS = 2;
declare const DEFAULT_PROXY_WAIT_TIMEOUT_MS: number;
declare class ProxyTranscodeError extends Error {
    readonly exitCode: number | null;
    readonly stderrTail: string;
    constructor(message: string, exitCode: number | null, stderrTail: string);
}
/** ffmpeg is missing or cannot start — an environment condition, not a per-source
 * failure, so the negative cache below keeps it only briefly
 * (installing ffmpeg mid-session must recover without a server restart). */
declare class FfmpegUnavailableError extends ProxyTranscodeError {
    constructor(message?: string, stderrTail?: string);
}
declare class FfmpegMissingFilterError extends ProxyTranscodeError {
    constructor();
}
declare class ProxyCapacityError extends ProxyTranscodeError {
    constructor();
}
declare class StillPastEndError extends ProxyTranscodeError {
    constructor();
}
declare class ProxySourceOutsideProjectError extends ProxyTranscodeError {
    constructor();
}
declare class ProxyWaitTimeoutError extends ProxyTranscodeError {
    constructor(timeoutMs: number);
}
/** Bounds one caller's wait without cancelling the shared in-flight ffmpeg
 * job. Other preview/publish callers still receive the completed cache entry. */
declare function waitForProxy<T>(promise: Promise<T>, timeoutMs?: number): Promise<T>;
/**
 * Computes the absolute path a proxy for this source would live at, without
 * transcoding anything, so a host can check cache state. Pass the request's
 * preview box (`hf-proxy-box`) to name a boxed copy.
 */
declare function getProxyCachePath(projectDir: string, absoluteSourcePath: string, variant?: ProxyVariant, box?: PreviewProxyBox, limitSeconds?: number): Promise<string>;
declare function proxyWindowSeconds(absoluteSourcePath: string, neededSeconds: number): Promise<number | undefined>;
/** How far a copy has got: seconds of the source done, out of its length when that is known. */
interface ProxyProgress {
    doneSeconds: number;
    totalSeconds?: number;
}
declare function clearPlaybackThrottleForTest(): void;
/** Test hook: forget remembered transcode failures (module state persists
 * across tests that don't reload the module). */
declare function clearFailedTranscodesForTest(): void;
declare function proxyScaleFilter(box?: PreviewProxyBox): string;
type SourceFolderKind = "icloud" | "cloud-storage" | "external-volume" | "local";
/** Where a source lives, in the terms that decide whether its file can be read and written normally. */
declare function sourceFolderKind(sourcePath: string): SourceFolderKind;
/** Caps ffmpeg encode threads for every proxy caller so playback keeps cores free. */
declare function proxyEncodeThreads(pieces?: number): number;
declare function proxyCopyProgress(projectDir: string, absoluteSourcePath: string, variant: ProxyVariant, box?: PreviewProxyBox): Promise<number | undefined>;
declare function retryProxyCopy(projectDir: string, absoluteSourcePath: string, variant: ProxyVariant, box?: PreviewProxyBox): Promise<void>;
/** Null while this project has a copy in progress; otherwise a mark that moves when any copy finishes or is refused. */
declare function proxyActivityMark(projectDir: string): Promise<string | null>;
/**
 * Resolves the cached proxy variant for `absoluteSourcePath`, transcoding it at
 * most once per cache key: concurrent calls for a key share one ffmpeg child,
 * other keys queue through the concurrency limiter above. Throws
 * `ProxyTranscodeError` on failure (missing ffmpeg, a nonzero exit, a source
 * that changed meanwhile); route handlers decide how to surface that (502).
 * A `box` makes a smaller preview-only copy with its own cache entry; without
 * one the copy keeps the source size (CLI play, static servers, publish).
 * `priority` moves the copy ahead of every normal queued copy; a `signal`
 * lets this caller leave (see the detachment note at the top of this file).
 */
declare function resolveProxy(projectDir: string, absoluteSourcePath: string, variant?: ProxyVariant, box?: PreviewProxyBox, options?: ResolveProxyOptions): Promise<string>;
/** Batch resolve for check and publish: at most MAX_CONCURRENT_TRANSCODES of its own requests in
 * flight (other callers can still fill the queue). A copy is ended only when it stops making
 * progress (TRANSCODE_STALL_MS), so a long source that keeps moving is never cut by a clock. */
declare function resolveProxies(projectDir: string, sources: ReadonlyArray<{
    sourcePath: string;
    variant: ProxyVariant;
    box?: PreviewProxyBox;
    limitSeconds?: number;
}>, onSettled?: (index: number) => void, onProgress?: (index: number, progress: ProxyProgress) => void, signal?: AbortSignal): Promise<PromiseSettledResult<string>[]>;
/** One JPEG of the source at a time (to a tenth of a second), sized like the copy's box. A
 * caller's `signal` detaches that caller; once no caller is left, the still's ffmpeg is ended. */
declare function resolveStill(projectDir: string, absoluteSourcePath: string, atSeconds: number, box?: PreviewProxyBox, startUncachedStill?: (make: () => Promise<string>) => Promise<string>, signal?: AbortSignal): Promise<string>;
interface ResolveProxyOptions {
    checkedSource?: BigIntStats;
    limitSeconds?: number;
    /** How long this caller waits for a copy still being made (never for the lookup); then `ProxyWaitTimeoutError`. */
    waitMs?: number;
    priority?: boolean;
    background?: boolean;
    /** True while the preview is actively playing; caps concurrent transcodes to one at a time. */
    playing?: boolean;
    signal?: AbortSignal;
    /** Hears how far the shared copy has got, from the first caller's start to the copy's end. */
    onProgress?: (progress: ProxyProgress) => void;
}

export { CACHE_DIR_NAME, DEFAULT_PROXY_WAIT_TIMEOUT_MS, FfmpegMissingFilterError, FfmpegUnavailableError, PROXY_CHUNK_SECONDS, PROXY_PARAMS_VERSION, PROXY_PENDING_RETRY_AFTER_SECONDS, ProxyCapacityError, type ProxyProgress, ProxySourceOutsideProjectError, ProxyTranscodeError, ProxyWaitTimeoutError, type ResolveProxyOptions, type SourceFolderKind, StillPastEndError, TRANSCODE_STALL_MS, clearFailedTranscodesForTest, clearPlaybackThrottleForTest, getProxyCachePath, proxyActivityMark, proxyCopyProgress, proxyEncodeThreads, proxyScaleFilter, proxyWindowSeconds, resolveProxies, resolveProxy, resolveStill, retryProxyCopy, sourceFolderKind, waitForProxy };
