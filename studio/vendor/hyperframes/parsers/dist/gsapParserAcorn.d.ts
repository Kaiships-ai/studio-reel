import * as acorn from 'acorn';
import { P as ParsedGsap, d as GsapMethod, G as GsapAnimation } from './gsapSerialize-BXsRZWdm.js';
export { A as ArcPathConfig, a as ArcPathSegment, n as GsapProvenance, o as GsapProvenanceKind, K as KeyframeEditability, M as MotionPathShape, p as buildArcPath, q as editabilityForProvenance } from './gsapSerialize-BXsRZWdm.js';
import './types-C1bWHQbs.js';

/**
 * A script's syntax tree as one string, or null when it does not parse. Comments, layout, quote
 * style, parentheses and semicolons drop out; `maskNumbers` also hides every number literal.
 */
declare function scriptShape(code: string, maskNumbers?: boolean): string | null;

/**
 * Browser-safe GSAP read path — acorn + acorn-walk.
 *
 * T6b oracle: produces identical ParsedGsap output to gsapParser.ts (recast).
 * Replaces recast as the shared implementation once T6d passes.
 *
 * Write path (T6c) will add magic-string splice once read parity is confirmed.
 * No Node globals, no fs, no require — safe to bundle for browser use.
 */

declare function parseProgram(script: string): any;
type ScopeBindings = ReadonlyMap<string, number | string | boolean>;
/** Per-scope element bindings: scopeNode → (variable name → selector). */
type TargetBindings = {
    byScope: Map<unknown, Map<string, string>>;
    identifiers: IdentifierBindingIndex;
};
type IdentifierDeclaration = {
    node: any;
    scopeNode: any;
    expandedScopeNode?: any;
    name: string;
    kind: "const" | "let" | "var" | "param";
};
type IdentifierBindingIndex = {
    declarationsByName: Map<string, IdentifierDeclaration[]>;
    reassignedDeclarations: Set<any>;
};
declare function resolveNode(node: any, scope: ReadonlyMap<string, number | string | boolean>): number | string | boolean | undefined;
declare function collectIdentifierBindingIndex(ast: any): IdentifierBindingIndex;
declare function collectScopeBindings(ast: any): ScopeBindings;
/**
 * Build a lexically-scoped index of element variables → selector.
 * Pass 1: direct DOM-lookup assignments.
 * Pass 2: forEach/map callback params whose collection's selector is known.
 */
declare function collectTargetBindings(ast: any, scope: ScopeBindings, identifierBindings: IdentifierBindingIndex): TargetBindings;
declare function isGsapTimelineCall(node: any): boolean;
interface TimelineDefaults {
    ease?: string;
    duration?: number;
    durationUnresolved?: boolean;
}
type TimelineRef = {
    kind: "identifier";
    name: string;
} | {
    kind: "member";
    node: any;
};
interface TimelineDetection {
    /** Identifier name for the canonical form, else null for member/none. */
    timelineVar: string | null;
    /** Structural reference: identifier or member expression. Null when none found. */
    ref: TimelineRef | null;
    timelineCount: number;
    defaults?: TimelineDefaults;
    declaration?: Pick<acorn.Node, "start" | "end">;
}
/** True when a member expression refers to a statically-resolvable timeline slot. */
declare function isStaticMemberRef(node: any): boolean;
/** Structural equality of two member-access nodes (object chain + static key), quote-insensitive. */
declare function sameMemberAccess(a: any, b: any): boolean;
/** The source string a tween call is rooted at: identifier name, or the member source as written. */
declare function timelineRootSource(ref: TimelineRef, script: string): string;
declare function extractTimelineDefaults(callNode: any, scope: ScopeBindings): TimelineDefaults | undefined;
interface TweenCallInfo {
    node: any;
    /** acorn-walk ancestor array at the call site (root→call, call is last). */
    ancestors: any[];
    method: GsapMethod;
    selector: string;
    selectorPartial?: boolean;
    varsArg: any;
    fromArg?: any;
    positionArg?: any;
    /** True for a base `gsap.set(...)` (off-timeline) rather than `tl.set(...)`. */
    global?: boolean;
}
/** True when the callee chain is rooted at the timeline reference (identifier or member). */
declare function isTimelineRootedCall(callNode: any, ref: TimelineRef): boolean;
declare function assignStableIds(anims: Omit<GsapAnimation, "id">[]): GsapAnimation[];
interface ParsedGsapAcornForWrite {
    ast: any;
    timelineVar: string;
    hasTimeline: boolean;
    timelineDeclaration?: TimelineDetection["declaration"];
    located: Array<{
        id: string;
        call: TweenCallInfo;
        animation: GsapAnimation;
    }>;
}
/**
 * Parse a GSAP script and return internal AST + call nodes for the write path.
 * Consumed by gsapWriterAcorn.ts (magic-string offset-splice).
 */
declare function parseGsapScriptAcornForWrite(script: string): ParsedGsapAcornForWrite | null;
/**
 * Browser-safe equivalent of `parseGsapScript` (gsapParser.ts).
 * Uses acorn + acorn-walk instead of recast + @babel/parser.
 */
/** The script that holds a file's timeline: the first to declare one, else the first with tween calls. */
declare function findTimelineScript<T extends {
    textContent: string | null;
}>(scripts: readonly T[]): T | null;
declare function parseGsapScriptAcorn(script: string): ParsedGsap;
interface ReadContext {
    ast: acorn.Program;
    script: string;
    scope: ScopeBindings;
    identifierBindings: IdentifierBindingIndex;
    targetBindings: TargetBindings;
}
/** The read-path tweens of one timeline, positioned on that timeline; base `gsap.set` holds only when asked. */
declare function readTimelineAnimations(context: ReadContext, ref: TimelineRef, defaults: TimelineDefaults | undefined, withGlobalSets: boolean): Omit<GsapAnimation, "id">[];
/** Source offset of the first timeline or standalone GSAP MotionPathPlugin tween. */
declare function gsapScriptMotionPathFirstUseIndex(script: string): number | null;
/** True when a timeline or standalone GSAP tween authors a MotionPathPlugin property. */
declare function gsapScriptUsesMotionPath(script: string): boolean;
interface GsapLabelEntry {
    name: string;
    position: number;
}
/**
 * Extract all `tl.addLabel("name", position)` calls from a GSAP script.
 *
 * Returns labels in source order. Position must be a numeric literal; labels
 * with non-numeric positions (e.g. label-relative offsets) are skipped.
 *
 * Pure — no side effects, no DOM, no Date.now.
 */
declare function extractGsapLabels(script: string): GsapLabelEntry[];
/** @internal For gsapTimelinesAcorn.ts, kept in its own module so the edit path's bundles skip it. */
declare const timelineReadInternals: {
    parseProgram: typeof parseProgram;
    collectScopeBindings: typeof collectScopeBindings;
    collectIdentifierBindingIndex: typeof collectIdentifierBindingIndex;
    collectTargetBindings: typeof collectTargetBindings;
    assignStableIds: typeof assignStableIds;
    timelineRootSource: typeof timelineRootSource;
    extractTimelineDefaults: typeof extractTimelineDefaults;
    isGsapTimelineCall: typeof isGsapTimelineCall;
    isStaticMemberRef: typeof isStaticMemberRef;
    sameMemberAccess: typeof sameMemberAccess;
    isTimelineRootedCall: typeof isTimelineRootedCall;
    resolveNode: typeof resolveNode;
};

export { type GsapLabelEntry, type ParsedGsapAcornForWrite, type ReadContext, type ScopeBindings, type TimelineDefaults, type TimelineRef, type TweenCallInfo, extractGsapLabels, findTimelineScript, gsapScriptMotionPathFirstUseIndex, gsapScriptUsesMotionPath, parseGsapScriptAcorn, parseGsapScriptAcornForWrite, readTimelineAnimations, scriptShape, timelineReadInternals };
