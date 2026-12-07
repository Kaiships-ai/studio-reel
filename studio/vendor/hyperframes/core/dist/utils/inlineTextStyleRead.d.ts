/** What the formatting toolbar shows and sets on a selection. */
export declare const INLINE_STYLE_PROPERTIES: string[];
/**
 * What the range is styled with, for a toolbar that has to open showing the
 * truth rather than a default. Reports a property only when the whole range
 * agrees about it, which is what a control can honestly display.
 */
export declare function readInlineStyle(range: Range, properties: string[]): Record<string, string>;
/**
 * The distinct values one property takes across the range, in document order:
 * `["red", "lime"]`.
 *
 * `readInlineStyle` above answers "what is this range" and reports nothing when
 * the range disagrees with itself — right for a toggle, which can only be on or
 * off. A swatch can show more than one value at once, and showing the default
 * instead reads as "this text is white" when none of it is.
 */
export declare function readInlineStyleSpread(range: Range, property: string): string[];
export declare function readFirstPaintedElement(range: Range, property: string): Element | null;
export { applyInlineStyle, type InlineStyleDelta } from "./inlineTextStyleRange.js";
