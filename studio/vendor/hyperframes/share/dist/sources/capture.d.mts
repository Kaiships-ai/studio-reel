/** Eligible referenced files and the disk identities observed by the scan.
 * @param {string} dir @param {Map<string,string>} [observed]
 * @param {{ignored: import("../sourceIgnore.mjs").SourceIgnore, ignoreSyntax?: never} |
 * {ignored?: never, ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax}} [options] */
export function referencedHiddenSourceFiles(dir: string, observed?: Map<string, string>, { ignored, ignoreSyntax }?: {
    ignored: import("../sourceIgnore.mjs").SourceIgnore;
    ignoreSyntax?: never;
} | {
    ignored?: never;
    ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax;
}): Promise<import("./types.js").Found[]>;
/** Paths included by a normal editable Share or Send. A host can reuse the project rules from its inventory walk.
 * @param {string} root @param {Map<string,string>} [observed]
 * @param {{ignored: import("../sourceIgnore.mjs").SourceIgnore, ignoreSyntax?: never} |
 * {ignored?: never, ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax}} [options] */
export function listReferencedHiddenSourceAssets(root: string, observed?: Map<string, string>, options?: {
    ignored: import("../sourceIgnore.mjs").SourceIgnore;
    ignoreSyntax?: never;
} | {
    ignored?: never;
    ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax;
}): Promise<string[]>;
/** A file's SHA-256 by path, size, time and inode, kept for the launch so a check after a focus reads no bytes.
 * Only a settled file's hash is kept. */
export function hashMemo(now?: () => number): {
    /** @param {Found} file */
    get: (file: Found) => string | null;
    /** @param {Found} file @param {string} sha256 */
    set: (file: Found, sha256: string) => void;
};
/** The file the walk listed, as an open handle: never through a link at its own name (O_NOFOLLOW), and only when the
 * opened file is the same regular file (inode, device, size) found inside the project, so a file or folder swapped
 * for a link after the walk is refused rather than followed. Null when it is not. @param {string} root
 * @param {Found} file @param {typeof realpath} [resolve] */
export function openListed(root: string, file: Found, resolve?: typeof realpath): Promise<import("node:fs/promises").FileHandle | null>;
/** The file's SHA-256, read through the handle `openListed` checked; null when the file is not the one listed, or its
 * bytes changed while being read. `root` is the project's real path; `resolve` finds a folder's real path.
 * @param {string} root @param {Found} file @param {typeof realpath} [resolve] */
export function hashListedFile(root: string, file: Found, resolve?: typeof realpath): Promise<string | null>;
/** Captures `root` (a project's real path). `memo` reuses hashes of unchanged files; a send should pass a fresh one.
 * @param {string} root @param {{ memo?: ReturnType<typeof hashMemo>, limits?: import("./types.js").Limits,
 * ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax }} [options]
 * @returns {Promise<Capture>} */
export function captureProject(root: string, { memo, limits, ignoreSyntax }?: {
    memo?: ReturnType<typeof hashMemo>;
    limits?: import("./types.js").Limits;
    ignoreSyntax?: import("../sourceIgnore.mjs").SourceIgnoreSyntax;
}): Promise<Capture>;
export type CaptureProblem = import("./types.js").CaptureProblem;
export type Found = import("./types.js").Found;
export type Walk = import("./types.js").Walk;
export type Capture = import("./types.js").Capture;
import { realpath } from "node:fs/promises";
