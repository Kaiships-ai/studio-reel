import type { GsapPlaced } from "./gsap.js";
/** Numbers every child a timeline adds with `to`, `from`, `fromTo` and `set` by when the film wrote it. */
export declare function stampAuthoredOrder(gsap: object | undefined): void;
/** When the film wrote the child of `owner` holding `tween`; undefined for a film built before the runtime loaded. */
export declare function authoredOrderOf(tween: GsapPlaced, owner: object): number | undefined;
