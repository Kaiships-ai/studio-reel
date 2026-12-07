/** The rate pitch is tracked at: 8 kHz keeps the 70–500 Hz search cheap. */
export declare const PITCH_RATE = 8000;
export interface PitchPoint {
    t: number;
    hz: number;
}
/** The fundamental of each voiced 40 ms frame of 8 kHz mono, by YIN's cumulative mean normalized difference. */
export declare function pitchTrack(pcm: Float32Array): PitchPoint[];
/** Mono at {@link PITCH_RATE}: channels averaged, a box filter as wide as the step against aliasing, then sampled. */
export declare function atPitchRate(channels: readonly Float32Array[], sampleRate: number): Float32Array;
/** The share of 40 ms frames with a fundamental in the voice range; hits, whooshes and noise have none. */
export declare function voicedShare(channels: readonly Float32Array[], sampleRate: number): number;
