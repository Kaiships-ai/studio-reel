import { type EditingElementHandle } from "./editingElement.js";
/** `keep-size` drops the drawn translate and keeps the drawn size; `clear` lets the timeline drive what props set.
 * An end naming an older `draft` than the element has does nothing. */
export type EditingDraftEnd = {
    handle: EditingElementHandle;
    end: "keep" | "restore" | "clear";
} | {
    handle: EditingElementHandle;
    end: "keep" | "restore" | "keep-size" | "clear";
    draft: number;
};
/** `drafts` numbers each element still drawn, for the end that names its draft. */
export type EditingDraftReply = {
    drawn: number;
    drafts: Record<EditingElementHandle, number>;
    chromeDrawn?: boolean;
};
export declare function parseDraftEnd(value: unknown): EditingDraftEnd | null;
