/** Media elements swapped to their proxy, each with the src attribute it had before the swap. */
export declare const swappedElements: WeakMap<Element, string | null>;
/** Media elements the runtime opened at their in-point: the src the author wrote, the one written in its
 * place (null while the clip is held with no src until it is due), and whether it is held again when idle. */
type InPointRecord = {
    authored: string;
    written: string | null;
    holdsWhenIdle: boolean;
};
export declare const inPointOf: (el: Element) => InPointRecord | undefined;
export declare const heldForCopy: WeakMap<Element, InPointRecord | undefined>;
export declare function recordOpenedAtInPoint(el: Element, authored: string, written: string | null, holdsWhenIdle?: boolean): void;
/** True for a clip the runtime holds whenever it is not due, while its src is still the runtime's. */
export declare function holdsWhenIdle(el: Element): boolean;
export declare function isHeldUntilDue(el: Element): boolean;
/** The src the author wrote for a clip the runtime opened or holds. */
export declare function authoredSrcOf(el: Element): string | null;
export declare function unproxiedSrc(el: Element): string | null;
/** Videos showing a still of their last frame as poster across a copy swap: the poster they had before, and when. */
export declare const heldPosters: WeakMap<Element, {
    poster: string | null;
    since: number;
}>;
export declare function unheldPoster(el: Element): string | null;
/** The video shows a still while its new copy loads, so the film need not wait for it. */
export declare function stillStandsIn(el: Element): boolean;
export {};
