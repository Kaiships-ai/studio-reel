import { type RestoreAttributesParams, type RestorePlan, type RestoreScope } from "./restoreAttributes.js";
export type SoftReloadWindow = Window & {
    __timelines?: Record<string, unknown>;
    __player?: {
        getTime?: () => number;
        seek?: (t: number) => void;
        isPlaying?: () => boolean;
        play?: () => void;
    };
    __hfForceTimelineRebind?: () => void;
    __hfSuppressSceneMutations?: <T>(fn: () => T) => T;
    __hfStudioManualEditsApply?: () => void;
    __hfMotionPathWaiters?: [ready: () => void, failed: () => void][];
    __hfSwapsWaiting?: number;
    __hfTimelineGenerations?: Map<string, number>;
    gsap?: {
        version?: string;
        registerPlugin?: (...plugins: unknown[]) => unknown;
        set?: (targets: Element | Element[], vars: Record<string, unknown>) => void;
    };
    MotionPathPlugin?: unknown;
};
/** What one standalone `gsap.set` in the outgoing script wrote: its selector and the CSS names. */
export type StandaloneSet = {
    selector: string;
    props: string[];
};
export type SoftReloadResult = "applied" | "verify-failed" | "cannot-soft-reload" | "superseded";
export interface SoftReloadInput {
    script: string;
    /** The time to seek the rebuilt timeline to; the player's own time when absent. */
    time?: number;
    /** What the outgoing script's standalone sets wrote, which no timeline child records. */
    sets: readonly StandaloneSet[];
    /** An element's authored style text: null when unknown, undefined when its file is not at hand. */
    authoredStyle: (el: Element, file: string | null, ownFile: string | null) => string | null | undefined;
    /** A sealed timing edit's saved timing, which a reachable preview's commit already patched live. */
    timing?: SavedTiming;
    restorePlan?: RestorePlan;
}
/** The attributes the runtime derives clip windows and the film's length from. */
export declare const TIMING_ATTRIBUTES: Set<string>;
/** `[key, attributes]` per element of the saved file, keyed as `authoredKey` keys a live one. */
export type SavedTiming = Array<[string, Array<[string, string]>]>;
type TimingPlan = Array<[Element, Array<[string, string]>]>;
/** Each live element of `ownFile` with the saved timing it lacks; null when one is missing or two share a key. */
export declare function planSavedTiming(doc: Document, ownFile: string | null, timing: SavedTiming): TimingPlan | null;
export declare const applyTimingPlan: (plan: TimingPlan) => void;
/** The CSS names a tween's vars write; GSAP's own keys (ease, duration) are not CSS and restore as no-ops. */
export declare function tweenedProps(vars: unknown): string[];
export declare function elementTargets(tween: {
    targets?: () => unknown[];
}): Element[];
export declare function authoringFile(el: Element): string | null;
/** Each element the re-run rebuilds, with the CSS names its killed tweens wrote. */
export declare function collectResetTargets(win: {
    __timelines?: Record<string, unknown>;
}, doc: Document, targetKeys: string[], sets?: readonly StandaloneSet[]): Map<Element, Set<string>>;
export declare function compositionFile(doc: Document, targetKeys: string[]): string | null;
export declare function recordLiveSet(el: Element, vars: Record<string, unknown>): void;
export declare function findGsapScriptElements(doc: ParentNode): HTMLScriptElement[];
export declare function timelineKeys(scriptText: string): string[];
/** The script elements that register one of `keys` on `window.__timelines`. */
export declare function scriptsRegistering(scripts: readonly HTMLScriptElement[], keys: readonly string[]): HTMLScriptElement[];
export declare function restoreAuthoredStyle(style: CSSStyleDeclaration, authored: CSSStyleDeclaration | null, tweened: Set<string>): void;
export declare function finalizeSoftReload(win: SoftReloadWindow, currentTime: number): void;
export declare function swapWaiting(win?: SoftReloadWindow): boolean;
/** Loads and registers MotionPathPlugin ahead of a re-run that needs it, unless the page is marked path-free. */
export declare function preloadMotionPath(win?: SoftReloadWindow, doc?: Document): void;
export declare function softReloadFrame(win: SoftReloadWindow, doc: Document, input: SoftReloadInput): SoftReloadResult | Promise<SoftReloadResult>;
export declare const MAX_SOFT_RELOAD_SCRIPT = 1000000;
export type SoftReloadParams = {
    script: string;
    time: number;
    sets: StandaloneSet[];
    /** `[key, style]`: key `hf:<data-hf-id>` or `#<id>`, style the element's authored style text. */
    authored: Array<[string, string]>;
    /** Empty unless a timing edit: the saved file's timing, applied before the re-run's rebind. */
    timing: SavedTiming;
    /** An undo's or redo's restored attributes, set as `restore-attributes` would before the re-run. */
    restore: RestoreScope[];
};
export type SoftReloadRerun = Omit<SoftReloadParams, "time" | "restore">;
export declare function parseSavedTiming(value: unknown): SavedTiming | null;
export declare function parseSoftReload(params: unknown): SoftReloadParams | null;
/** The key Studio files an element's authored style under: its hf-id, else its id. */
export declare function authoredKey(el: Element): string | null;
/** The frame re-running its own script: only elements of the saved file have authored styles to use. */
export declare function softReload(params: SoftReloadParams): Promise<{
    result: SoftReloadResult;
}>;
/** `restore-attributes` with the re-run it may need; any other key still refuses the whole request. */
export declare function parseRestoreAttributesRerun(params: unknown): RestoreAttributesParams | null;
/** An element GSAP has parsed is restored by re-running the script, in the same request that sent it. */
export declare function restoreAttributesOrRerun(params: RestoreAttributesParams): Promise<{
    applied: boolean;
    reran: boolean;
}>;
export {};
