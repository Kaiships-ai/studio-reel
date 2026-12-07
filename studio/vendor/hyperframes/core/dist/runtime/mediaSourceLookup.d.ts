import type { PreviewSourceFacts } from "../previewProxyBox.js";
declare global {
    interface Window {
        __HF_MEDIA_SOURCE_FACTS__?: Record<string, PreviewSourceFacts>;
    }
}
export declare function currentSrcValue(el: HTMLMediaElement): string;
/** The decoded, query-free pathname the server's maps are keyed by; null with no src or a cross-origin one. */
export declare function deriveCodecMapKey(el: HTMLMediaElement): string | null;
export declare function lookupCodecMapEntry<T>(pathname: string, map: Record<string, T>): T | null;
export declare function sourceFactsOf(el: HTMLMediaElement): PreviewSourceFacts | null;
export declare function sourceFactsOfSrc(src: string): PreviewSourceFacts | null;
