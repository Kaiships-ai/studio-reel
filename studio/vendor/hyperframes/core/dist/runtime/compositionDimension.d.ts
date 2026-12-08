/** A `data-width`/`data-height` length in CSS px as the stage lays it out, fractions kept. */
export declare function parseLayoutDimension(value: string | null | undefined): number | null;
/** The size the runtime reports to its host: whole px, read with `parseInt` as the renderer does. */
export declare function parseCompositionDimension(value: string | null | undefined): number | null;
/** The composition's size as a document alone gives it: the composition root's, else any element that declares both. */
export declare function readCompositionSizeFromDocument(doc: ParentNode | null | undefined): {
    width: number;
    height: number;
} | null;
export declare function findRootCompositionElement(doc?: ParentNode): HTMLElement | null;
