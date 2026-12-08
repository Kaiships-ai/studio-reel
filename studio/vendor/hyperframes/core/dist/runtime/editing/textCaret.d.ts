export type CaretSide = "before" | "after";
export type CaretBox = {
    left: number;
    top: number;
    height: number;
};
/** The DOM has no side for a soft-wrap point (one line's end is the next one's start): the key that moved there says
 * which, as CodeMirror and ProseMirror keep it. */
export declare const caretSideAfterKey: (key: string, side: CaretSide) => CaretSide;
export declare function caretBoxIn(element: HTMLElement, side: CaretSide): CaretBox | null;
export declare function caretColorOf(element: HTMLElement): string;
/** Puts the caret after the last character, with nothing selected: into the last text node rather than past the last
 * child, since a caret at a node boundary types in the right place but stands somewhere else on screen. */
export declare function placeCaretAtEnd(element: HTMLElement): void;
