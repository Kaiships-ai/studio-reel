/** The first rule matching a path's folded spelling. @param {string} path @returns {PathRule} */
export function classifyPath(path: string): PathRule;
/** @param {string} path */
export function isEligibleHiddenSourcePath(path: string): boolean;
/** @typedef {"current" | "stored" | "localV4"} PathMode */
/** `path` unchanged when every client can store it and the policy lets it travel; throws PathViolation otherwise,
 * naming the first failing check in the registry's order. @param {string} path
 * @param {PathMode} [mode] @param {boolean} [includeHidden] */
export function validatePath(path: string, mode?: PathMode, includeHidden?: boolean): string;
/** Refuses duplicates, and any two paths (or a path and a directory prefix) one filesystem would store as one name.
 * Each path must already pass validatePath. @param {readonly string[]} paths @param {(value: string) => string} [keyOf] */
export function checkInventoryPaths(paths: readonly string[], keyOf?: (value: string) => string): void;
/** Whether no file under folder `dir` can be listed, so a capture need not open it: its first matching rule
 * excludes the folder and all below it, and no include rule before that one can reach inside. @param {string} dir */
export function excludedFolder(dir: string): boolean;
/** Can an unconfirmed Begin replay this stored entry under today's rules?
 * @param {import("./types.js").ManifestFile} file */
export function canReplayUploadFile({ path, include_hidden }: import("./types.js").ManifestFile): boolean;
export { isPrivateSourcePath };
/** @typedef {import("./types.js").PathRule} PathRule @typedef {import("./types.js").PolicyDocument} PolicyDocument */
/** A path the policy refuses: `code` is the golden vectors' shared vocabulary, `rule` the excluding rule's id. */
export class PathViolation extends Error {
    /** @param {string} code @param {string} path @param {string} [rule] */
    constructor(code: string, path: string, rule?: string);
    code: string;
    path: string;
    rule: string | null;
}
export function prefiltered(name: string): boolean;
export function skippedSymlink(path: string): boolean;
export type PathMode = "current" | "stored" | "localV4";
export type PathRule = import("./types.js").PathRule;
export type PolicyDocument = import("./types.js").PolicyDocument;
import { isPrivateSourcePath } from "./privateSource.mjs";
