/** The layer's centre with no animation, its size, and how far its centre moves per px it grows. */
export type MotionPathHome = {
    x: number;
    y: number;
    w: number;
    h: number;
    ax: number;
    ay: number;
};
export declare function elementHome(el: HTMLElement): MotionPathHome;
export declare function transformWDivisor(el: HTMLElement): number;
export interface MotionPathFrameHome {
    home: MotionPathHome | null;
    /** 1/m44 of the element's own transform: how much a depth element magnifies its path. */
    perspective: number;
    visible: boolean;
    plugin: boolean;
}
export declare function motionPathHome(selector: string): MotionPathFrameHome;
