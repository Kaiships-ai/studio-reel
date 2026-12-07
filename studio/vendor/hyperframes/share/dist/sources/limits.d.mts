/** The first limit broken, in the server's fixed order (file count, file size, project size, manifest size), with
 * the biggest files first; null when the push fits. @param {readonly { path: string, size: number }[]} files
 * @param {number} manifestBytes @param {Limits} [limits] @returns {import("./types.js").OverLimit | null} */
export function overLimit(files: readonly {
    path: string;
    size: number;
}[], manifestBytes: number, limits?: Limits): import("./types.js").OverLimit | null;
/** @typedef {import("./types.js").Limits} Limits @typedef {import("./types.js").LimitName} LimitName */
/** @type {Limits} */
export const V1_LIMITS: Limits;
export type Limits = import("./types.js").Limits;
export type LimitName = import("./types.js").LimitName;
