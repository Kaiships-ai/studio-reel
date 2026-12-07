/** `access(refused)`, or UNREACHABLE when the saved sign-in's renewal could not reach HeyGen; other errors rethrow.
 * @template T @param {(refused?: string) => Promise<T>} access @param {string} [refused] */
export function readOrUnreachable<T>(access: (refused?: string) => Promise<T>, refused?: string): Promise<"unreachable" | T>;
/** The sign-in each send reads again: the bearer, the backend it is for and the account it is; null signed out, and
 * a reader may throw AccountUnreachable. A host's reader may take a bearer a server refused, which these requests
 * never pass.
 * @typedef {(refused?: string) => Promise<{ token: string, heygen: string, heygenApi: string, owner?: string | null }
 *   | null>} SignedInAccess */
/** `host` picks the sign-in host or HeyGen's /v3 API; `trace` marks `answers` as answers, not failures.
 * `headers` go on every send, beneath a call's own.
 * @typedef {{ access: SignedInAccess, fetchImpl?: typeof fetch, timeoutMs: number, tag: string, offline: () => Error,
 *   headers?: Record<string, string>,
 *   signedOut: () => Error, host?: "heygen" | "heygenApi",
 *   trace?: (init: RequestInit, answers: number[]) => RequestInit }} SignedInDeps */
/** Requests to a HeyGen host as the signed-in person. A 401 reads the sign-in again and retries only with a
 * renewed token; a second 401 comes back as the answer. Signed out, or the same token refused, throws `signedOut()`;
 * an unreachable server throws `offline()`. @param {SignedInDeps} deps */
export function signedInRequest({ access, fetchImpl, timeoutMs, tag, offline, signedOut, host, headers: always, trace, }: SignedInDeps): (method: string, route: string, body?: unknown, headers?: Record<string, string>, answers?: number[] | null, label?: string) => Promise<{
    reply: Response;
    heygen: string;
    owner: string | null;
}>;
/** The sign-in exists but its renewal could not reach HeyGen: a reader throws it, and a request reads it as offline,
 * never as signed out. */
export class AccountUnreachable extends Error {
    constructor();
}
/** What a sign-in read yields, through readOrUnreachable, when its renewal could not reach HeyGen. */
export const UNREACHABLE: "unreachable";
export function orIfUnreachable<A extends any[], R>(run: (...args: A) => Promise<R>, value: R): (/** @type {A} */ ...args: A) => Promise<R>;
/**
 * The sign-in each send reads again: the bearer, the backend it is for and the account it is; null signed out, and
 * a reader may throw AccountUnreachable. A host's reader may take a bearer a server refused, which these requests
 * never pass.
 */
export type SignedInAccess = (refused?: string) => Promise<{
    token: string;
    heygen: string;
    heygenApi: string;
    owner?: string | null;
} | null>;
/**
 * `host` picks the sign-in host or HeyGen's /v3 API; `trace` marks `answers` as answers, not failures.
 * `headers` go on every send, beneath a call's own.
 */
export type SignedInDeps = {
    access: SignedInAccess;
    fetchImpl?: typeof fetch;
    timeoutMs: number;
    tag: string;
    offline: () => Error;
    headers?: Record<string, string>;
    signedOut: () => Error;
    host?: "heygen" | "heygenApi";
    trace?: (init: RequestInit, answers: number[]) => RequestInit;
};
