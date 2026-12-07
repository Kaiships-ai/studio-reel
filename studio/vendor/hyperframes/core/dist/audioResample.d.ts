/** Band-limited resampling by windowed-sinc interpolation, so analysis reads the same at any decode rate. */
import { type Steps } from "./audioSteps.js";
export declare function resample(samples: Float32Array, from: number, to: number): Float32Array;
export declare function resampleSteps(samples: Float32Array, from: number, to: number): Steps<Float32Array>;
