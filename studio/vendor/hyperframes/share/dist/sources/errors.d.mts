/** The typed error for a refusal: the envelope's code when it is one of the sync routes', else the status's.
 * @param {Response} reply @returns {Promise<SyncApiError>} */
export function refusalOf(reply: Response): Promise<SyncApiError>;
/** A sync route's refusal or failure. `status` is 0 when the server was never reached. */
export class SyncApiError extends Error {
    /** @param {SyncErrorKind} kind @param {{ status?: number, code?: string | null, param?: string | null,
     *   requestId?: string | null, retryAfterMs?: number | null, detail?: string }} [about] */
    constructor(kind: SyncErrorKind, about?: {
        status?: number;
        code?: string | null;
        param?: string | null;
        requestId?: string | null;
        retryAfterMs?: number | null;
        detail?: string;
    });
    kind: import("./types.js").SyncErrorKind;
    status: number;
    code: string | null;
    param: string | null;
    requestId: string | null;
    retryAfterMs: number | null;
    detail: string | null;
}
export type SyncErrorKind = import("./types.js").SyncErrorKind;
