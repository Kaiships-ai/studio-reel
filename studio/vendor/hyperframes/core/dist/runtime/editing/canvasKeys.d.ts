import { type EditingElementHandle } from "../editingElement.js";
export declare const MAX_CANVAS_KEY_COMBOS = 96;
export interface CanvasKeyNudgeCombo {
    combo: string;
    dx: number;
    dy: number;
}
export interface ArmCanvasKeysParams {
    revision: number;
    focus?: boolean;
    deleteHandles: EditingElementHandle[];
    deleteCombos: string[];
    nudge: {
        handles: EditingElementHandle[];
        combos: CanvasKeyNudgeCombo[];
    } | null;
    forwardCombos: string[];
}
export interface ArmCanvasKeysResult {
    armed: boolean;
    revision: number;
}
export interface ResolveCanvasKeyActionParams {
    actionId: number;
    outcome: "commit" | "rollback";
}
export interface ResolveCanvasKeyActionResult {
    resolved: boolean;
    restored: number;
}
export type CanvasKeyActionEvent = {
    action: "delete";
    actionId: number;
    revision: number;
    handles: EditingElementHandle[];
} | {
    action: "nudge";
    actionId: number;
    revision: number;
    handles: EditingElementHandle[];
    dx: number;
    dy: number;
    totalDx: number;
    totalDy: number;
    drafts: Record<string, number>;
    /** GSAP x/y of each GSAP-owned handle before the burst's first draw. */
    baseGsap: Record<string, {
        x: number;
        y: number;
    }>;
};
export declare function parseArmCanvasKeys(params: unknown): ArmCanvasKeysParams | null;
export declare function parseResolveCanvasKeyAction(params: unknown): ResolveCanvasKeyActionParams | null;
export declare function canvasKeyActionEvent(data: unknown, version: number): CanvasKeyActionEvent | null;
export declare function listenFrameKeydown(view: Window, listener: (event: KeyboardEvent) => void): () => void;
/**
 * Installs capture-first window key listeners in opaque-origin Studio preview frames only (never
 * in same-origin previews, renders, captures, exports, or third-party pages). Idempotent.
 */
export declare function installPreviewKeyShield(targetWindow?: Window, parentWindow?: Window): () => void;
export declare function armCanvasKeys(port: MessagePort, params: ArmCanvasKeysParams, version: number): ArmCanvasKeysResult;
export declare function resolveCanvasKeyAction({ actionId, outcome, }: ResolveCanvasKeyActionParams): ResolveCanvasKeyActionResult;
export declare function resetCanvasKeys(disposeShield?: boolean): void;
