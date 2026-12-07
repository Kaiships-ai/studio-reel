import type { PersistAdapter } from "./types.js";
export declare function createMemoryAdapter(): PersistAdapter & {
    injectFault(message: string): void;
};
