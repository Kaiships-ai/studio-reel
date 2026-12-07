import { PreviewProxyBox } from '@hyperframes/core';
import { S as StudioApiAdapter } from '../types-BtWpdcXb.js';
import { MediaCodecProbeCache, HtmlSourceLike } from './mediaCodecMap.js';
import 'sharp';
import '@hyperframes/parsers';
import '@hyperframes/core/compiler';
import '../projectHistory-CiT3Mvsj.js';
import 'node:fs';

/**
 * Transparent-media-proxy wiring shared by `routes/preview.ts`
 * (docs/plans/2026-07-14-002-feat-transparent-media-proxies-plan.md, unit U3).
 * Split out of the route module to keep it under the repo's 600-line file cap.
 */
/**
 * Preview-route-local adapter surface for the auto-proxy feature. Both
 * fields are optional so any existing `StudioApiAdapter` value remains
 * structurally assignable without editing the shared interface:
 * `autoProxy` defaults to true (on) when omitted — a later unit wires the
 * CLI `--no-proxy` flag / `hyperframes.json` setting through it;
 * `mediaCodecProbeCache` lets a host share one probe cache across
 * preview/play/static-server surfaces instead of each constructing its own.
 */
type PreviewApiAdapter = StudioApiAdapter & {
    autoProxy?: boolean;
    mediaCodecProbeCache?: MediaCodecProbeCache;
    /** Keeps built preview documents across restarts, keyed by project id and preview ETag. */
    previewDocuments?: PreviewDocumentStore;
};
interface PreviewDocumentStore {
    read(key: string): Promise<string | null> | string | null;
    write(key: string, html: string): void;
}
declare function isAutoProxyEnabled(adapter: PreviewApiAdapter): boolean;
/** One probe cache per server instance — construct once in `registerPreviewRoutes`
 * and reuse across every request so the mtime-cache benefit in
 * `scanProjectMediaCodecMap` actually applies. A host that wants to share the
 * cache across other surfaces (play, static project server) can pass its own
 * via `adapter.mediaCodecProbeCache`. */
declare function resolvePreviewMediaCodecProbeCache(adapter: PreviewApiAdapter): MediaCodecProbeCache;
/**
 * ETag salt for `?hf-proxy=` asset requests, mirroring `variablesEtagSalt` in
 * preview.ts: salted by the raw param value plus the transcoder's params
 * version, so a future proxy-recipe change (which bumps `PROXY_PARAMS_VERSION`)
 * or a different proxy variant invalidates cached 304s without needing to
 * touch the proxy file itself.
 */
declare function proxyEtagSalt(raw: string | undefined, box?: PreviewProxyBox): string;
/**
 * Injects `window.__HF_MEDIA_CODEC_MAP__` (the U1 codec-facts scan) into
 * served composition HTML, and fire-and-forget pre-warms `resolveProxy` for
 * every entry whose codec no browser decodes, so an element's proactive swap
 * usually hits a warm cache (KTD: protects the per-origin connection budget
 * under held responses). Conditionally hostile codecs are injected but NOT
 * pre-warmed: the requesting browser usually plays them, and the transcode
 * runs concurrently with its first layout. No second concurrency limiter here
 * — the transcoder's own global bound throttles both pre-warm and
 * element-triggered calls. Pre-warm failures are swallowed; an actual
 * `?hf-proxy=` request surfaces them as a 502 and transcodes lazily.
 * Alpha-bearing entries pre-warm their VP8/WebM variant.
 *
 * The single shared implementation for every auto-proxy surface — the studio
 * preview route (via `injectMediaCodecMap` below) and the CLI's composition /
 * static project servers (via the `./media-proxy-preview` subpath export).
 * Empty maps leave HTML untouched, preserving the normal no-hostile-media
 * preview path. On-demand proxy requests enforce the same eligibility gate.
 */
declare function injectMediaCodecMapIntoHtml(html: string, projectDir: string, htmlSources: HtmlSourceLike[], probeCache?: MediaCodecProbeCache, prewarm?: boolean, 
/** Aborting it stops the pre-warms nobody else waits for. */
signal?: AbortSignal, box?: PreviewProxyBox): Promise<string>;
/**
 * Adapter-aware wrapper used by the studio preview routes: skipped entirely
 * (no scan, no injection) when auto-proxy is off for this adapter.
 */
declare function injectMediaCodecMap(html: string, adapter: PreviewApiAdapter, projectDir: string, compSrcPath: string, probeCache: MediaCodecProbeCache): Promise<string>;

export { type PreviewApiAdapter, type PreviewDocumentStore, injectMediaCodecMap, injectMediaCodecMapIntoHtml, isAutoProxyEnabled, proxyEtagSalt, resolvePreviewMediaCodecProbeCache };
