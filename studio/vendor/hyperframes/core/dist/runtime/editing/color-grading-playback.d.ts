import type { HfColorGradingTarget } from "../../colorGrading.js";
/** Plays the target video muted and looping for a live preview; null stops the one playing. */
export type ColorGradingPlaybackRequest = {
    params: {
        target: HfColorGradingTarget | null;
    };
    result: {
        started: boolean;
    };
};
export declare function parseColorGradingPlaybackParams(params: unknown): ColorGradingPlaybackRequest["params"] | null;
export declare function colorGradingPlayback({ target, }: ColorGradingPlaybackRequest["params"]): ColorGradingPlaybackRequest["result"];
