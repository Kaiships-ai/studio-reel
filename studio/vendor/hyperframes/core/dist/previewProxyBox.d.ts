/** Query parameter carrying the largest box, in device pixels, a preview shows a proxied video at. */
export declare const PREVIEW_PROXY_BOX_PARAM = "hf-proxy-box";
export declare const PREVIEW_PROXY_LIGHT_PARAM = "hf-proxy-light";
export declare const PREVIEW_PROXY_RETRY_PARAM = "hf-proxy-retry";
export declare const PREVIEW_PROXY_STILL_PARAM = "hf-proxy-still";
export declare const PREVIEW_PROXY_PROGRESS_HEADER = "X-HF-Proxy-Progress";
export declare const PREVIEW_PROXY_PRIORITY_HEADER = "X-HF-Proxy-Priority";
export type ProxyPriorityHint = {
    priority?: boolean;
    background?: boolean;
    playing?: boolean;
};
export declare function formatProxyPriorityHeader({ priority, background, playing, }: ProxyPriorityHint): string | undefined;
export declare function parseProxyPriorityHeader(raw: string | undefined): ProxyPriorityHint;
export type PreviewProxyBox = {
    width: number;
    height: number;
};
/** Rounds a shown box up to the size ladder; null when it is empty or larger than any rung. */
export declare function quantizePreviewProxyBox(width: number, height: number): PreviewProxyBox | null;
export declare function formatPreviewProxyBox(box: PreviewProxyBox): string;
/** Accepts only ladder rungs, so a client cannot make one cached copy per pixel. */
export declare function parsePreviewProxyBox(raw: string): PreviewProxyBox | null;
export declare const PREVIEW_QUALITY_LEVELS: readonly [1, 0.5, 0.25, 0.125];
export type PreviewQuality = (typeof PREVIEW_QUALITY_LEVELS)[number];
export declare function isPreviewQuality(value: unknown): value is PreviewQuality;
export type PreviewSourceFacts = {
    width: number;
    height: number;
    bitDepth: number;
    bitrate: number;
    codec?: string;
    frameRate?: number;
    variableFrameRate?: boolean;
    sampleAspectRatio?: number;
    rotation?: number;
    hasAlpha?: boolean;
};
export declare const HEAVY_PIXEL_SHARE = 0.5;
export declare const HEAVY_BITRATE = 40000000;
export declare function scalePreviewProxyBox(box: PreviewProxyBox, level: PreviewQuality): PreviewProxyBox;
export declare function isOversizedForPreview(facts: PreviewSourceFacts, box: PreviewProxyBox): boolean;
export declare function isHeavyForPreview(facts: PreviewSourceFacts, copyBox: PreviewProxyBox): boolean;
export declare function wantsLighterCopy(facts: PreviewSourceFacts, box: PreviewProxyBox, level: PreviewQuality): boolean;
