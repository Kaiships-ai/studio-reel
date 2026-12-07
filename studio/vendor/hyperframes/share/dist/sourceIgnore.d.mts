/** @typedef {"gitignore"} SourceIgnoreSyntax */
/** @typedef {(path: string, directory?: boolean) => boolean} SourceIgnore */
/** Read one immutable set of file-selection rules for the project walks in a capture. Hosts
 * with gitignore-style project rules opt into that syntax. Private-path checks apply separately.
 * @param {string} root @param {{syntax?: SourceIgnoreSyntax}} [options] @returns {Promise<SourceIgnore>} */
export function readSourceIgnore(root: string, { syntax }?: {
    syntax?: SourceIgnoreSyntax;
}): Promise<SourceIgnore>;
/** The exclusions change detection applies. Change detection must keep working whatever the file holds: the CLI
 * reads `.hyperframesignore` as gitignore syntax (`/renders/`, `**`, `!keep`), which this reader refuses. An
 * unreadable file then excludes only scratch files, so a scan sees more files, never fewer. Never use it to pick
 * files to send: it drops the file's valid exclusions too. @param {string} root
 * @returns {Promise<(path: string) => boolean>} */
export function readChangeIgnore(root: string): Promise<(path: string) => boolean>;
export class SourceIgnoreError extends Error {
    /** @param {string} [message] @param {ErrorOptions & {reason?: "rule" | "file" | "read" | "path", relativePath?: string | undefined}} [options] */
    constructor(message?: string, options?: ErrorOptions & {
        reason?: "rule" | "file" | "read" | "path";
        relativePath?: string | undefined;
    });
    reason: "file" | "rule" | "read" | "path";
    /** A relative path for local display, kept out of the message and enumerable error fields. */
    get relativePath(): string | undefined;
    code: string;
    #private;
}
export type SourceIgnoreSyntax = "gitignore";
export type SourceIgnore = (path: string, directory?: boolean) => boolean;
