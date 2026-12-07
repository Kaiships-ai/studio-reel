import { type EditingElementHandle } from "../editingElement.js";
type Point = {
    x: number;
    y: number;
};
type Style = Record<string, string | null>;
export type TextEditParams = {
    handle: EditingElementHandle;
    action: "start";
    caret: Point | null;
    away?: boolean;
} | {
    handle: EditingElementHandle;
    action: "end";
    keep: boolean;
} | {
    handle: EditingElementHandle;
    action: "style";
    style: Style;
};
export type TextEditResult = {
    applied: boolean;
    html: string | null;
    previous: string | null;
};
/** Posted to the starting port when Enter, Escape or a blur ends the session in the frame; null html was refused. */
export type TextEditEndedEvent = {
    handle: EditingElementHandle;
    html: string | null;
    previous: string;
};
/** The selection in an open session, posted on its port as it changes; null when nothing is selected in it. */
export type TextEditSelection = {
    rect: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    viewportWidth: number;
    styles: Record<string, string>;
    colours: string[];
    painted: string | null;
};
export type TextEditCaret = {
    left: number;
    top: number;
    height: number;
    color: string;
    viewportWidth: number;
};
export type TextEditAwayEvent = {
    handle: EditingElementHandle;
    button: 0 | 2;
    point: Point;
    viewportWidth: number;
    keys: {
        shiftKey: boolean;
        metaKey: boolean;
        ctrlKey: boolean;
    };
};
export type TextEditSelectionEvent = {
    handle: EditingElementHandle;
    selection: TextEditSelection | null;
    caret: TextEditCaret | null;
};
export declare function parseTextEdit(params: unknown): TextEditParams | null;
export declare function textEditSelectionEvent(data: unknown, version: number): TextEditSelectionEvent | null;
export declare function textEditAwayEvent(data: unknown, version: number): TextEditAwayEvent | null;
export declare function textEditEndedEvent(data: unknown, version: number): TextEditEndedEvent | null;
export declare function textEditResult(reply: unknown): TextEditResult | null;
export declare function isActiveTextEditTarget(target: EventTarget | null): boolean;
/** Ends an open session with its original markup back; the agent's dispose and a page hide call it. */
export declare function endTextEdit(): void;
export declare function caretRangeAt(doc: Document, at: Point): Range | null;
export declare function takePlainTextOnly(element: HTMLElement): () => void;
export declare function textEdit(params: TextEditParams, port: MessagePort, version: number): TextEditResult;
export {};
