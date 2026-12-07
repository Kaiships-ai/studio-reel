import type { EditingElementHandle } from "../editingElement.js";
export type SnapshotValue = number | string | boolean | null | SnapshotValue[] | {
    [key: string]: SnapshotValue;
};
export interface GsapSnapshotTween {
    targets: EditingElementHandle[];
    /** The tween's vars; functions, elements and other live objects are left out. */
    vars: Record<string, SnapshotValue>;
    start: number;
    duration: number;
    from: boolean;
    initted: boolean;
    /** GSAP's parse of each channel: start `s` and change `c`. */
    parsed: Array<{
        p: string;
        s: number;
        c: number;
    }>;
    /** A keyframed tween's steps, timed within the tween. */
    parts: GsapSnapshotTween[];
}
export interface GsapSnapshotTimeline {
    id: string;
    time: number | null;
    defaultEase: string | null;
    tweens: GsapSnapshotTween[];
}
export interface GsapSnapshotTarget {
    handle: EditingElementHandle;
    id: string;
    className: string;
    /** GSAP's current value of each channel a tween animates, and of x and y. */
    values: Record<string, number>;
}
export interface GsapSnapshot {
    /** The player's time when read; null without a player. */
    time: number | null;
    defaultEase: string | null;
    timelines: GsapSnapshotTimeline[];
    globalTweens: GsapSnapshotTween[];
    targets: GsapSnapshotTarget[];
}
/** Every tween on the frame's timelines, after any seek in flight has painted. Throws past a bound. */
export declare function gsapSnapshot(): Promise<GsapSnapshot>;
