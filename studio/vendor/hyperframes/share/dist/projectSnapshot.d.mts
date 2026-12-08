/** Identity of the hidden paths shown with the normal share action. @param {readonly string[]} paths */
export function referencedHiddenDigest(paths: readonly string[]): string;
/** @param {string} html */
export function contentKey(html: string): string;
/** @typedef {Map<string, unknown>} Snapshot */
/** @typedef {{ lenientIgnore?: boolean }} IgnoreOptions */
/** @param {string} dir
 * @param {{ byContent?: boolean, followSymlinks?: boolean, progress?: () => void } & IgnoreOptions} [options]
 * @returns {Promise<Snapshot>} */
export function snapshotProject(dir: string, { byContent, followSymlinks, lenientIgnore, progress }?: {
    byContent?: boolean;
    followSymlinks?: boolean;
    progress?: () => void;
} & IgnoreOptions): Promise<Snapshot>;
/** What an export's sidecar records of the project, from a snapshot already taken.
 * @param {Snapshot} snapshot */
export function snapshotFingerprint(snapshot: Snapshot): string;
/** Just these project files, keyed as snapshotProject keys them (undefined: not a file the snapshot holds); null when
 * one is a folder, which only a whole snapshot covers. @param {string} dir @param {Iterable<string>} files
 * @param {IgnoreOptions} [options] @returns {Promise<Map<string, unknown> | null>} */
export function snapshotFiles(dir: string, files: Iterable<string>, { lenientIgnore }?: IgnoreOptions): Promise<Map<string, unknown> | null>;
/** @param {Snapshot} before @param {Snapshot} after */
export function diffChangedFiles(before: Snapshot, after: Snapshot): string[];
export { readSourceIgnore };
export { listReferencedHiddenSourceAssets } from "./sources/capture.mjs";
export { isEligibleHiddenSourcePath } from "./sources/pathPolicy.mjs";
export const HF_ID_ATTRIBUTE: RegExp;
export function projectFingerprint(projectPath: string, options?: {
    byContent?: boolean;
}): Promise<string>;
export type Snapshot = Map<string, unknown>;
export type IgnoreOptions = {
    lenientIgnore?: boolean;
};
import { readSourceIgnore } from "./sourceIgnore.mjs";
export { isPrivateSourcePath, privateSourceSpelling } from "./sources/privateSource.mjs";
