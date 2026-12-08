export declare const GSAP_CDN_VERSION = "3.15.0";
export declare const GSAP_BASE_URL_META = "hyperframes-gsap-base-url";
export declare const GSAP_PLUGIN_LOAD_ATTR = "data-hf-gsap-plugin";
export declare const NO_PATH_TWEEN_META = "hf-no-path-tween";
export declare const namesMotionPath: (script: string) => boolean;
export declare function isGsapCoreUrl(src: string): boolean;
export declare function motionPathBesideGsap(gsapFile: string): string;
/** An npm-style mirror root; callers choose configuration without coupling this helper to a host. */
export declare function normalizeGsapBaseUrl(baseUrl?: string): string;
/** A same-origin path to the host's bundled GSAP, which holds only GSAP_CDN_VERSION. */
export declare function normalizeGsapLocalRoot(root: string): string;
export declare function gsapCdnDist(gsapVersion?: string, baseUrl?: string): string;
export declare function motionPathPluginUrl(gsapVersion?: string, baseUrl?: string): string;
/** The plugin a preview may load: an absolute mirror, the document's own origin, or (`pageOwned`) the page's GSAP. */
export declare function previewMotionPathSrc(page: {
    gsapFile: string | null;
    mirror?: string | null;
    version?: string;
    documentUrl: string;
    baseUrl: string;
    pageOwned: boolean;
}): string | null;
