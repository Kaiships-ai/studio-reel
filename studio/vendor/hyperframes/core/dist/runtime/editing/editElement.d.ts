import { type EditingElementHandle } from "../editingElement.js";
import { MAX_EDIT_VALUE } from "./textMarkup.js";
export type ElementEditEntry = [name: string, value: string | null];
export type StyleEditEntry = [name: string, value: string | null, priority?: "important"];
export type EditElementParams = {
    handle: EditingElementHandle;
    styles: StyleEditEntry[];
    attributes: ElementEditEntry[];
    html?: string;
    expect?: string;
};
export type EditElementResult = {
    applied: boolean;
    styles: StyleEditEntry[];
    attributes: ElementEditEntry[];
    html?: string;
};
export declare const MAX_EDIT_ENTRIES = 64;
export { MAX_EDIT_VALUE };
export declare function isTextMarkup(html: string): boolean;
export declare const openTextEdits: WeakSet<Element>;
export declare function parseEditElement(params: unknown): EditElementParams | null;
/** Draws nothing it could not put back: `src` off media, a too-long value, or non-text markup. */
export declare function editElement(params: EditElementParams): EditElementResult;
