import type { RuntimeDeterministicAdapter, RuntimeTimelineLike } from "../types.js";
type GsapAdapterDeps = {
    getTimeline: () => RuntimeTimelineLike | null;
};
/**
 * Re-renders a timeline already at `t`, silently, from just below (above at 0) so same-time steps apply in authored
 * order. That step skips a keyframed tween at its start and undoes from-values of tweens starting within it: redo both.
 */
export declare function rerenderGsapTimelineAt(timeline: {
    totalTime: (time: number, suppressEvents?: boolean) => unknown;
    totalDuration?: () => number;
    getChildren?: RuntimeTimelineLike["getChildren"];
}, t: number, structure?: GsapStructureKey): void;
export declare function gsapTimelineOf(timeline: object): object;
export declare function seekGsapTimeline(timeline: RuntimeTimelineLike, t: number, suppressEvents: boolean, structure?: GsapStructureKey, renderFps?: number): boolean;
export declare function redrawGsapTimelineAt(timeline: RuntimeTimelineLike, t: number, structure?: GsapStructureKey): void;
export type GsapStructureKey = {
    owner: object;
    version: string;
};
export type GsapPlaced = {
    _start?: number;
    _ts?: number;
    _repeat?: number;
    parent?: GsapPlaced | null;
    getChildren?: unknown;
    totalDuration?: () => number;
};
export declare function holdLandingMarks(timeline: {
    getChildren?: RuntimeTimelineLike["getChildren"];
}, structure?: GsapStructureKey): () => void;
export declare function holdFrameMarks({ scenes, root, structureOf, }: {
    scenes: RuntimeTimelineLike[];
    root: RuntimeTimelineLike | null;
    structureOf: (timeline: RuntimeTimelineLike) => GsapStructureKey | undefined;
}): (landBack: () => void) => void;
export declare function muteDiscreteCallbacks(timelines: RuntimeTimelineLike[]): () => void;
export declare function createGsapAdapter(deps: GsapAdapterDeps): RuntimeDeterministicAdapter;
export {};
