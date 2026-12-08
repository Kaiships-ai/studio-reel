/** The one owner of making a canvas frame look like the browser's own video layer, which on macOS Chromium
 * shows 8-bit SDR video with Apple's gamma (about 1.961) where a canvas shows sRGB. Display-only, so canvas
 * readers keep the pixels a playing video gives them. */
export declare const NATIVE_VIDEO_LOOK_FILTER_ID = "__hf_native_video_look";
/** The 8-bit value the video layer shows for a canvas value, 0 to 255. */
export declare function nativeVideoLookValue(canvasValue: number): number;
/** Chromium on macOS: the only browser measured to draw a canvas differently from its video layer. */
export declare function nativeVideoLookNeeded(): boolean;
/** Gives the visible stand-in canvas the look its video layer has, ahead of any authored filter. */
export declare function applyNativeVideoLook(canvas: HTMLCanvasElement, video: HTMLVideoElement, authoredFilter: string): void;
