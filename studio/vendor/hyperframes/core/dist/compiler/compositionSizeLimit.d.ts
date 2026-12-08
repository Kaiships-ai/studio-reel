import { MAX_COMPOSITION_HTML_BYTES, MAX_EXPANDED_COMPOSITION_BYTES } from "@hyperframes/lint";
export { MAX_COMPOSITION_HTML_BYTES, MAX_EXPANDED_COMPOSITION_BYTES };
/** About 4x the largest composition in 7 days of production renders (24,800 elements). */
export declare const MAX_EXPANDED_ELEMENTS = 100000;
export declare function isCompositionTooLargeError(error: unknown): error is Error;
export declare const REMOTE_SCRIPTS = "remote scripts";
export declare const REMOTE_STYLESHEETS = "remote stylesheets";
export declare const LOCAL_SCRIPTS = "local scripts";
export declare const LOCAL_STYLESHEETS = "local stylesheets";
export declare const ENTRY_PAGE = "the entry page";
/** Adds up every mount a render inlines, and what it generates for them, and throws past a limit. */
export declare class CompositionExpansionBudget {
    private bytes;
    private mounts;
    private generated;
    private elements;
    chargeElements(file: string, count: number): void;
    /** `bytes` may be negative when a reserved upper bound is settled to the real size. */
    chargeGenerated(file: string, bytes: number): void;
    get generatedRoom(): number;
    chargeGeneratedIfItFits(bytes: number): boolean;
    charge(file: string, bytes: number): void;
}
/**
 * Throws {@link CompositionTooLargeError} when `path` is a file over the limit, before anything
 * reads it. A missing path or a folder passes, so the caller's own read reports it as before.
 */
export declare function assertCompositionFileSize(path: string, file: string): void;
