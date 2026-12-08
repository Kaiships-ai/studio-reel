/** @template T @param {string} projectPath @param {"review" | "export" | "source" | "operation"} lane @param {() => Promise<T>} run
 * @param {{ timeoutMs?: number, signal?: AbortSignal }} [options] @returns {Promise<T>} */
export function withProjectShareLock<T>(projectPath: string, lane: "review" | "export" | "source" | "operation", run: () => Promise<T>, { timeoutMs, signal }?: {
    timeoutMs?: number;
    signal?: AbortSignal;
}): Promise<T>;
export class ShareBusyError extends Error {
    /** @param {string} path */
    constructor(path: string);
    reason: string;
    lockPath: string;
}
export type Owner = {
    token: string;
    pid: number;
    hostname: string;
};
