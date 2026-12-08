/** Create metadata folders inside an existing root. @param {string} root @param {string} rel @param {number} [mode] */
export function mkdirInside(root: string, rel: string, mode?: number): Promise<string>;
/** @param {string} path @param {unknown} data */
export function writeJsonAtomic(path: string, data: unknown): Promise<void>;
/** @template T @param {string} path @param {T} fallback @returns {Promise<Record<string, unknown> | Exclude<T, object>>} */
export function readJsonOr<T>(path: string, fallback: T): Promise<Record<string, unknown> | Exclude<T, object>>;
/** An absent file is the only source of an empty record. @param {string} path */
export function readJsonRecord(path: string): Promise<Record<string, unknown> | null>;
export function errorCode(error: unknown): unknown;
export function rename(from: string, to: string): Promise<void>;
export function rm(path: string, options?: import("node:fs").RmOptions): Promise<void>;
export class SharingStateError extends Error {
    /** @param {string} path @param {unknown} [cause] */
    constructor(path: string, cause?: unknown);
}
export function isJsonObject(value: unknown): value is Record<string, unknown>;
export function isSavedId(value: unknown): value is string;
export function isNullableSavedId(value: unknown): value is string | null;
export function isOptionalSavedId(value: unknown): value is string | null | undefined;
export function isOptionalBoolean(value: unknown): value is boolean | undefined;
