export declare const AUDIBLE_VIDEO_QUALIFIER = ":not([muted]):is(:not([data-has-audio]),[data-has-audio=\"true\"])";
export declare const AUDIBLE_MEDIA_SELECTOR = "audio[data-start], video[data-start]:not([muted]):is(:not([data-has-audio]),[data-has-audio=\"true\"])";
export declare function isAudibleVideoElement(el: {
    tagName: string;
    hasAttribute(name: string): boolean;
    getAttribute(name: string): string | null;
}): boolean;
export declare function audibleVideoNeedsWebAudio(fields: {
    volume?: number | null;
    fxChain?: string | null;
    automation?: string | null;
    audioGroup?: string | null;
    masterChain?: string | null;
}): boolean;
export declare const PARENT_COPY_ATTRIBUTES: readonly ["data-playback-rate", "data-automation", "data-fx-chain", "data-audio-group", "data-volume", "data-fade-in", "data-fade-out"];
export interface ParentCopy {
    kind: "audio" | "video";
    src: string;
    start: number;
    duration: number;
    mediaStart: number;
    layer?: number;
    loop?: boolean;
    mastered?: boolean;
    attrs?: Partial<Record<(typeof PARENT_COPY_ATTRIBUTES)[number], string>>;
}
export declare function parentCopyKey(copy: Pick<ParentCopy, "kind" | "src" | "start" | "mediaStart" | "layer">): string;
export declare function parentCopyLayers(): (elements: readonly HTMLMediaElement[]) => {
    el: HTMLMediaElement;
    copy: ParentCopy;
}[];
export declare function mediaFileOf(el: HTMLMediaElement): string | null;
export declare function parentCopyOf(el: HTMLMediaElement): ParentCopy | null;
