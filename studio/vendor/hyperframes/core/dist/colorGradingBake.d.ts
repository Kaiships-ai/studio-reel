import { type HfColorGrading, type ResolvedHfColorGrading } from "./colorGrading.js";
import { type CubeLut3D } from "./colorLuts.js";
export interface BakeHfColorGradingCubeOptions {
    /** Points per axis. ffmpeg's lut3d reads 2 to 256. */
    size?: number;
    /** The parsed output LUT, required when the grading names one. */
    lut?: CubeLut3D | null;
}
/**
 * Bakes a colour grade into a `.cube` 3D LUT (red varying fastest) that matches the runtime's
 * shader, for applying the grade outside a browser, e.g. with ffmpeg's lut3d. Throws for a grade
 * with spatial stages (grain, vignette, blur, halftone and the other effects), which no LUT holds.
 */
export declare function bakeHfColorGradingCube(grading: HfColorGrading | ResolvedHfColorGrading, options?: BakeHfColorGradingCubeOptions): string;
