import { type PreviewQuality, type PreviewSourceFacts } from "../previewProxyBox.js";
/**
 * One entry per project-root-relative asset pathname, injected by the
 * server as `window.__HF_MEDIA_CODEC_MAP__` (see the plan's server-contract
 * KTD). `representativeMime` is a coarse per-codec-family MIME string (e.g.
 * `video/mp4; codecs="hvc1.1.6.L120.B0"` for hevc) fed to `canPlayType`;
 * `null` when ffprobe couldn't produce one, in which case the browser check
 * is skipped and `browserHostile` alone decides.
 */
export type MediaCodecMapEntry = {
    codecName: string;
    browserHostile: boolean;
    representativeMime: string | null;
    /** Source carries an alpha channel and therefore needs a VP8/WebM proxy.
     * Optional so pre-alpha-aware maps stay assignable; absent means "no alpha detected". */
    hasAlpha?: boolean;
};
declare global {
    interface Window {
        __HF_MEDIA_CODEC_MAP__?: Record<string, MediaCodecMapEntry>;
    }
}
type ProxyTrigger = "proactive" | "reactive" | "tertiary" | "light";
/** Wires the preview playback clock into proxy polling so the server caps concurrency while playing. */
export declare function setProxyPlayingReader(read: () => boolean): void;
type LightCopyOptions = {
    background?: boolean;
    trackCopy?: boolean;
    onSettled?: () => void;
};
export declare function pausedFrameMaxWidth(el: HTMLVideoElement): number | undefined;
/** The host reports how large it shows this document; copies too small for it are replaced. */
export declare function setProxyDisplayScale(scale: number): void;
/**
 * Render mode never proxies: the codec map arrives by injection (not a
 * fetch, so determinism holds) but render always decodes the original via
 * FFmpeg frame extraction, never a browser-side element. Mirrors the two
 * render-mode signals already used elsewhere in the runtime — the global
 * export-seek config (init.ts) and the per-element `__render_frame_<id>__`
 * sibling image the producer's frame-injection pipeline creates during
 * render (the same check `syncRuntimeMedia`'s `skipForInjectedVideo` makes
 * in media.ts).
 */
export declare function isRenderMode(el: HTMLMediaElement): boolean;
export declare function showStillWhenDue(el: HTMLMediaElement, onScreen: boolean): void;
export declare function playsItsFileUntilCopy(el: HTMLMediaElement): boolean;
/** Each media tick re-decides a clip whose copy is still being made: the one on screen plays its own file, and every
 * other, one that played its file and left the screen included, is held, so at most one oversized file decodes. */
export declare function decideFileTurn(el: HTMLMediaElement, onScreen: boolean): void;
export declare function swapToProxy(el: HTMLMediaElement, entry?: MediaCodecMapEntry | null, trigger?: ProxyTrigger, lightFacts?: PreviewSourceFacts, options?: LightCopyOptions): boolean;
/**
 * Proactive trigger: consult the codec map before an element's first
 * `load()` and swap ahead of time when the browser is known-unlikely to
 * decode it, avoiding an error flash. `<audio>` is never proxied (per the
 * plan's KTD — an HEVC container's AAC track demuxes fine regardless of the
 * browser's video codec support).
 */
export declare function maybeProxyProactively(el: HTMLMediaElement): void;
/** Each media pass: such a clip on screen shows the server's frame at the playhead; a capture waits for it. */
export declare function standInCaptureStill(el: HTMLMediaElement, onScreen: boolean): void;
/** The host's preview quality: below 1, heavy videos play lighter copies at the shown box times the level. */
export declare function setPreviewQuality(level: number): void;
/** The lower levels at which at least one video would get a lighter copy, by the same rule that makes them. */
export declare function levelsWithLighterCopies(): PreviewQuality[];
/** While on, makes those copies one at a time, starting none while `isBusy`. Off by default. */
export declare function setCopiesAhead(on: boolean, isBusy: () => boolean, isShown?: (el: HTMLMediaElement) => boolean): void;
/** The video files the composition plays, grouped by what they are, never by name. */
export declare function describeVideoSources(): Array<{
    codec: string;
    width: number;
    height: number;
    bitDepth: number;
    count: number;
}>;
/** Asks again for the copies that failed, telling the server to forget why they did. */
export declare function retryPreviewCopies(): void;
/**
 * Reactive trigger (the primary catch-all per the plan's KTD): a `<video>`
 * reporting `videoWidth === 0` at `loadedmetadata` has an undecodable (or
 * absent) video track — the common case for an HEVC+AAC file, which fires
 * no error event because the AAC track satisfies the demuxer. Swaps once
 * per element; if the element is already on its proxy src, the proxy
 * itself is the one failing, so this only emits the failure diagnostic.
 *
 * No map, no swaps: the codec map global is only injected on surfaces where
 * auto-proxying is enabled and served, so its absence means a `?hf-proxy=`
 * request would 404 — never swap there. When the map is present but has no
 * entry for this key, swapping stays allowed (unlisted-asset rescue). A
 * mapped alpha entries select the VP8/WebM proxy variant.
 */
export declare function handleMetadataForProxy(el: HTMLMediaElement): void;
/**
 * Tertiary trigger: the `error` event, for the rarer zero-decodable-stream
 * file (video-only hostile codec) where the demuxer has nothing to satisfy
 * it and `loadedmetadata` never fires. Same guards and once-per-element
 * behavior as the reactive path, plus one extra skip: an entry the scan
 * mapped as browser-SAFE that still errors is a corrupt-but-safe file — an
 * proxy of a broken source can't help, so only diagnose.
 */
export declare function handleErrorForProxy(el: HTMLMediaElement): void;
export {};
