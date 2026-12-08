/** @param {unknown} value @param {string} field @returns {Record<string, unknown>} */
export function objectOf(value: unknown, field: string): Record<string, unknown>;
/** @param {unknown} raw @returns {Composition} */
export function compositionOf(raw: unknown): Composition;
/** @param {unknown} raw @returns {Snapshot} */
export function snapshotOf(raw: unknown): Snapshot;
/** @param {unknown} raw @returns {UploadReceipt} */
export function uploadOf(raw: unknown): UploadReceipt;
/** @param {unknown} raw @returns {Extract<SyncLimitsRead, { at: "read" }>} */
export function syncLimitsOf(raw: unknown): Extract<SyncLimitsRead, {
    at: "read";
}>;
export function beginOf(raw: unknown, created: boolean): BeginResult;
export function grantsOf(raw: unknown): FileGrant[];
export type SyncLimitsRead = import("./types.js").SyncLimitsRead;
export type Composition = import("./types.js").Composition;
export type Snapshot = import("./types.js").Snapshot;
export type UploadReceipt = import("./types.js").UploadReceipt;
export type BeginResult = import("./types.js").BeginResult;
export type FileGrant = import("./types.js").FileGrant;
export type DownloadBatch = import("./types.js").DownloadBatch;
