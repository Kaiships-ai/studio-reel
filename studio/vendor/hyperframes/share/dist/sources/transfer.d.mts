/** PUTs bytes of `file` to a signed URL with exactly the headers the grant signed. Resolves once storage keeps them;
 * the bytes sent must hash to `sha256`, or it throws `changed` whatever storage answered.
 * @param {{ fetchImpl: typeof fetch, url: string, headers: Record<string, string>, file: string, path: string,
 *   start: number, length: number, sha256: string, signal: AbortSignal, onBytes?: (bytes: number) => void, stallMs?: number }} put */
export function putRange(put: {
    fetchImpl: typeof fetch;
    url: string;
    headers: Record<string, string>;
    file: string;
    path: string;
    start: number;
    length: number;
    sha256: string;
    signal: AbortSignal;
    onBytes?: (bytes: number) => void;
    stallMs?: number;
}): Promise<void>;
/** Each part's SHA-256 (parts of `partBytes`, the last one shorter) and the whole file's, in one read.
 * @param {string} file @param {number} size @param {number} partBytes @param {AbortSignal} signal */
export function partDigests(file: string, size: number, partBytes: number, signal: AbortSignal): Promise<{
    parts: string[];
    whole: string;
    complete: boolean;
}>;
/** Runs `work` over `items`, `limit` at a time. The first failure stops new work; the rest finish, then it throws.
 * @template T @param {readonly T[]} items @param {number} limit @param {(item: T) => Promise<void>} work */
export function eachLimit<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>): Promise<void>;
/** Why a transfer stopped. `expired`: the signed URL no longer works (ask for a new one). `exists`: a create-only PUT
 * found the object already written. `changed`: the file's bytes are not the ones captured. `unreadable`: the file
 * could not be read (a drive unplugged, a file deleted). `corrupt`: downloaded bytes do not hash to what was asked.
 * `transient`: the network or the store failed; the same request may be sent again. */
export class TransferError extends Error {
    /** @param {"expired" | "exists" | "changed" | "unreadable" | "corrupt" | "transient" | "refused"} kind
     * @param {{ status?: number, path?: string }} [about] */
    constructor(kind: "expired" | "exists" | "changed" | "unreadable" | "corrupt" | "transient" | "refused", about?: {
        status?: number;
        path?: string;
    });
    kind: "expired" | "refused" | "changed" | "unreadable" | "exists" | "corrupt" | "transient";
    status: number;
    path: string | null;
}
export function isAbort(error: unknown): boolean;
export function realWait(ms: number, signal?: AbortSignal): Promise<undefined>;
export function backoffMs(attempt: number, askedMs?: number | null, baseMs?: number, maxMs?: number): number;
