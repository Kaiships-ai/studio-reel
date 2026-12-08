export declare function recordRuntimeAttribute(el: object, name: string): void;
export declare function forgetRuntimeAttribute(el: Element, name: string): boolean;
export declare function isRuntimeAttribute(el: Element, name: string): boolean;
export declare function setRuntimePreload(media: Pick<HTMLMediaElement, "preload"> & Partial<Pick<Element, "hasAttribute">>, value: HTMLMediaElement["preload"]): void;
