export declare function restSceneAt(timeline: object, time: number): void;
export declare const sceneRestingAt: (timeline: object) => number | undefined;
export declare function takeSceneRedrawDue(timeline: object): boolean;
export declare function markRestingScenesForRedraw(timelines: readonly object[]): void;
