/**
 * Optional persist queue module (F5 layering).
 *
 * Subscribes to 'change' events and schedules async writes via a PersistAdapter.
 * One in-flight write at a time; latest state always wins (last-write-wins coalescing).
 *
 * Wired automatically by openComposition() in standalone (T1/T2) mode.
 * T3 (embedded) hosts own persistence — do not use this module.
 */
import type { Composition, PersistErrorEvent } from "./types.js";
import type { PersistAdapter } from "./adapters/types.js";
export interface PersistQueueModule {
    /** Drain pending writes and adapter storage before app close. */
    flush(): Promise<void>;
    dispose(): void;
}
export declare const DEFAULT_PERSIST_PATH = "composition.html";
export interface PersistQueueOptions {
    /** Adapter path to write to. Default: "composition.html" */
    path?: string;
    /** Called when adapter.write() or adapter.flush() rejects. */
    onError?: (e: PersistErrorEvent) => void;
}
export declare function createPersistQueue(session: Composition, adapter: PersistAdapter, opts?: PersistQueueOptions): PersistQueueModule;
