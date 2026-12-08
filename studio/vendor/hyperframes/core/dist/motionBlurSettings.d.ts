/** The attributes that configure motion blur on a composition root: names, ranges, defaults, parsing. */
export declare const MOTION_BLUR_ATTR: {
    readonly enable: "data-motion-blur";
    readonly shutter: "data-motion-blur-shutter";
    readonly phase: "data-motion-blur-phase";
    readonly samples: "data-motion-blur-samples";
    readonly events: "data-motion-blur-events";
    readonly tier: "data-motion-blur-tier";
};
export declare const MOTION_BLUR_LIMITS: {
    readonly shutterDeg: {
        readonly min: 0;
        readonly max: 720;
        readonly default: 240;
    };
    readonly phaseDeg: {
        readonly min: -360;
        readonly max: 360;
    };
    readonly samples: {
        readonly min: 2;
        readonly max: 64;
    };
};
export type MotionBlurTier = "auto" | "capture" | "filter";
export interface MotionBlurSettings {
    enabled: boolean;
    shutterDeg: number;
    phaseDeg: number | null;
    /** A fixed count per frame; null sizes it to each smear, never under 32. */
    samples: number | null;
    events: boolean;
    tier: MotionBlurTier;
}
export declare function readMotionBlurSettings(attr: (name: string) => string | null): MotionBlurSettings;
/**
 * The attribute writes that make `settings` true on a root: a value to set, or null to remove.
 * A setting at its default is removed, so a root carries only what the author changed.
 */
export declare function motionBlurAttributeEdits(settings: MotionBlurSettings): Record<string, string | null>;
