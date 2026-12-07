export { A as AddElementData, a as Asset, B as BooleanVariable, C as CANVAS_DIMENSIONS, b as COMPOSITION_VARIABLE_TYPES, c as CanvasResolution, d as ColorVariable, e as CompositionAPI, f as CompositionAsset, g as CompositionSpec, h as CompositionVariable, i as CompositionVariableBase, j as CompositionVariableType, D as DEFAULT_DURATIONS, E as ElementKeyframes, k as EnumVariable, F as FontValue, l as FontVariable, I as ImageValue, m as ImageVariable, K as Keyframe, n as KeyframeProperties, M as MediaElementType, o as MediaFile, N as NumberVariable, P as PlayerAPI, R as ResolvedResolutionFlag, S as StageZoom, p as StageZoomKeyframe, q as StringVariable, T as TIMELINE_COLORS, r as TimelineCompositionElement, s as TimelineElement, t as TimelineElementBase, u as TimelineElementType, v as TimelineMediaElement, w as TimelineTextElement, V as VALID_CANVAS_RESOLUTIONS, x as ValidationResult, W as WaveformData, y as getDefaultStageZoom, z as isAspectAgnosticResolutionAlias, G as isCompositionElement, H as isMediaElement, J as isTextElement, L as normalizeResolutionFlag, O as resolveResolutionFlagPair } from './types-C1bWHQbs.js';
export { C as CANONICAL_FONT_DISPLAY_NAMES, a as CanvasScaffoldMatch, F as FONT_ALIAS_KEYS, b as FONT_ALIAS_MAP, M as MediaSrcMutation, R as ReadCompositionVariables, V as VariableUsageScan, e as extractMediaSrcMutations, h as hasUntracedSrcWrite, i as isCompositionVariable, c as isFontValue, d as isImageValue, f as isSafeMediaUrl, g as isScalarVariableValue, m as matchHtmlBodyCssHeightFirst, j as matchHtmlBodyCssWidthFirst, k as matchViewportMetaSize, p as parseCompositionVariables, r as readCompositionVariables, l as replaceCanvasScaffoldSize, n as resolveAliasDisplayName, s as scanVariableUsage } from './fontAliases-D3yOWwHr.js';
export { d as decodeUrlPathVariants } from './urlPath-CYK47t9W.js';
export { CANONICAL_AUTHORED_TIMING_ATTRIBUTES, COMPOSITION_ATTRIBUTES, COMPOSITION_CONTRACT_VERSION, ClipAttributeReader, ClipAttributeWriter, ClipTiming, ClipTimingDiagnostic, ClipTimingDiagnosticCode, ClipTimingUpdate, ClipTimingWriteError, DERIVED_TIMING_ATTRIBUTES, LEGACY_TIMING_ATTRIBUTES, ReadClipTimingOptions, ReferenceExpression, SPLIT_BOUNDARY_EPSILON_S, parseNumeric, parseStartExpression, readClipTiming, writeClipTiming } from './compositionContract.js';

interface FontShorthandFamilies {
    families: string;
    /** False when the shorthand's size cannot be told from its family: `families` is a best guess. */
    certain: boolean;
}
/** The family list of a `font` shorthand, after its optional style/weight/width, size and line height. */
declare function parseFontShorthand(value: string): FontShorthandFamilies;
declare function fontShorthandFamilies(value: string): string;

export { fontShorthandFamilies, parseFontShorthand };
