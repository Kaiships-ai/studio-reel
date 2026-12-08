import { isStudioPrivatePath, EntryKind } from '@hyperframes/core/safe-path';
export { EntryKind, folderGone, isProjectRootMissing, isSafePath, mkdirWithinProject, realFilePath, realProjectRoot, realpath, realpathOff } from '@hyperframes/core/safe-path';

/** Core's `resolveWithinProject`, closed to the desktop app's private files for every route a request path reaches. */
declare function resolveWithinProject(base: string, relativePath: string): string | null;
/** A path inside the project spelled one way: relative to `base`, `/`-separated, no `.` or `..` segments. */
declare function projectRelativePath(base: string, file: string): string;
/** For a project-relative path with `/` separators; the bundler applies the same rule to preview builds. */
declare const isPrivateProjectPath: typeof isStudioPrivatePath;
declare function isPrivateProjectFile(projectDir: string, filePath: string): boolean;
/** Writes refuse the project folder, node_modules, hidden paths but Studio's records, and `toolTrustedFileKind` files. */
declare function isWritableProjectPath(relPath: string): boolean;
declare function isWritableProjectFile(projectDir: string, filePath: string, kind?: EntryKind): boolean;
/** `isWritableProjectPath`, and not a script the project's Node tooling may run. */
declare function isWritableInProject(projectDir: string, relPath: string, kind?: EntryKind): boolean;
/**
 * The first entry below `dir` a folder delete or move must not take along: one a direct delete or rename refuses, a
 * `toolTrustedFileKind` file or a script Node tooling may run, or `node_modules` or `.git`. Given `to`, a move's
 * destination, also one arriving where a direct write refuses. Links are not followed; an unreadable folder is refused.
 */
declare function protectedEntryWithin(projectDir: string, dir: string, to?: string): string | null;
declare function resolveWritableWithinProject(base: string, relativePath: string, kind?: EntryKind): string | null;
declare function pinWritableWithinProject(base: string, relativePath: string): string | null;
/**
 * `resolveWithinProject` with every link inside the project resolved now, so a write to the result lands on the
 * file checked here even if a link on the way is retargeted before the write.
 */
declare function pinWithinProject(base: string, relativePath: string): string | null;
/** `pinWithinProject` for the app's and the CLI's own records under `.hyperframes/`, which no route serves. */
declare function pinProjectRecord(base: string, relativePath: string): string | null;
/** True when no entry from `root` down to `dir` is a link. A file in the way is left for mkdir or readdir to report. */
declare function isLinkFreeWithinProject(root: string, dir: string): boolean;
declare const missingAsUndefined: (error: unknown) => undefined;
/** A file Studio keeps under the project, such as a cache entry: a plain file, reached with no link from `root` down. */
declare function isProjectCacheFile(root: string, file: string): boolean;
declare function isProjectCacheFileAsync(root: string, file: string): Promise<boolean>;
declare function realProjectRootAsync(root: string): Promise<string>;
/** `isProjectCacheFile`'s bytes, opened without following a link, or null (a hard link or one over `maxBytes` too),
 * all off the server's thread: a disk that stops answering holds only the request. */
declare function readProjectCacheFileAsync(root: string, file: string, maxBytes: number): Promise<Buffer | null>;
/** `mkdirWithinProject` for the tool's own caches and records: a link on the way would put their files outside the project. */
declare function mkdirOwnedWithinProject(root: string, dir: string): void;
declare function mkdirOwnedWithinProjectAsync(root: string, dir: string): Promise<void>;
/**
 * True when any directory segment of a relative path is a dot-directory or
 * node_modules. Projects that vendor tooling assets under dot-directories
 * (.hyperframes/, .cache/, …) ship example/preset HTML that must not surface
 * as project compositions or studio lint targets (#1384). The file tree is
 * deliberately not filtered — this only gates discovery.
 */
declare function isInHiddenOrVendorDir(relPath: string): boolean;
/** Recursively walk a directory and return relative file paths. A subfolder that is unreadable
 * or removed mid-walk is skipped; any other failure, or an unreadable `dir` itself, throws. */
declare function walkDir(dir: string, prefix?: string): string[];
declare function walkDirAsync(dir: string, prefix?: string): Promise<string[]>;

export { isInHiddenOrVendorDir, isLinkFreeWithinProject, isPrivateProjectFile, isPrivateProjectPath, isProjectCacheFile, isProjectCacheFileAsync, isWritableInProject, isWritableProjectFile, isWritableProjectPath, missingAsUndefined, mkdirOwnedWithinProject, mkdirOwnedWithinProjectAsync, pinProjectRecord, pinWithinProject, pinWritableWithinProject, projectRelativePath, protectedEntryWithin, readProjectCacheFileAsync, realProjectRootAsync, resolveWithinProject, resolveWritableWithinProject, walkDir, walkDirAsync };
