import { type EditingRect } from "../editingElement.js";
export declare const isRecord: (value: unknown) => value is Record<string, unknown>;
/** Word `word` of the `group`-th `.caption-group`, both counted from 0. */
export interface CaptionWordBox {
    group: number;
    word: number;
    /** `getBoundingClientRect()` of the word, in the frame's CSS pixels. */
    rect: EditingRect;
}
/** `words[i]` is how many words Studio's model has in the i-th `.caption-group`. */
export type CaptionWordsParams = {
    words: number[];
};
export declare const isCaptionIndex: (value: unknown) => value is number;
export declare function captionWordsParams(params: unknown): CaptionWordsParams | null;
/** A group's word spans in order: a wrapped word is the span inside its wrapper. */
export declare function captionWordSpans(group: HTMLElement): HTMLElement[];
/** Boxes of the words in visible groups, up to MAX_QUERY_MATCHES. */
export declare function captionWords({ words }: CaptionWordsParams): {
    boxes: CaptionWordBox[];
};
