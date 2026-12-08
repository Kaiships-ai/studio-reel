export { isCredentialOrToolStatePath, isPrivateFileUnder, isStudioPrivatePath, isVcsOrSecretPath, projectPathSegments, } from "@hyperframes/parsers/private-path";
export declare function realpath(path: string): string;
/** `realpath` off the event loop: the same answer, the EISDIR fallback included. */
export declare function realpathOff(path: string): Promise<string>;
/**
 * Reject paths that escape the `base` directory — including via symlinks.
 *
 * `path.resolve()` collapses `.`/`..` but does NOT dereference symlinks, so a
 * plain prefix check (`resolved.startsWith(base + sep)`) can be defeated by a
 * symlink that lives *inside* `base` but points outside it (e.g.
 * `base/link -> /etc`). A downstream `readFileSync`/`writeFileSync`/`statSync`
 * then follows that link to a file outside `base`. To close this we canonicalize
 * both sides with `realpathSync.native` (the on-disk letter case too) before comparing.
 *
 * The target may not exist yet (e.g. creating a new file), so we canonicalize the
 * deepest *existing* ancestor and re-attach the trailing not-yet-existing
 * segments. Segments that don't exist cannot be symlinks at check time, so they
 * can't redirect the path outside `base` right now. (A symlink swapped in between
 * this check and the subsequent fs call is an inherent TOCTOU race this helper
 * does not, and cannot by itself, defend against.)
 */
export declare function isSafePath(base: string, resolved: string): boolean;
/** The containment rule once both sides are real paths. */
export declare const realPathWithin: (baseReal: string, targetReal: string) => boolean;
/** `resolveWithinProject` off the event loop: the absolute path of an existing entry inside `base`, else null. */
export declare function resolveExistingWithinProjectOff(base: string, relativePath: string): Promise<string | null>;
/**
 * Resolve `relativePath` against `base` and return the absolute path only if it
 * stays within `base` (after symlink resolution); otherwise return `null`.
 *
 * Prefer this over a bare `resolve()` followed by a separate `isSafePath()`
 * check: collapsing the two into one call means a caller cannot resolve a
 * project-relative path and then forget the containment guard — the gap that
 * let the symlink-escape slip past several call sites historically.
 */
export declare function resolveWithinProject(base: string, relativePath: string): string | null;
/** What makes a file one another program runs or trusts; see `toolTrustedFileKind`. */
export type ToolTrustedKind = "short-name" | "project-config" | "lock-file" | "tool-config" | "agent-instructions" | "program";
/**
 * Why another program runs or trusts the file at a project-relative path, or null for an ordinary project file. The
 * path is read in every spelling a case-insensitive file system or Windows opens: any case or Unicode form, either
 * separator, trailing dots or spaces, a `:stream` suffix, or a short name for any of these.
 */
export declare function toolTrustedFileKind(relPath: string): ToolTrustedKind | null;
/** The project folder is gone, renamed or deleted while open; a write must not bring it back. */
export declare class ProjectRootMissingError extends Error {
    readonly root: string;
    constructor(root: string);
}
export declare const isProjectRootMissing: (error: unknown) => boolean;
/** True only when nothing is at `dir` any more; a folder that cannot be looked at (EACCES, EIO) is not gone. */
export declare function folderGone(dir: string): boolean;
/** The project folder's real path; ProjectRootMissingError when it is gone. */
export declare function realProjectRoot(root: string): string;
/**
 * Creates `dir` below `root` one folder at a time, so a root moved away fails instead of reappearing.
 * A `dir` outside `root` is created recursively, but only while `root` exists.
 */
export declare function mkdirWithinProject(root: string, dir: string): void;
/** {@link mkdirWithinProject} on fs/promises: a write the drive never answers holds a pool thread, not the caller's. */
export declare function mkdirWithinProjectAsync(root: string, dir: string): Promise<void>;
/** The real path; for a path not there (yet, or any more), the nearest existing folder's real path plus the rest. */
export declare function realFilePath(filePath: string): string;
export type EntryKind = "file" | "folder";
/** A script only Node runs, whatever folder holds it. */
export declare function nodeOnlyScript(relPath: string): boolean;
/**
 * A Node-only script, or below (at any depth, past the project too) a package.json that is not the scaffold's: a
 * `.js`/`.mjs` file, an extensionless file, or a file Node resolves before the module of its name plus an extension
 * beside it.
 */
export declare function nodeMayRun(projectDir: string, relPath: string, kind: EntryKind): boolean;
