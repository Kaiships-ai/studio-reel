import { type EditingRect } from "../editingElement.js";
export declare const MAX_STAGE_ITEMS = 2000;
export declare const MAX_STAGE_CLIP_KEYS = 8;
export interface StageMeasureParams {
    maxItems?: number;
}
export interface StageTextStart {
    x: number;
    y: number;
}
export interface StageMeasuredItem {
    key: string;
    hfId: string | null;
    id: string | null;
    tag: string;
    parent: string | null;
    text: string;
    box: EditingRect;
    fontSize: string;
    color: string;
    background: string;
    placed: boolean;
    visible: boolean;
    clipKeys: string[];
    hasElementChildren: boolean;
    textStart: StageTextStart | null;
    hasBackgroundImage: boolean;
}
export interface StageMeasureResult {
    items: StageMeasuredItem[];
    truncated: boolean;
}
export declare function parseStageMeasureParams(params: unknown): StageMeasureParams | null;
export declare function paintedOnStage(element: Element): boolean;
export declare function locateStageKey(doc: Document, target: {
    key: string;
    hfId: string | null;
}): Element | null;
/** Walks `doc.body` in document order up to `maxItems`, capturing layout, styles, visibility, and clip keys. */
export declare function measureStageDocument(doc?: Document, maxItems?: number): StageMeasureResult;
