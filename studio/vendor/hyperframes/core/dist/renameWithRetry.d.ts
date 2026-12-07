interface Options {
    platform?: NodeJS.Platform;
    /** Copy the bytes when Windows keeps refusing (a TEMP that denies delete). Not atomic: scratch files only. */
    copyFallback?: boolean;
}
export declare function isWindowsHold(error: unknown, platform?: NodeJS.Platform): boolean;
export declare function catchHeldRename(work: () => Promise<void>): Promise<unknown>;
/** `renameSync` that rides out Windows' transient file locks; other platforms and errors throw at once. */
export declare function renameWithRetry(from: string, to: string, options?: Options & {
    rename?: (from: string, to: string) => void;
    copy?: (from: string, to: string) => void;
}): void;
/** Async twin of {@link renameWithRetry}. */
export declare function renameWithRetryAsync(from: string, to: string, options?: Options & {
    rename?: (from: string, to: string) => Promise<void>;
    copy?: (from: string, to: string) => Promise<void>;
}): Promise<void>;
export declare function retryWindowsHold<T>(operation: () => T, options?: {
    platform?: NodeJS.Platform;
}): Promise<T>;
export {};
