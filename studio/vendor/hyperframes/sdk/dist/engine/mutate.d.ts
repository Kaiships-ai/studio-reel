/**
 * Op handlers for Phase 3a (non-parser ops).
 *
 * Each handler: mutates the linkedom Document, returns {forward, inverse} RFC 6902 patches.
 * Pure with respect to events — callers emit events from the patches.
 *
 * Phase 3b (parser-backed) will add setClassStyle + 7 GSAP ops as additional handlers.
 */
import type { CanResult, EditOp, JsonPatchOp } from "../types.js";
import type { ParsedDocument } from "./model.js";
import { type HoldsCompositionRootOptions } from "@hyperframes/parsers/sub-composition-validity";
export interface MutationResult {
    forward: JsonPatchOp[];
    inverse: JsonPatchOp[];
    meta?: {
        animationId?: string;
        newId?: string;
    };
}
export declare class UnsupportedOpError extends Error {
    readonly code = "E_UNSUPPORTED_OP";
    constructor(opType: string);
}
export declare function applyOp(parsed: ParsedDocument, op: EditOp, externalRefs?: HoldsCompositionRootOptions): MutationResult;
/** Dry-run validation — returns CanResult for the given op against current document state. */
export declare function validateOp(parsed: ParsedDocument, op: EditOp, externalRefs?: HoldsCompositionRootOptions): CanResult;
