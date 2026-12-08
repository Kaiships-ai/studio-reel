export declare function hyperframesCacheDir(...parts: string[]): string;
export declare function namedCacheDir(...parts: string[]): string | undefined;
export declare function foreignWritablePath(path: string, root: string): string | undefined;
export declare function foreignWritableTree(path: string, root: string): string | undefined;
export declare class CacheFolderNotPrivate extends Error {
    readonly path: string;
    constructor(path: string);
}
export declare function assertPrivateCachePath(path: string, root: string): string;
export declare function ensurePrivateCacheDir(path: string, root: string, mode?: number): string;
export declare function trustedCacheRoot(): string;
export declare function sealCacheInstall(path: string, root: string): void;
