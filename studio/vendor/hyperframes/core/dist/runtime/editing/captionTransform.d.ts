import { type EditingRect } from "../editingElement.js";
export interface CaptionTransform {
    x: number;
    y: number;
    scale: number;
    rotation: number;
}
/** `set` writes those parts and keeps the rest; without it the word is only read. */
export interface CaptionTransformEntry {
    group: number;
    word: number;
    set?: Partial<CaptionTransform>;
}
export type CaptionTransformParams = {
    entries: CaptionTransformEntry[];
};
/** The wrapper's transform after any write, and the word's box; null for a word the frame lacks. */
export type CaptionWordState = {
    transform: CaptionTransform;
    rect: EditingRect;
} | null;
/** Largest |x|, |y|, scale or rotation a caption word's transform may hold, in either direction. */
export declare const MAX_CAPTION_TRANSFORM = 100000;
export declare function captionTransformParams(params: unknown): CaptionTransformParams | null;
export declare function captionTransform({ entries }: CaptionTransformParams): {
    words: CaptionWordState[];
};
