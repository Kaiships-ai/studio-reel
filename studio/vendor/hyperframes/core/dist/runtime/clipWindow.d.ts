export declare const hasClipStarted: (time: number, start: number) => boolean;
/** Half-open: two back-to-back clips never both hold the shared boundary instant, float sums included. */
export declare const isInClipWindow: (time: number, start: number, end: number) => boolean;
/**
 * Visibility window: half-open, except a clip that runs to the composition's end also owns
 * the terminal instant, so a finished film rests on its last frame instead of going blank.
 */
export declare const isClipVisibleAt: (time: number, start: number, end: number, compositionDuration: number) => boolean;
/** The one on-screen rule render, snapshot and preview share: edges a hair off a frame count as on it. */
export declare const isClipOnScreenAt: (time: number, start: number, end: number, fps: number, compositionDuration: number) => boolean;
