/**
 * Shared helpers for the composition variable JSON model
 * (`data-composition-variables`). The declaration-carrying element is resolved
 * by the caller (`declarationElement` in model.ts): the composition root when it
 * declares or the comp is a wrapped template/fragment, else `<html>`.
 *
 * Single source for the parse → find-by-id → read/write/clear logic so the
 * forward-mutation path (engine/mutate.ts) and the patch-replay path
 * (engine/apply-patches.ts) can never disagree on the model's shape.
 */
import type { CompositionVariable } from "@hyperframes/core/variables";
export type VariableDecl = {
    id: string;
    default?: unknown;
    [key: string]: unknown;
};
/**
 * Read the typed variable declarations from `data-composition-variables`.
 * Delegates to the canonical parser (same filter the render pipeline uses),
 * so malformed entries are dropped rather than surfaced. Returns `[]` when
 * the declaration element is absent or has no declarations.
 */
export declare function readVariableDeclarations(declEl: Element | null): CompositionVariable[];
/**
 * Find the raw declaration entry for a variable id, verbatim (unvalidated).
 * Returns undefined when the attribute is absent, the JSON is invalid, or no
 * entry matches the id.
 */
export declare function findVariableDeclaration(declEl: Element | null, id: string): VariableDecl | undefined;
/**
 * Upsert a whole variable declaration by its id. Creates the
 * `data-composition-variables` attribute when absent; replaces an unparseable
 * attribute with a fresh single-entry array (the prior content was invisible
 * to every reader anyway). Returns false only when there is no declaration
 * element to carry the attribute.
 *
 * Accepts raw (unvalidated) entries as well as typed declarations: the patch
 * REPLAY path must faithfully restore whatever entry the inverse patch
 * captured — including loose hand-authored declarations the strict parser
 * would drop — or undo silently diverges from history.
 */
export declare function writeVariableDeclaration(declEl: Element | null, declaration: CompositionVariable | ({
    id: string;
} & Record<string, unknown>)): boolean;
/**
 * Remove a variable declaration by id. Drops the attribute from `<html>` with the
 * last declaration; any other element keeps `[]` so it still owns the declarations
 * (undo and later declares land back on it). No-ops when the attribute or entry is absent.
 */
export declare function removeVariableDeclarationEntry(declEl: Element | null, id: string): boolean;
/**
 * Read the current `default` value for a variable id. Returns undefined when
 * the attribute is absent, the JSON is invalid, or no entry matches the id.
 */
export declare function readVariableDefault(declEl: Element | null, id: string): unknown;
/**
 * Upsert a variable's `default`. No-ops (returns false) when the attribute is
 * absent or contains no declaration for the id — we never auto-add declarations
 * for undeclared variables, keeping the schema authoritative. Returns true when
 * the attribute was updated.
 */
export declare function writeVariableDefault(declEl: Element | null, id: string, newDefault: unknown): boolean;
/**
 * Remove the `default` key from a variable declaration, restoring its
 * "no authored default" state. This is the exact inverse of writeVariableDefault
 * adding a default to a decl that had none, so undo of a first-set on a
 * default-less variable round-trips. No-ops when the decl or key is absent.
 * Returns true when the attribute was updated.
 */
export declare function clearVariableDefault(declEl: Element | null, id: string): boolean;
