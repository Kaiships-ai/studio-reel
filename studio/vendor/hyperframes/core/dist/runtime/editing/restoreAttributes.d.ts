import type { SoftReloadRerun } from "./softReload.js";
/** `hf:<data-hf-id>` or `id:<id>`, the key the parent's restore diff uses. */
export type RestoreElementKey = string;
export type RestoreAttribute = [name: string, value: string];
export type RestoreScope = {
    /** null: the active document, which is the whole preview; else a sub-composition file the preview inlines. */
    file: string | null;
    elements: {
        key: RestoreElementKey;
        attributes: RestoreAttribute[];
    }[];
};
/** `scripted`: the files keep an unchanged GSAP script, so an element GSAP has parsed needs a re-run instead. */
export type RestoreAttributesParams = {
    scopes: RestoreScope[];
    scripted: boolean;
    time: number;
    rerun?: SoftReloadRerun;
};
export declare function parseRestoreScopes(scopes: unknown): RestoreScope[] | null;
export declare function parseRestoreAttributes(params: unknown): RestoreAttributesParams | null;
export type RestorePlan = [Element, drop: string[], set: RestoreAttribute[]][];
/** Each live element with the attributes it drops and sets, or null when the restore cannot apply in place. */
export declare function planRestore(scopes: RestoreScope[]): RestorePlan | null;
export declare function applyRestorePlan(plan: RestorePlan): void;
/** Applies the restore in place, or nothing: refused, or an element GSAP has parsed needs a re-run. */
export declare function restoreInPlace({ scopes, scripted, time, }: RestoreAttributesParams): "applied" | "refused" | "gsap-parsed";
