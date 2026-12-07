import { type CompositionDurationResult } from "@hyperframes/parsers/composition-duration";
import { findRootCompositionElement, readCompositionSizeFromDocument } from "./compositionDimension.js";
import { createRuntimeStartTimeResolver } from "./startResolver.js";
export { findRootCompositionElement, readCompositionSizeFromDocument };
export declare const LOOP_INFLATED_TIMELINE_SECONDS = 7200;
/** One frame at 60 fps: a timeline, floor or fallback this short or shorter is no length at all. */
export declare const MIN_VALID_TIMELINE_DURATION_SECONDS: number;
type StartResolver = Pick<ReturnType<typeof createRuntimeStartTimeResolver>, "resolveStartForElement" | "resolveDurationForElement">;
/** The size the runtime reports to its host. */
export declare function readCompositionSize(root: Element): {
    width: number | null;
    height: number | null;
};
type MediaTiming = {
    mediaStart: (el: HTMLMediaElement) => number;
    mediaDuration: (el: HTMLMediaElement) => number | null;
};
/** The timed `<video>`/`<audio>` whose window ends last, and where it ends. */
export declare function longestMediaWindow(doc: ParentNode, media: MediaTiming): {
    seconds: number;
    element: HTMLMediaElement;
} | null;
export declare function resolveMediaWindowDurationSeconds(doc: ParentNode, media: MediaTiming): number | null;
/** The latest of the root's declared length and its direct sub-compositions' ends. */
export declare function resolveAuthoredCompositionFloorSeconds(root: Element, startResolver: StartResolver): number | null;
/** The last-resort length: the latest end among the root's timed clips. Until every clip's length
 *  is known it is unresolved, so a renderer that reads it once cannot lock in a short one.
 *  `unregisteredLottie`: a Lottie library is loaded, so animations may still register. */
export declare function resolveContentDerivedDuration(root: Element, startResolver: StartResolver, { unregisteredLottie }: {
    unregisteredLottie: boolean;
}): CompositionDurationResult;
export type CompositionLengthInputs = {
    declared: number | null;
    timeline: () => number | null;
    floors: () => ReadonlyArray<number | null>;
    fallback: number;
    derived: () => number;
};
export type CompositionLengthFrom = "declared" | "timeline" | "floor" | "fallback" | "derived";
export type CompositionLengthSource = {
    from: CompositionLengthFrom;
} | {
    from: "media";
    tag: string;
    src: string;
    trimmed: boolean;
};
export declare function resolveCompositionLengthSeconds(input: CompositionLengthInputs): number;
/** A declared root length is the length; else the longest of timeline, floors and fallback (a
 *  loop-inflated timeline yields to a floor or fallback); else the length derived from the clips.
 *  `from` names the input that set it, and `floorIndex` which floor when a floor did. */
export declare function resolveCompositionLength(input: CompositionLengthInputs): {
    seconds: number;
    from: CompositionLengthFrom;
    floorIndex: number | null;
};
/** Size, frame rate and length of a composition nothing is running (a server-parsed or detached
 *  document): no timelines, no adapters, and media without a known source length is pending. */
export declare function readStaticCompositionMeta(doc: Document): {
    width: number | null;
    height: number | null;
    fps: number;
    durationSeconds: number;
} | null;
export declare const STATIC_COMPOSITION = "static-composition";
export type StaticComposition = {
    durationSeconds: number;
    compositionSize: {
        width: number;
        height: number;
    } | null;
};
/** What the document alone says of its composition: the probe reads it, a sealed frame's runtime posts it. */
export declare function readStaticComposition(doc: Document): StaticComposition | null;
/** A posted read with a finite length in (0, a day] and no size or a whole bounded one, else null. */
export declare function parseStaticComposition(data: Record<string, unknown>): StaticComposition | null;
