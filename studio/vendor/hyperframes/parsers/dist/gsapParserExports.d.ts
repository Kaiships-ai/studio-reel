import { G as GsapAnimation } from './gsapSerialize-BXsRZWdm.js';
export { A as ArcPathConfig, a as ArcPathSegment, u as GSAP_DEFAULT_DURATION, c as GsapKeyframesData, d as GsapMethod, e as GsapPercentageKeyframe, n as GsapProvenance, o as GsapProvenanceKind, K as KeyframeEditability, f as PROPERTY_GROUPS, P as ParsedGsap, g as PropertyGroupName, S as SUPPORTED_EASES, h as SUPPORTED_PROPS, w as SourcedGsapPercentageKeyframe, r as SplitAnimationsOptions, t as SplitAnimationsResult, i as classifyPropertyGroup, j as classifyTweenPropertyGroup, q as editabilityForProvenance, k as getAnimationsForElementId, l as gsapAnimationsToKeyframes, m as keyframesToGsapAnimations, s as serializeGsapAnimations, v as validateCompositionGsap } from './gsapSerialize-BXsRZWdm.js';
export { isStudioHoldSet } from './gsapParser.js';
export { SPRING_PRESETS, SpringPreset, generateSpringEaseData } from './springEase.js';
export { parseGsapScriptAcorn as parseGsapScript } from './gsapParserAcorn.js';
import './types-C1bWHQbs.js';
import 'acorn';

interface ObjectArrayKeyframeTiming {
    percentages: number[];
    totalDuration: number;
}
/**
 * Resolve GSAP object-array keyframe positions exactly once for parsers and writers.
 * Each step's keyframe sits at its cumulative end; a step without a duration plays
 * GSAP's default. A non-positive or unresolved duration leaves the timing unresolved:
 * callers must preserve the source rather than silently invent different timing.
 */
declare function getObjectArrayKeyframeTiming(durations: ReadonlyArray<unknown>): ObjectArrayKeyframeTiming | null;

/** One `gsap.timeline()` in a script and the tweens authored on it. */
interface GsapTimelineGroup {
    /** How the timeline is written in source: `tl`, or `window.__timelines["intro"]`. */
    name: string;
    /**
     * Seconds this timeline starts at on the timeline it is nested in: 0 for a root, the
     * `.add(child, position)` position for a nested one, null when that position is not a static number.
     */
    offset: number | null;
    /** The timeline this one is `.add()`ed into, when nested. */
    parent?: string;
    /** Its tweens; `resolvedStart` already includes `offset` when it is known. */
    animations: GsapAnimation[];
}
/**
 * Read-only: the tweens of EVERY timeline in a script, not just the first one
 * `parseGsapScriptAcorn` edits. A timeline `.add()`ed into another is shifted to
 * where it plays in its parent. For inspection (keyframes, motion probes); the
 * write path still edits only the primary timeline.
 */
declare function parseGsapTimelinesAcorn(script: string): GsapTimelineGroup[];

export { GsapAnimation, type GsapTimelineGroup, getObjectArrayKeyframeTiming, parseGsapTimelinesAcorn as parseGsapTimelines };
