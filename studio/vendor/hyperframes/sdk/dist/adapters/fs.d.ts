import type { PersistAdapter } from "./types.js";
export interface FsAdapterOptions {
    /** Root directory for composition files */
    root: string;
    /** Max versions to keep per file. Default: 20 */
    maxVersions?: number;
}
export declare function createFsAdapter(opts: FsAdapterOptions): PersistAdapter;
