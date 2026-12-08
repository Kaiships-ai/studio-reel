/** An inert Chrome switch on every browser HyperFrames launches, so orphan cleanup can tell its own from other tools'. */
export declare const HYPERFRAMES_BROWSER_MARKER_ARG = "--hyperframes-owned-browser";
/** Set by a caller that runs several renders at once, so each one's browsers and warm checks name it. */
export declare const HYPERFRAMES_OWNER_ENV = "HYPERFRAMES_OWNER";
export declare const HYPERFRAMES_OWNER_ARG = "--hyperframes-owner";
export declare function hyperframesOwnerArgs(source?: NodeJS.ProcessEnv): string[];
export declare function withHyperframesBrowserMarker(args?: readonly string[], source?: NodeJS.ProcessEnv): string[];
export declare const withoutHyperframesOwner: (args: readonly string[]) => string[];
