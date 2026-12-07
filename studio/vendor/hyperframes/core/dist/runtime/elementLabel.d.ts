/** Elements whose text is code, not content: left out of every text an editor reads. */
export declare const NO_TEXT: Set<string>;
/** The element's rendered text, script and style left out, read until it passes `limit` chars. */
export declare function renderedTextOf(element: Element, limit: number): string;
/** The short name an editor shows for an element: its text for text tags, otherwise its role. */
export declare function buildElementLabel(el: Element, precomputedText?: string): string;
