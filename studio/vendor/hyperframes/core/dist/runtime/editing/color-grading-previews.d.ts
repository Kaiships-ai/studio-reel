import type { HfColorGradingTarget } from "../../colorGrading.js";
import { type GradingPreviewBatch, type GradingPreviewCandidate } from "./color-grading-status.js";
/** Each candidate drawn over the element's current frame; null when nothing could be drawn. */
export type ColorGradingPreviewsRequest = {
    params: {
        target: HfColorGradingTarget;
        candidates: GradingPreviewCandidate[];
        maxDimension: number;
        useMediaTime: boolean;
    };
    result: {
        batch: GradingPreviewBatch | null;
    };
};
export declare function parseColorGradingPreviewsParams(params: unknown): ColorGradingPreviewsRequest["params"] | null;
export declare function colorGradingPreviews({ target, candidates, maxDimension, useMediaTime, }: ColorGradingPreviewsRequest["params"]): Promise<ColorGradingPreviewsRequest["result"]>;
