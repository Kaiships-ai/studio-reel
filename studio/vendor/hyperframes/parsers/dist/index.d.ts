import { h as CompositionVariable, s as TimelineElement, c as CanvasResolution, K as Keyframe, p as StageZoomKeyframe, x as ValidationResult } from './types-C1bWHQbs.js';
export { A as AddElementData, a as Asset, B as BooleanVariable, C as CANVAS_DIMENSIONS, b as COMPOSITION_VARIABLE_TYPES, d as ColorVariable, e as CompositionAPI, f as CompositionAsset, g as CompositionSpec, i as CompositionVariableBase, j as CompositionVariableType, D as DEFAULT_DURATIONS, E as ElementKeyframes, k as EnumVariable, F as FontValue, l as FontVariable, I as ImageValue, m as ImageVariable, n as KeyframeProperties, M as MediaElementType, o as MediaFile, N as NumberVariable, P as PlayerAPI, R as ResolvedResolutionFlag, S as StageZoom, q as StringVariable, T as TIMELINE_COLORS, r as TimelineCompositionElement, t as TimelineElementBase, u as TimelineElementType, v as TimelineMediaElement, w as TimelineTextElement, V as VALID_CANVAS_RESOLUTIONS, W as WaveformData, y as getDefaultStageZoom, z as isAspectAgnosticResolutionAlias, G as isCompositionElement, H as isMediaElement, J as isTextElement, L as normalizeResolutionFlag, O as resolveResolutionFlagPair } from './types-C1bWHQbs.js';
export { A as ArcPathConfig, a as ArcPathSegment, u as GSAP_DEFAULT_DURATION, G as GsapAnimation, c as GsapKeyframesData, d as GsapMethod, e as GsapPercentageKeyframe, n as GsapProvenance, o as GsapProvenanceKind, K as KeyframeEditability, f as PROPERTY_GROUPS, P as ParsedGsap, g as PropertyGroupName, S as SUPPORTED_EASES, h as SUPPORTED_PROPS, w as SourcedGsapPercentageKeyframe, r as SplitAnimationsOptions, t as SplitAnimationsResult, i as classifyPropertyGroup, j as classifyTweenPropertyGroup, q as editabilityForProvenance, k as getAnimationsForElementId, l as gsapAnimationsToKeyframes, m as keyframesToGsapAnimations, s as serializeGsapAnimations, v as validateCompositionGsap } from './gsapSerialize-BXsRZWdm.js';
export { isStudioHoldSet } from './gsapParser.js';
export { GsapTimelineGroup, getObjectArrayKeyframeTiming, parseGsapTimelines } from './gsapParserExports.js';
export { SPRING_PRESETS, SpringPreset, generateSpringEaseData } from './springEase.js';
export { parseGsapScriptAcorn as parseGsapScript } from './gsapParserAcorn.js';
import { HoldsCompositionRootOptions } from './subCompositionValidity.js';
export { ParsableDocumentLike, SceneTemplateLike, SubCompositionValidity, SubCompositionValidityReason, checkSubCompositionUsability, collectExternalCompositionReferences, findPageCompositionRoot, findSceneTemplate, firstHtmlTemplate, firstTemplateContent, holdsCompositionRoot, isHtmlTemplate, mountsComposition, resolveBundleSourceDir, resolveBundleSubCompositionPath, resolveSubCompositionContent, templateContent } from './subCompositionValidity.js';
export { EXCLUDED_TAGS, assignHfIds, ensureHfIds, isCompositionTemplate, isNonContentElement, mintHfId, stampHfIdsInPlace, walkCompositionDescendants } from './hfIds.js';
export { CANONICAL_AUTHORED_TIMING_ATTRIBUTES, COMPOSITION_ATTRIBUTES, COMPOSITION_CONTRACT_VERSION, ClipAttributeReader, ClipAttributeWriter, ClipTiming, ClipTimingDiagnostic, ClipTimingDiagnosticCode, ClipTimingUpdate, ClipTimingWriteError, DERIVED_TIMING_ATTRIBUTES, LEGACY_TIMING_ATTRIBUTES, ReadClipTimingOptions, ReferenceExpression, SPLIT_BOUNDARY_EPSILON_S, parseNumeric, parseStartExpression, readClipTiming, writeClipTiming } from './compositionContract.js';
export { C as CANONICAL_FONT_DISPLAY_NAMES, a as CanvasScaffoldMatch, F as FONT_ALIAS_KEYS, b as FONT_ALIAS_MAP, M as MediaSrcMutation, V as VariableUsageScan, e as extractMediaSrcMutations, h as hasUntracedSrcWrite, m as matchHtmlBodyCssHeightFirst, j as matchHtmlBodyCssWidthFirst, k as matchViewportMetaSize, p as parseCompositionVariables, l as replaceCanvasScaffoldSize, n as resolveAliasDisplayName, s as scanVariableUsage } from './fontAliases-D3yOWwHr.js';
export { StructureNode, TrackKind, TrackKindSource, isSubCompositionHost, isTimedElement, topLevelElements, trackKindOf } from './topLevelElements.js';
export { AttrReader, DEFAULT_IMAGE_TIMELINE_DURATION_SECONDS, MAX_PLAYBACK_RATE, MIN_PLAYBACK_RATE, MediaDurationResult, MediaDurationSource, MediaTag, PENDING_MEDIA_DURATION_READERS, ResolveMediaDurationInput, clampPlaybackRate, readAuthoredDurationSeconds, readDataDurationSeconds, readMediaOffsetSeconds, readPlaybackRate, resolveMediaDuration, resolveNaturalDurationSeconds } from './mediaDuration.js';
export { CompositionDurationResult, CompositionDurationSource, ResolveCompositionDurationInput, TIMING_TOLERANCE_SECONDS, resolveCompositionDuration } from './compositionDuration.js';
export { d as decodeUrlPathVariants, c as decodedUrlPath, e as encodeUrlPath } from './urlPath-CYK47t9W.js';
export { HTML_ATTRIBUTE_ENTITIES, HtmlAttributeSpan, HtmlOpeningTagSpan, decodeAuthoredAttribute, scanHtmlOpeningTags } from './htmlAttributeSpans.js';
import 'acorn';

/**
 * Thrown by htmlParser functions when the input HTML is empty or does not
 * parse to a document with a `documentElement` — the condition that,
 * unguarded, previously surfaced as a raw
 * `Cannot read properties of null (reading '...')` /
 * `Cannot destructure property 'firstElementChild' of 'documentElement' as
 * it is null` crash deep inside the DOM implementation instead of a clear,
 * catchable error naming which function received bad input.
 */
declare class CompositionHtmlParseError extends Error {
    constructor(message: string);
}
interface ParsedHtml {
    elements: TimelineElement[];
    gsapScript: string | null;
    styles: string | null;
    resolution: CanvasResolution;
    keyframes: Record<string, Keyframe[]>;
    stageZoomKeyframes: StageZoomKeyframe[];
}
declare function parseHtml(html: string): ParsedHtml;
declare function updateElementInHtml(html: string, elementId: string, updates: Partial<TimelineElement>): string;
declare function addElementToHtml(html: string, element: Omit<TimelineElement, "id"> & {
    id?: string;
}): {
    html: string;
    id: string;
};
/** Remove a source subtree and its unambiguous, directly targeted GSAP tweens. */
declare function removeElementWithGsapCascade(doc: Document, element: Element): void;
declare function removeElementFromHtml(html: string, elementId: string, options?: HoldsCompositionRootOptions): string;
interface CompositionMetadata {
    compositionId: string | null;
    compositionDuration: number | null;
    variables: CompositionVariable[];
}
declare function extractCompositionMetadata(html: string): CompositionMetadata;

declare function validateCompositionHtml(html: string): ValidationResult;

/**
 * Shared "is this `outputResolution` preset compatible with the composition?"
 * check.
 *
 * The `--resolution` render flag (a `CanvasResolution` preset) is chosen
 * independently of the composition it renders, so a portrait composition
 * (1080×1920) rendered with `--resolution landscape` (1920×1080) is a common
 * mistake — especially from AI agents that pick a preset by habit rather than
 * by inspecting the composition. Historically this surfaced as a cryptic
 * `Error` thrown deep inside the render compiler (`resolveDeviceScaleFactor`
 * in `@hyperframes/producer`), after the browser and ffmpeg had already spun
 * up, with a message that named the mismatch but not the fix.
 *
 * This module gives every consumer (the render pre-flight in the CLI, the
 * producer's `resolveDeviceScaleFactor`, and any future lint rule) a single,
 * dependency-free definition of "is this preset usable for this composition"
 * — including a suggested preset when there's an unambiguously-correct swap —
 * so the same check can run *before* a render is attempted (loud, actionable,
 * cheap) and again as defense-in-depth inside the pipeline.
 *
 * It lives in `@hyperframes/parsers` (rather than `@hyperframes/core`) because
 * both `core`/`producer` and `lint` may need it, and `lint` cannot depend on
 * `core`. The geometry it needs (`CANVAS_DIMENSIONS`) already lives here.
 */

type OutputResolutionIssueKind = "hdr-incompatible" | "aspect-mismatch";
interface OutputResolutionCompatibility {
    ok: boolean;
    /** Present when `ok` is false. */
    kind?: OutputResolutionIssueKind;
    /** Human-readable, actionable message suitable for direct display. */
    message?: string;
    /**
     * A preset whose orientation/aspect ratio matches the composition, when one
     * exists and is an unambiguous swap for the user's intent. Present only for
     * `aspect-mismatch`. Consumers may surface this as a suggestion ("did you
     * mean `--resolution portrait`?"); it is intentionally *not* auto-applied —
     * silently swapping a user-supplied flag changes their stated intent.
     */
    suggestedResolution?: CanvasResolution;
}
/**
 * Find the preset that shares the composition's aspect ratio and resolution
 * tier (HD vs 4K) as the user's chosen preset. E.g. a portrait composition
 * with `--resolution landscape-4k` suggests `portrait-4k`, not `portrait`,
 * preserving the user's intent to render at 4K while fixing the orientation.
 *
 * Returns `undefined` when no preset matches the composition's aspect ratio
 * (e.g. a custom, non-preset composition aspect ratio) — in that case there
 * is no unambiguous swap to suggest.
 *
 * Exported so that consumers with permission to auto-apply the swap (see the
 * `--resolution 1080p` aspect-agnostic path in the CLI/producer) can share the
 * same sibling-lookup logic as this module's user-facing "did you mean?" hint,
 * without duplicating the tier-preserving fallback rules.
 */
declare function suggestMatchingPreset(compositionWidth: number, compositionHeight: number, chosen: CanvasResolution): CanvasResolution | undefined;
/**
 * Check whether rendering a composition of the given dimensions with the given
 * `outputResolution` preset (and HDR mode) is supported.
 *
 * Pure and dependency-free — the single source of truth for the constraints
 * `resolveDeviceScaleFactor` enforces, so the CLI can run the exact same check
 * as a pre-flight before any browser/ffmpeg work.
 *
 * @param outputResolution The chosen preset, or `undefined` when the render
 *   uses the composition's native dimensions (always compatible).
 */
declare function checkOutputResolutionCompatibility(input: {
    compositionWidth: number;
    compositionHeight: number;
    outputResolution: CanvasResolution | undefined;
    alphaRequested?: boolean;
    hdrRequested?: boolean;
}): OutputResolutionCompatibility;
type OutputSizeResolution = {
    ok: true;
    outputResolution: CanvasResolution | undefined;
} | {
    ok: false;
    message: string;
};
/**
 * The preset a requested pixel size stands for on a composition: none when it is the composition's own size,
 * else the preset of exactly that size when it has the composition's aspect (2560×1440 on 1920×1080).
 */
declare function outputResolutionForSize(input: {
    compositionWidth: number;
    compositionHeight: number;
    width: number;
    height: number;
}): OutputSizeResolution;

/** Rewrite top-level helper calls and loops into literal tweens; unchanged when nothing can be unrolled. */
declare function unrollComputedTimeline(script: string): string;

declare function queryByAttr(root: ParentNode, attr: string, value: string, tag?: string): Element | null;

type TimingFinding = {
    kind: "tween-outside-window";
    selector: string;
    elementId: string | null;
    dataStart: number;
    dataEnd: number | null;
    tweenStart: number;
    tweenEnd: number;
} | {
    kind: "animated-without-timing";
    selector: string;
    elementId: string | null;
} | {
    kind: "timeline-exceeds-root-duration";
    rootDuration: number;
    timelineEnd: number;
};
/** Timing that could not be read statically. Reported, never flagged. */
interface UnresolvedTiming {
    selector: string;
    reason: "duration" | "position" | "stagger" | "start-attribute";
}
interface TimingMismatchReport {
    findings: TimingFinding[];
    unresolved: UnresolvedTiming[];
}
/**
 * Compares the GSAP timeline in a composition file with the timing attributes of its elements.
 * Attributes are authoritative: a tween that places an element outside its window is a finding.
 */
declare function timingMismatches(html: string): TimingMismatchReport;

/** The size the renderer compiles a composition at: each side 1080×1920 when its root leaves it unset. */
declare function compositionRootSize(root: Element | null): {
    width: number;
    height: number;
};
declare const renderedCompositionSize: (html: string) => {
    width: number;
    height: number;
};

export { CanvasResolution, CompositionHtmlParseError, type CompositionMetadata, CompositionVariable, HoldsCompositionRootOptions, Keyframe, type OutputResolutionCompatibility, type OutputResolutionIssueKind, type OutputSizeResolution, type ParsedHtml, StageZoomKeyframe, TimelineElement, type TimingFinding, type TimingMismatchReport, type UnresolvedTiming, ValidationResult, addElementToHtml, checkOutputResolutionCompatibility, compositionRootSize, extractCompositionMetadata, outputResolutionForSize, parseHtml, queryByAttr, removeElementFromHtml, removeElementWithGsapCascade, renderedCompositionSize, suggestMatchingPreset, timingMismatches, unrollComputedTimeline, updateElementInHtml, validateCompositionHtml };
