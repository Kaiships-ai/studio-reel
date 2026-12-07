declare const RETRY: {
    readonly recursive: true;
    readonly force: true;
    readonly maxRetries: 10;
    readonly retryDelay: 100;
};
type RemoveSync = (path: string, options: typeof RETRY) => void;
type RemoveAsync = (path: string, options: typeof RETRY) => Promise<void>;
type Warn = (message: string) => void;
/** Removes a tree the next step needs gone, riding out transient locks; throws if it still fails. */
export declare function removeTreeWithRetry(path: string, remove?: RemoveSync): void;
/** Async twin of {@link removeTreeWithRetry}. */
export declare function removeTreeWithRetryAsync(path: string, remove?: RemoveAsync): Promise<void>;
/** Cleans up after finished work: a refusal that outlasts the retries is warned about, never thrown. */
export declare function removeTreeBestEffort(path: string, options?: {
    remove?: RemoveSync;
    warn?: Warn;
}): void;
/** Async twin of {@link removeTreeBestEffort}. */
export declare function removeTreeBestEffortAsync(path: string, options?: {
    remove?: RemoveAsync;
    warn?: Warn;
}): Promise<void>;
export {};
