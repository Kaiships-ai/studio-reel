/** Files vs. the last sync: `off` (share_files or sync off), `elsewhere`
 * (syncs to `workspace`, not ours), `differs` (no sync, syncing, writing, changed), `matches` (a version can carry it).
 * @typedef {{ at: "off" } | { at: "differs" } | { at: "elsewhere", workspace: string }
 *   | { at: "matches", snapshot: import("./types/reviewWire.js").SnapshotRef }} SyncedFiles */
/** @typedef {import("./types/share.js").ReviewFiles} FilesAnswer */
/** The files line from what is known: the version on the page carrying files says so first; a project synced to
 * another workspace says which, since neither a sync nor a render here fixes it; a project moved past its render is
 * `changed`; a render not on the page yet is `included` when the version it would add carries files.
 * @param {Awaited<ReturnType<typeof versionFacts>>} facts @param {SyncedFiles} found @returns {FilesAnswer} */
export function filesStateOf({ last, source }: Awaited<ReturnType<typeof versionFacts>>, found: SyncedFiles): FilesAnswer;
/** `match` answers the files line; `forRender` is the only way to files for a version, held to its render (the same
 * one an export's `filesForExport` is). @param {{ client: Pick<import("./reviewClient.mjs").ReviewClient,
 *   "attachSnapshot">, match: (projectPath: string) => Promise<SyncedFiles>,
 *   forRender: import("./reviewExport.mjs").FilesForRender }} deps */
export function reviewFiles({ client, match, forRender }: {
    client: Pick<import("./reviewClient.mjs").ReviewClient, "attachSnapshot">;
    match: (projectPath: string) => Promise<SyncedFiles>;
    forRender: import("./reviewExport.mjs").FilesForRender;
}): {
    /** Attaches the last sync to the version on the page when it can; anything else leaves it as it is. */
    attach: (dir: string) => Promise<void>;
    /** The files line, once any attach a sync made possible has gone in. @param {string} dir
     * @returns {Promise<FilesAnswer>} */
    state: (dir: string) => Promise<FilesAnswer>;
};
/**
 * Files vs. the last sync: `off` (share_files or sync off), `elsewhere`
 * (syncs to `workspace`, not ours), `differs` (no sync, syncing, writing, changed), `matches` (a version can carry it).
 */
export type SyncedFiles = {
    at: "off";
} | {
    at: "differs";
} | {
    at: "elsewhere";
    workspace: string;
} | {
    at: "matches";
    snapshot: import("./types/reviewWire.js").SnapshotRef;
};
export type FilesAnswer = import("./types/share.js").ReviewFiles;
export type ReviewFiles = ReturnType<typeof reviewFiles>;
import { versionFacts } from "./reviewExport.mjs";
