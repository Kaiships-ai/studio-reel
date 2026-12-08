export declare function readCssRotation(element: HTMLElement, withRotate?: boolean): number;
/** Where a plain rotate draws its turn, read once at press: the element's own `rotate`, or, when its
 *  transform translates it (often the translate(-50%, -50%) centring), a rotate() right after that
 *  translate, so the box turns in place in screen space. `share` is what the rest already turns. */
export interface CssRotationTarget {
    property: "rotate" | "transform";
    before: string;
    after: string;
    share: number;
    /** -1 when a mirroring `scale` property flips a turn made inside the transform. */
    sign: number;
    /** An inline box does not transform, so the turn makes it inline-block. */
    inline: boolean;
}
export declare function readCssRotationTarget(element: HTMLElement): CssRotationTarget;
export interface CssRotationStart {
    angle: number;
    target: CssRotationTarget;
}
export declare const readCssRotationStart: (element: HTMLElement) => CssRotationStart;
