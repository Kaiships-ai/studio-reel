import type { EditingElementHandle } from "../editingElement.js";
export declare const MAX_FONT_FACES = 256;
/** Each property's inline value, else the last same-origin rule's that matches; null for an unknown handle. */
export declare function authoredStyles({ handle, properties, }: {
    handle: EditingElementHandle;
    properties: string[];
}): {
    styles: Record<string, string> | null;
};
/** The families the document's fonts draw, and each same-origin `@font-face` rule's family and src. */
export declare function fontFaces(): {
    families: string[];
    ownFaces: Array<{
        family: string;
        src: string;
    }>;
};
