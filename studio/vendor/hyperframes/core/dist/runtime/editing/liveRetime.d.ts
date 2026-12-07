import { type SavedTiming } from "./softReload.js";
export interface TweenTiming {
    selector: string;
    start: number;
    duration: number;
    wasStart: number;
    wasDuration: number;
    moved: boolean;
    /** Its place in the script, which is the order a fresh run adds it to the timeline. */
    source: number;
}
/** A move planned from the saved scripts: `tweens` in the live timeline's child order. */
export type RetimePlan = {
    key: string;
    after: string;
    tweens: TweenTiming[];
};
/**
 * Moves the live tweens `plan` names and records the saved script as `script`'s text.
 * False, with nothing changed, when the live timeline is not exactly what the plan read.
 */
export declare function retimeLiveTweens(win: {
    __timelines?: Record<string, unknown>;
} | null, script: HTMLScriptElement, plan: RetimePlan): boolean;
/** `timing`: the saved file's clip and film timing, which no commit could patch into a sealed frame. */
export type LiveRetimeParams = RetimePlan & {
    time: number;
    timing: SavedTiming;
};
/** "unchanged": nothing moved, so only a re-run syncs it; "failed": the preview may be half-moved. */
export type LiveRetimeResult = "moved" | "unchanged" | "failed";
export declare function parseLiveRetime(params: unknown): LiveRetimeParams | null;
/** The frame moving its own tweens to the plan Studio made from the saved scripts, then re-seeking. */
export declare function liveRetime(params: LiveRetimeParams): {
    result: LiveRetimeResult;
};
