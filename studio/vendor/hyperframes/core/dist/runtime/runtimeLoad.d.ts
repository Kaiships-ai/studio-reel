/** Every load() the runtime makes goes through here, so the sealed CORS handling can tell it from the composition's. */
export declare function runtimeLoad(media: Pick<HTMLMediaElement, "load">): void;
export declare const loadedByRuntime: (media: object) => boolean;
