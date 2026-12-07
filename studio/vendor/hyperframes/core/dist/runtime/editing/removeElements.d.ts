import type { EditingElementHandle } from "../editingElement.js";
export declare function isRemovableNode(element: Element | null): element is Element;
/** Deduplicates handles so a node inside another named node leaves with it and counts once. */
export declare function outermostElements(elements: readonly Element[]): Element[];
/** Removes every named clip, or none when any handle is stale or names something that is not a clip. */
export declare function removeElements({ handles }: {
    handles: EditingElementHandle[];
}): {
    removed: number;
};
