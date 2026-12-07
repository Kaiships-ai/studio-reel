import type { StageActTarget } from "./stageAct.js";
export declare const MAX_STAGE_GHOST_MARKUP = 65536;
export interface StageActGhost {
    key: string;
    markup: string;
}
/** Each target's subtree as markup, its computed look written on its root; one over the cap is left out. */
export declare function captureStageGhosts(doc: Document, targets: readonly StageActTarget[]): StageActGhost[];
/** Parses relayed markup inert and strips what could run, navigate or load as a document; null unless one element. */
export declare function inertStageGhost(doc: Document, markup: string): HTMLElement | null;
