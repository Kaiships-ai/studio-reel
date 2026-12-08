/**
 * Phase 3a — real editing session.
 *
 * CompositionImpl: live linkedom document, real dispatch, RFC 6902 patch emission,
 * override-set accumulation, batch, can(), serialize(), applyPatches().
 *
 * openComposition() wires history + persist queue for standalone (T1/T2) mode.
 * T3 (embedded) callers supply overrides; SDK emits patches only — host owns state.
 */
import type { Composition, OverrideSet } from "./types.js";
import type { PersistAdapter, PreviewAdapter } from "./adapters/types.js";
import { type HoldsCompositionRootOptions } from "@hyperframes/parsers/sub-composition-validity";
export interface OpenCompositionOptions {
    persist?: PersistAdapter;
    /** Adapter path the persist queue writes to. Default: "composition.html". Immutable for the session lifetime. */
    persistPath?: string;
    preview?: PreviewAdapter;
    /** T3 embedded mode: override-set applied on top of the base template. */
    overrides?: OverrideSet;
    /** Origins whose mutations enter the undo stack. Default: all non-applyPatches. */
    trackedOrigins?: unknown[];
    /** Auto-coalesce window for history entries (ms). Default: 300. */
    coalesceMs?: number;
    /**
     * Pass `false` to skip attaching the history module (undo/redo).
     * Default: history is attached in standalone (non-embedded) mode.
     * Use when the host owns the undo stack and SDK undo is dead weight.
     */
    history?: false;
    /** Optional sibling HTML files keyed by project-relative path for cross-file root checks. */
    projectFiles?: ReadonlyMap<string, string>;
    /** Pre-computed cross-file reference context (inherited by candidate clones). */
    externalRefs?: HoldsCompositionRootOptions;
}
/** Returns the cross-file reference context bound to an opened Composition, if any. */
export declare function externalRefsOf(comp: Composition): HoldsCompositionRootOptions | undefined;
/** Re-reads sibling project files from the session's adapter when available, falling back to cached refs. */
export declare function resolveLiveExternalRefs(comp: Composition, targetPath?: string, targetContent?: string): Promise<HoldsCompositionRootOptions | undefined>;
/**
 * Open a composition for editing.
 *
 * Standalone (T1/T2): supply persist adapter — SDK owns history + auto-save.
 * Embedded (T3): supply overrides — SDK emits patches; host owns history + persistence.
 * Headless (agents): omit both — SDK is a stateless transform + serializer.
 */
export declare function openComposition(html: string, opts?: OpenCompositionOptions): Promise<Composition>;
