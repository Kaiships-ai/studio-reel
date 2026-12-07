/**
 * Browser-only editing-affordance resolver. Reads live layout (getComputedStyle)
 * from a rendered element and combines it with the SDK model element to call the
 * pure core resolver. MUST NOT be imported on the static/Node SDK path — it
 * touches getComputedStyle and only resolves meaningfully against a laid-out DOM.
 */
import { type EditingAffordances } from "@hyperframes/core/editing";
import type { HyperFramesElement } from "../types.js";
export interface AffordanceContext {
    /** Studio-app concepts; default false for a generic consumer with no such notion. */
    isCompositionHost?: boolean;
    isCompositionRoot?: boolean;
    isInsideLockedComposition?: boolean;
    isMasterView?: boolean;
}
type ModelFacts = Pick<HyperFramesElement, "text" | "animationIds" | "start">;
export declare function resolveElementAffordances(liveEl: HTMLElement, modelEl: ModelFacts | null, ctx?: AffordanceContext): EditingAffordances;
export {};
