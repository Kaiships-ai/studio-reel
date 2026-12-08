import { BigIntStats } from 'node:fs';
import { PreviewSourceFacts, PreviewProxyBox } from '@hyperframes/core';

interface FfprobeRunResult {
    status: number | null;
    stdout: string | Buffer;
    stderr: string | Buffer;
    /** Spawn-level failure (covers both `NodeJS.ErrnoException` and
     * `ExecFileException`); only `code === "ENOENT"` is ever inspected. */
    error?: {
        code?: string | number | null | undefined;
    };
}
/** Injectable ffprobe runner. May be synchronous (tests) or async (the
 * default `execFile`-based runner below), so cold scans can run many probes
 * concurrently off the event loop. */
type FfprobeRunner = (command: string, args: string[], options?: {
    timeout?: number;
    maxBuffer?: number;
    signal?: AbortSignal;
}) => FfprobeRunResult | Promise<FfprobeRunResult>;

/**
 * One reusable answer to "what codec is this asset, and is it browser-hostile?",
 * built on top of `mediaMetadata.ts`'s ffprobe-backed prober so studio-server
 * probes each asset once instead of running a second prober.
 */
interface AssetCodecFacts {
    codecName: string;
    browserHostile: boolean;
    /** Coarse `canPlayType()` input; `null` when not applicable (safe codec) or
     * when no representative mime exists (ProRes: browsers never decode it, so
     * the runtime always proxies rather than probing `canPlayType`). */
    representativeMime: string | null;
    /** Source carries an alpha channel (`MediaMetadata.hasAlpha`). Alpha sources use a
     * VP8/WebM proxy so their transparency is preserved across Chromium builds. */
    hasAlpha: boolean;
    /** Size, bit depth and bitrate, for deciding whether a playable file deserves a lighter copy. */
    source?: PreviewSourceFacts;
    /** ffprobe's `pix_fmt`: H.264 plays in browsers only as 8-bit 4:2:0. */
    pixelFormat?: string;
}
/** Server-root-relative URL pathname -> that asset's codec facts. */
type MediaCodecMap = Record<string, AssetCodecFacts>;
interface BrowserHostileCodec {
    /** Coarse `canPlayType()` input; `null` when no representative mime exists
     * (ProRes: browsers never decode it, so the runtime always proxies rather
     * than probing `canPlayType`). */
    representativeMime: string | null;
    /**
     * Whether the server may transcode before any browser asks. True only where
     * no cross-platform decode exists, so some client is sure to need the
     * substitute; false where the first `?hf-proxy=` request can do it lazily.
     */
    prewarm: boolean;
}
/**
 * Browser-hostile codec table v1: the codecs with a known answer; one not here and not in
 * `BROWSER_PLAYABLE_CODECS` is hostile too. `ffprobe` cannot emit exact RFC 6381 codec strings, so
 * these `representativeMime` values are deliberately coarse (a false
 * positive costs one proxy transcode, never correctness; a false negative is
 * rescued by the runtime's reactive zero-videoWidth swap).
 */
declare const BROWSER_HOSTILE_CODECS: Record<string, BrowserHostileCodec>;
declare function browsersCannotDecode(codecName: string, pixelFormat?: string): boolean;
/** The pre-warm gate: true only for codecs with no cross-platform browser
 * decode, so some client will ask. See `BrowserHostileCodec.prewarm`. */
declare function shouldPrewarmProxy(facts: AssetCodecFacts): boolean;
/** Snapshot of this process's pre-warm demand counters. */
declare function mediaProxyDemand(): {
    prewarmsRequested: number;
    proxyRequests: number;
};
/**
 * One proxy asked for before any browser wanted it. "Requested", not
 * "started": a warm cache makes `resolveProxy` a no-op and this counter cannot
 * see that, so it is an upper bound on transcodes, not a measure of CPU. The
 * number it does answer exactly is the one that decides policy — a nonzero
 * count beside `proxyRequests: 0` means nothing ever redeemed the pre-warm.
 *
 * The per-asset line is debug-only: a composition with fifty hostile clips
 * would otherwise print fifty JSON lines into a clack-formatted terminal on
 * every re-render. The exit summary carries the same numbers unconditionally.
 */
declare function recordProxyPrewarm(): void;
/** One proxy resolved for a browser that asked, counted on the path that calls
 * `resolveProxy` so it shares a unit with `prewarmsRequested`. A 304 does not
 * count; an unconditional Range refill still does, so read it as zero versus
 * nonzero. Never logged per event, only in the exit summary. */
declare function recordProxyRequest(): void;
type ProxyVariant = "h264" | "vp8";
type ProxyVariantRequest = ProxyVariant | "auto";
declare const PROXY_VARIANT_CONFIG: Record<ProxyVariant, {
    extension: ".mp4" | ".webm";
    contentType: "video/mp4" | "video/webm";
}>;
declare const PROXY_STILL_EXTENSION = ".jpg";
declare function isProxyVariant(value: string): value is ProxyVariant;
declare function isProxyVariantRequest(value: string): value is ProxyVariantRequest;
declare function proxyVariantFor(facts: AssetCodecFacts): ProxyVariant;
declare function resolveProxyVariantRequest(request: ProxyVariantRequest, facts: AssetCodecFacts): ProxyVariant | null;
type MediaProxyIneligibilityReason = "browser_safe_codec" | "unknown_codec";
type MediaProxyEligibility = {
    eligible: true;
} | {
    eligible: false;
    reason: MediaProxyIneligibilityReason;
};
/**
 * Single policy gate shared by proactive scans and on-demand proxy routes. A file Chrome can play is
 * eligible only for a lighter copy (`lightBox`, the box that request asks for) and only when it is heavy there.
 */
declare function decideMediaProxyEligibility(facts: AssetCodecFacts | null, lightBox?: PreviewProxyBox): MediaProxyEligibility;
interface CachedAssetProbe {
    /** The file a symlinked path pointed at, so retargeting the link is a miss. */
    target: string;
    version: string;
    facts: AssetCodecFacts | null;
}
/** Per (path, file version) probe cache. Construct one per project/server lifetime
 * and reuse it across scans; a fresh instance defeats the caching benefit. */
type MediaCodecProbeCache = Map<string, CachedAssetProbe>;
declare function createMediaCodecProbeCache(): MediaCodecProbeCache;
/**
 * Codec facts for one video, cached per path until its target or version changes; a hit skips `runner`. Never
 * throws: no video stream, a failed probe or a file other than `checked` gives `null`; only a steady file is cached.
 */
declare function probeAssetCodec(filePath: string, runner?: FfprobeRunner, cache?: MediaCodecProbeCache, checked?: BigIntStats): Promise<AssetCodecFacts | null>;
/** Structurally compatible with `packages/lint/src/hevcPreviewLint.ts`'s
 * (unexported) `HtmlSourceLike`. */
interface HtmlSourceLike {
    html: string;
    compSrcPath?: string;
}
interface ScanProjectMediaCodecMapOptions {
    /** Persisted across calls by the caller for the mtime-cache benefit;
     * defaults to a shared module-level cache when omitted. */
    cache?: MediaCodecProbeCache;
    runner?: FfprobeRunner;
}
/** What a scan of a project's local videos finds: the hostile ones for the proxy map, and every readable one's size. */
interface ProjectMediaScan {
    codecMap: MediaCodecMap;
    /** Root-relative URL pathname -> size, bit depth and bitrate. */
    sourceFacts: Record<string, PreviewSourceFacts>;
}
/** Scans composition HTML for local `<video src>` references; a video that can't be probed is omitted. */
declare function scanProjectMedia(projectDir: string, htmlSources: HtmlSourceLike[], options?: ScanProjectMediaCodecMapOptions): Promise<ProjectMediaScan>;
/** The injection map alone: root-relative URL pathname -> codec facts of the hostile videos. */
declare function scanProjectMediaCodecMap(projectDir: string, htmlSources: HtmlSourceLike[], options?: ScanProjectMediaCodecMapOptions): Promise<MediaCodecMap>;

export { type AssetCodecFacts, BROWSER_HOSTILE_CODECS, type BrowserHostileCodec, type HtmlSourceLike, type MediaCodecMap, type MediaCodecProbeCache, type MediaProxyEligibility, type MediaProxyIneligibilityReason, PROXY_STILL_EXTENSION, PROXY_VARIANT_CONFIG, type ProjectMediaScan, type ProxyVariant, type ProxyVariantRequest, type ScanProjectMediaCodecMapOptions, browsersCannotDecode, createMediaCodecProbeCache, decideMediaProxyEligibility, isProxyVariant, isProxyVariantRequest, mediaProxyDemand, probeAssetCodec, proxyVariantFor, recordProxyPrewarm, recordProxyRequest, resolveProxyVariantRequest, scanProjectMedia, scanProjectMediaCodecMap, shouldPrewarmProxy };
