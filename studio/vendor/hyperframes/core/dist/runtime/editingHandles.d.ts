import { type EditingElementDescription, type EditingElementHandle, type EditingElementHit, type EditingElementMatch } from "./editingElement.js";
export declare function handleFor(element: Element): EditingElementHandle;
/** The live element in this document behind `handle`, else null. */
export declare function elementForHandle(handle: EditingElementHandle): Element | null;
/** How many elements hold a live entry; for tests of the bound. */
export declare const trackedHandleCount: () => number;
export declare function elementHit(element: Element): EditingElementHit;
export declare function elementsAtPoint(x: number, y: number): EditingElementHit[];
export declare function describeHandles(requested: readonly EditingElementHandle[]): Array<EditingElementDescription | null>;
export declare function ancestorHandles(requested: readonly EditingElementHandle[]): Array<EditingElementHandle[] | null>;
export declare function readEveryMatch<T>(selector: string, read: (element: Element) => T): {
    matches: Array<T | null>;
    truncated: boolean;
};
export declare function queryElements(selector: string): {
    matches: EditingElementMatch[];
    truncated: boolean;
};
