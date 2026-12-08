import { type EditingRect } from "../editingElement.js";
import { type StageActGhost } from "./stageGhost.js";
export declare const MAX_STAGE_ACTS = 64;
/** A deferred hold stops watching for its elements after this, so a run that never ends leaves no observer. */
export declare const STAGE_HOLD_WATCH_MS = 30000;
export declare const STAGE_ACT_STYLES: readonly ["color", "background-color", "background-image", "font-size", "opacity", "box-shadow", "transform", "filter"];
export declare const STAGE_ACT_BORROWS: readonly ["color", "background-color", "background-image", "font-size", "opacity", "box-shadow", "transform", "filter", "translate", "scale", "rotate"];
export type StageActStyle = (typeof STAGE_ACT_STYLES)[number];
export type StageActBorrow = (typeof STAGE_ACT_BORROWS)[number];
/** One frame of an act. `translate`, `scale` and `rotate` move the element's own values, never replace them. */
export interface StageActDraw {
    translate?: [number, number];
    scale?: number;
    rotate?: number;
    styles?: Partial<Record<StageActStyle, string>>;
    /** Graphemes of a typed act shown so far; the caret shows until all are. */
    typed?: number;
}
export interface StageActTarget {
    key: string;
    hfId: string | null;
}
/** An element held in its before look: `borrow` names every property its draws may write and its restore puts back. */
export type StageActElementHold = StageActTarget & {
    borrow: StageActBorrow[];
    draw: StageActDraw;
    typing?: {
        hidden: boolean;
    };
};
/** A removed element stood back as a ghost from markup relayed out of the frame it left. */
export type StageActGhostHold = {
    key: string;
    ghost: {
        markup: string;
        box: EditingRect;
    };
    draw: StageActDraw;
};
export type StageActHold = StageActElementHold | StageActGhostHold;
export type StageActParams = {
    op: "hold";
    acts: StageActHold[];
    deferred: boolean;
    caretColor: string;
    expiresAt?: number | undefined;
} | {
    op: "frame";
    draws: {
        key: string;
        draw: StageActDraw;
    }[];
} | {
    op: "ready";
    keys: string[];
} | {
    op: "restore";
    keys: string[] | null;
} | {
    op: "capture";
    targets: StageActTarget[];
};
export interface StageActHeld {
    key: string;
    rect: EditingRect;
    textStart: {
        x: number;
        y: number;
    } | null;
    chars: number;
}
export interface StageActRect {
    key: string;
    rect: EditingRect;
}
export type StageActResult = {
    op: "hold";
    held: StageActHeld[];
} | {
    op: "late";
} | {
    op: "frame";
    rects: StageActRect[];
} | {
    op: "ready";
    held: StageActHeld[];
} | {
    op: "restore";
    restored: number;
} | {
    op: "capture";
    ghosts: StageActGhost[];
};
export type StageActReadyEvent = {
    v: number;
    event: "stage-act-ready";
    held: StageActHeld[];
};
export type StageInputEvent = {
    v: number;
    event: "stage-input";
    type: (typeof STAGE_INPUTS)[number];
    key: string | null;
    metaKey: boolean;
    ctrlKey: boolean;
};
declare const STAGE_INPUTS: readonly ["pointerdown", "drop", "keydown"];
/** A colour as computed styles give it, with no reference out of the frame (`url`, `var`, `attr`). */
export declare const isStageColour: (value: unknown) => value is string;
export declare function readStageRect(value: unknown): EditingRect | null;
/** One `stage-act` request off the wire, or null: an over-cap list, a value outside its grammar, an unknown field. */
export declare function parseStageActParams(params: unknown): StageActParams | null;
/** Gives every held element back and stops watching; the agent's dispose and a new hold call it. */
export declare function endStageAct(): void;
export declare function stageAct(params: StageActParams, port: MessagePort, version: number, doc?: Document): StageActResult;
export declare function readStageActHeld(value: unknown): StageActHeld | null;
export declare function stageActReadyEvent(data: unknown, version: number): StageActReadyEvent | null;
export declare function stageInputEvent(data: unknown, version: number): StageInputEvent | null;
export {};
