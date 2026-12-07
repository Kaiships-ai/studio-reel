/**
 * Folders and appends for figma's project writes that never follow a link out
 * of the project. Whole-file rewrites use `replaceFileAtomically`, whose rename
 * replaces a link instead of writing through it.
 */
/**
 * Creates `dir` under `projectDir` one folder at a time and returns it. Throws
 * when any folder on the way is a link or not a folder.
 */
export declare function ownProjectDir(projectDir: string, dir: string): string;
/**
 * Throws on a link at `path` instead of appending through it. Opened first, then
 * written only when `lstat` finds the same single-link plain file at the path, as
 * projectRecords' appendRecord does; O_NOFOLLOW is undefined on Windows.
 */
export declare function appendWithoutFollowing(path: string, text: string): void;
