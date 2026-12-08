/**
 * Optional history module (F5 layering).
 *
 * Wires onto a Composition session via on('patch') and implements undo/redo.
 * Coalesces same-op+same-targets bursts within coalesceMs into one undo entry.
 *
 * Usage (standalone / T1):
 *   const comp = await openComposition(html, { persist });
 *   // openComposition attaches this automatically in non-embedded mode.
 *
 * Usage (manual / custom undo timeline):
 *   const history = createHistory(comp, { coalesceMs: 500, trackedOrigins: ['local'] });
 *   // host calls history.undo() / history.redo() instead of comp.undo() / comp.redo()
 */
import type { Composition, JsonPatchOp } from "./types.js";
export interface HistoryEntry {
    readonly patches: readonly JsonPatchOp[];
    readonly inversePatches: readonly JsonPatchOp[];
    readonly opTypes: readonly string[];
    readonly origin: unknown;
    readonly timestamp: number;
}
export interface HistoryModule {
    undo(): boolean;
    redo(): boolean;
    canUndo(): boolean;
    canRedo(): boolean;
    dispose(): void;
}
export interface HistoryOptions {
    /** Only ops with these origins enter the undo stack. Default: all non-ORIGIN_APPLY_PATCHES. */
    trackedOrigins?: unknown[];
    /** Coalesce window in ms. Same opTypes + same origin within window → one entry. Default: 300. */
    coalesceMs?: number;
    /** Max undo stack depth. Default: 100. */
    maxEntries?: number;
}
export declare function createHistory(session: Composition, opts?: HistoryOptions): HistoryModule;
