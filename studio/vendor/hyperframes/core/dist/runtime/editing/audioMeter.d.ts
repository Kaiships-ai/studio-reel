import type { StereoLevel } from "../levelTap.js";
export type AudioMeterParams = {
    on: boolean;
};
export type AudioMeterLevels = {
    master: StereoLevel;
    groups: Record<string, StereoLevel>;
};
export declare function parseAudioMeter(params: unknown): AudioMeterParams | null;
type LevelTaps = {
    start(): void;
    stop(): void;
    read(): AudioMeterLevels;
};
/** `levels` is null while the taps are off, or when this runtime has no audio graph. */
export declare function audioMeter({ on }: AudioMeterParams, meter: LevelTaps | undefined): {
    levels: AudioMeterLevels | null;
};
export {};
