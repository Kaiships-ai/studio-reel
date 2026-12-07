type PreloadableMedia = Pick<HTMLMediaElement, "id" | "tagName" | "getAttribute" | "querySelectorAll" | "preload" | "readyState" | "networkState" | "error" | "load">;
export declare function isRenderFrameVideo(media: Pick<Element, "getAttribute" | "id" | "tagName">): boolean;
export declare function preloadMedia(media: PreloadableMedia): void;
export declare function prefetchMedia(media: PreloadableMedia): void;
export declare function prepareUpcomingMedia(media: HTMLMediaElement, isUpcoming: () => boolean): void;
/** Ends a fetch in flight for good, which preload none alone does not. */
export declare function stopMediaDownload(media: HTMLMediaElement): void;
export declare function releaseMedia(media: HTMLMediaElement, whenBuffered?: boolean): void;
export declare function lengthIsAuthored(media: Element): boolean;
export declare function isLongSource(el: Element): boolean;
export declare function bytesOfSource(src: string): Promise<number | null>;
export declare function giveBackWhenDue(el: HTMLMediaElement): void;
/** Preview only: later clips parse at preload none, as Chromium ignores a none set mid-fetch.
 * One watcher per page: a runtime evaluated again replaces the last one's. */
export declare function deferMediaUntilDue(): void;
export {};
