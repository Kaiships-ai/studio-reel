import { type EditingDraftEnd } from "../editingDraftEnd.js";
export interface SetPatchProps {
    x?: number;
    y?: number;
    rotation?: number;
    rotationX?: number;
    rotationY?: number;
    rotationZ?: number;
    z?: number;
    transformPerspective?: number;
    scaleX?: number;
    scaleY?: number;
    scale?: number;
    opacity?: number;
    width?: number;
    height?: number;
}
/** A single keyframe step's numeric channels (the GSAP array-keyframe form). */
export type KeyframeStep = Record<string, number>;
export type RuntimeTweenChange = {
    kind: "set";
    props: SetPatchProps;
} | {
    kind: "keyframes";
    keyframes: KeyframeStep[];
} | {
    kind: "keyframe-rebuild";
    pct: number;
    props: KeyframeStep;
} | {
    kind: "global-set";
    props: SetPatchProps;
};
export interface PatchableTween {
    targets?: () => Element[];
    vars?: Record<string, unknown>;
    duration?: () => number;
    startTime?: () => number;
    invalidate?: () => unknown;
    kill?: () => void;
    parent?: PatchableTimeline;
}
export interface PatchableTimeline {
    getChildren?: (deep: boolean) => PatchableTween[];
    time?: () => number;
    to?: (targets: Element[], vars: Record<string, unknown>, position?: number) => unknown;
}
export interface PatchTarget {
    timelines: Record<string, PatchableTimeline> | null | undefined;
    document: Document | null | undefined;
    gsap: {
        set?: (target: Element, vars: Record<string, number>) => void;
    } | null | undefined;
    player: {
        getTime?: () => number;
        seek?: (t: number) => void;
    } | null | undefined;
}
export declare function matchesElement(tween: PatchableTween, el: Element): boolean;
/** Whether a keyframe tween's steps carry one of `channels`, in the object, array or object-of-arrays form. */
export declare function keyframeVarsCarryChannel(vars: Record<string, unknown> | undefined, channels: string[]): boolean;
export interface ResolvedTween {
    tween: PatchableTween;
    timeline: PatchableTimeline;
}
/** The live tween on `selector`; `channels` keeps an {x,y} patch off a co-located rotation-only set. */
export declare function resolveTween(target: PatchTarget, selector: string, kind: "keyframe" | "set", compositionId?: string, channels?: string[]): ResolvedTween | null;
/** The element a base `gsap.set` was applied to, or null when it could not be applied. */
export declare function applyGlobalSet(target: PatchTarget, selector: string, props: SetPatchProps): Element | null;
/** `deferSeek`: a group commit renders once after its last patch, or queued members repaint stale. */
export declare function patchTween(target: PatchTarget, selector: string, change: Exclude<RuntimeTweenChange, {
    kind: "global-set";
}>, compositionId?: string, deferSeek?: boolean, patchedTweens?: PatchableTween[]): boolean;
/** A base value never renders, so a batch renders on its last tween patch, whatever follows it. */
export declare function lastTweenPatch(patches: ReadonlyArray<{
    change: RuntimeTweenChange;
}>): number;
export type PatchTweensParams = {
    patches: Array<{
        selector: string;
        change: RuntimeTweenChange;
    }>;
    seek: boolean;
    endsDrafts?: EditingDraftEnd[];
};
export declare function parsePatchTweens(params: unknown): PatchTweensParams | null;
export declare function parsePatchTweensRequest(params: unknown): PatchTweensParams | null;
/** The frame patching its own timelines: every patch must land, and it renders once at the end. */
export declare function patchTweens({ patches, seek, endsDrafts }: PatchTweensParams): {
    patched: boolean;
};
