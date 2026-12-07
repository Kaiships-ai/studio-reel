/**
 * Bounded RFC 6902 patch applier — handles only the path patterns emitted by mutate.ts.
 *
 * Not a general-purpose JSON Patch implementation. Translates the well-defined path
 * grammar back into DOM mutations. Used by applyPatches() for host undo (T3 mode).
 *
 * Supports only the emit subset (add/remove/replace) — move/copy/test ops and
 * unknown paths are silently ignored, matching the JsonPatchOp contract.
 */
import type { JsonPatchOp, OverrideSet } from "../types.js";
import type { ParsedDocument } from "./model.js";
/**
 * Replay a stored override-set onto a freshly-parsed base document (T3 init).
 * A null value means the property was explicitly deleted — emit a remove patch
 * so the base document matches the session state. (Removing a non-existent
 * property is a no-op in applyOne, so this is safe against fresh-base misses.)
 */
export declare function applyOverrideSet(parsed: ParsedDocument, overrides: OverrideSet): void;
export declare function isElementSnapshotOverride(key: string, value: OverrideSet[string]): value is Record<string, unknown> & {
    html: string;
    siblingIndex: number;
};
interface ApplyOptions {
    /** Keep a copy of each removed element an inline script looks up (stored deletes replayed onto a base). */
    keepScriptTargets?: boolean;
}
export declare function applyPatchesToDocument(parsed: ParsedDocument, patches: readonly JsonPatchOp[], options?: ApplyOptions): void;
export {};
