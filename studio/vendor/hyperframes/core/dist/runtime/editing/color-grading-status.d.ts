import type { HfColorGradingTarget } from "../../colorGrading.js";
/** The page's colour grading runtime as these kinds use it, declared here so the port does not pull
 *  runtime/colorGrading.ts into every build that imports it. */
interface GradingRuntime {
    getStatus(target: HfColorGradingTarget): GradingStatus;
    renderPreviews(target: HfColorGradingTarget, candidates: readonly GradingPreviewCandidate[], options: {
        maxDimension: number;
        useMediaTime: boolean;
    }): Promise<GradingPreviewBatch | null>;
    startPreviewPlayback(target: HfColorGradingTarget): (() => void) | null;
}
interface GradingStatus {
    state: "missing" | "inactive" | "pending" | "active" | "unavailable";
    message: string;
}
export interface GradingPreviewCandidate {
    id: string;
    grading: unknown;
}
export interface GradingPreviewBatch {
    width: number;
    height: number;
    images: Array<{
        id: string;
        dataUrl: string | null;
        error?: string;
    }>;
}
export declare const isRecord: (value: unknown) => value is Record<string, unknown>;
/** The page's colour grading runtime, when it has one. */
export declare const gradingRuntime: () => GradingRuntime | undefined;
/** The media element a colour grading request names, in the shape Studio sends: every key, each nullable. */
export declare function colorGradingTarget(value: unknown): HfColorGradingTarget | null;
/** The grading state of one media element; null when the page has no colour grading runtime. */
export type ColorGradingStatusRequest = {
    params: {
        target: HfColorGradingTarget;
    };
    result: {
        status: GradingStatus | null;
    };
};
export declare function parseColorGradingStatusParams(params: unknown): ColorGradingStatusRequest["params"] | null;
export declare function colorGradingStatus({ target, }: ColorGradingStatusRequest["params"]): ColorGradingStatusRequest["result"];
export {};
