interface ScreenshotClip {
    x: number;
    y: number;
    width: number;
    height: number;
}
declare function getElementScreenshotClip(selector: string, selectorIndex?: number): ScreenshotClip | undefined;
declare function clearElementScreenshotIsolation(): void;
declare const THUMBNAIL_NO_AUTHORED_CODE_META = "hyperframes-thumbnail-no-authored-code";
declare function thumbnailSeekReadyInBrowser(): boolean;

export { type ScreenshotClip, THUMBNAIL_NO_AUTHORED_CODE_META, clearElementScreenshotIsolation, getElementScreenshotClip, thumbnailSeekReadyInBrowser };
