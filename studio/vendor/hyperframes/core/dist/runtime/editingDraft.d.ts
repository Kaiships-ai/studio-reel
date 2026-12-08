import type { EditingDraftReply } from "./editingDraftEnd.js";
import type { EditingDraft } from "./editingPort.js";
import { type EditingDragChrome } from "./editing/dragChrome.js";
export declare function rebaseDrawnPosition(element: Element, props: Record<string, unknown>): void;
/** Applies each draft in order, then `chrome`; one for an element this load no longer has is skipped. */
export declare function drawDrafts(drafts: readonly EditingDraft[], chrome?: EditingDragChrome): EditingDraftReply;
