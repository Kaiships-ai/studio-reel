export interface Fps {
    num: number;
    den: number;
}
export type FpsInput = number | Fps;
export declare function toFps(input: FpsInput): Fps;
export declare function fpsToNumber(fps: Fps): number;
export declare function fpsToFfmpegArg(fps: Fps): string;
export type FpsParseResult = {
    ok: true;
    value: Fps;
} | {
    ok: false;
    reason: "empty" | "not-a-number" | "non-positive" | "out-of-range" | "invalid-fraction" | "ambiguous-decimal";
};
export declare function parseFps(input: string | number): FpsParseResult;
export declare function parseFpsWithDefault(input: string | number | undefined): FpsParseResult;
