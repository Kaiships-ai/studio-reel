/**
 * RFC 6902 patch path grammar (F2) and override-set key mapping (F2 item 7).
 *
 * Path grammar:
 *   /elements/{hfId}/inlineStyles/{camelCaseProp}
 *   /elements/{hfId}/text
 *   /elements/{hfId}/attributes/{name}
 *   /elements/{hfId}/timing/{start|end|duration|trackIndex}   ← end = computed absolute data-end
 *   /elements/{hfId}/hold/{start|end|fill}
 *   /elements/{hfId}                        ← whole subtree (removeElement)
 *   /variables/{variableId}                 ← declaration's default value
 *   /variableDeclarations/{variableId}      ← whole declaration object
 *   /metadata/{width|height|duration}
 *   /script/gsap                            ← GSAP inline script textContent
 *   /style/css                              ← <style> element textContent
 *
 * Override-set key mapping:
 *   /elements/hf-x/inlineStyles/fontSize    → "hf-x.style.fontSize"
 *   /elements/hf-x/text                     → "hf-x.text"
 *   /elements/hf-x/attributes/src           → "hf-x.attr.src"
 *   /elements/hf-x/timing/start             → "hf-x.timing.start"
 *   /elements/hf-x/hold/start               → "hf-x.hold.start"
 *   /elements/hf-x                          → "hf-x"  (null = removal marker)
 *   /variables/brand-color-primary          → "var.brand-color-primary"
 *   /variableDeclarations/brand-color-primary → "varDecl.brand-color-primary"
 *   /metadata/width                         → "meta.width"
 *   /script/gsap                            → "script.gsap"
 *   /style/css                              → "style.css"
 */
import type { JsonPatchOp, PatchEvent } from "../types.js";
export declare function stylePath(id: string, prop: string): string;
export declare function textPath(id: string): string;
export declare function attrPath(id: string, name: string): string;
export declare function timingPath(id: string, field: "start" | "end" | "duration" | "trackIndex"): string;
export declare function holdPath(id: string, field: "start" | "end" | "fill"): string;
export declare function elementPath(id: string): string;
export declare function variablePath(id: string): string;
/** Whole-declaration path — distinct from /variables/{id}, which is the default *value*. */
export declare function variableDeclPath(id: string): string;
export declare function metaPath(field: "width" | "height" | "duration"): string;
export declare function gsapScriptPath(): string;
export declare function styleSheetPath(): string;
/**
 * Maps an RFC 6902 patch path to its override-set key.
 * Returns null for paths that don't correspond to override-set entries.
 */
export declare function pathToKey(path: string): string | null;
/** Map a stored override key to its RFC 6902 path when reopening a base document. */
export declare function keyToPath(key: string): string | null;
export declare function buildPatchEvent(forward: readonly JsonPatchOp[], inverse: readonly JsonPatchOp[], origin: unknown, opTypes: readonly string[]): PatchEvent;
export declare function patchAdd(path: string, value: unknown): JsonPatchOp;
export declare function patchRemove(path: string): JsonPatchOp;
/** Emit forward (replace or add) + inverse (replace or remove) for a scalar change. */
export declare function scalarChange(path: string, oldValue: string | number | boolean | null | undefined, newValue: string | number | boolean): {
    forward: JsonPatchOp;
    inverse: JsonPatchOp;
};
/**
 * Emit forward (replace or add) + inverse (replace or remove) for any JSON-serializable value.
 * Use instead of scalarChange when the value may be an object (e.g. font/image variable).
 * The old value is captured whole — no sub-key diffing.
 */
export declare function valueChange(path: string, oldValue: unknown, newValue: unknown): {
    forward: JsonPatchOp;
    inverse: JsonPatchOp;
};
/** Emit forward remove + inverse add for a deletion. */
export declare function scalarDelete(path: string, oldValue: string | number | boolean): {
    forward: JsonPatchOp;
    inverse: JsonPatchOp;
};
