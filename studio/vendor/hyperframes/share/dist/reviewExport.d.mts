/** ffprobe's JSON as facts, or null when it names no picture or no length. @param {string} stdout */
export function factsOf(stdout: string): {
    duration: number;
    width: any;
    height: any;
} | null;
/** What the popover shows about versions. `last.current`: the project as it is now and, when the server says, still
 * its latest ready version (a removed one, or a newer one from elsewhere, is not "on the page").
 * @param {string} projectPath @param {{ latestReadyVersionId?: string | null }} [server] */
export function reviewVersion(projectPath: string, server?: {
    latestReadyVersionId?: string | null;
}): Promise<{
    held?: boolean | undefined;
    failure: string;
    retryable: boolean;
    exportHelps: boolean;
    last: {
        exportedAt: string;
        current: boolean;
    } | null;
    source: "ready" | "none" | "not-mp4" | "stale";
    exporting: import("./types/share.js").ReviewExportProgress | null;
} | {
    failure: null;
    last: {
        exportedAt: string;
        current: boolean;
    } | null;
    source: "ready" | "none" | "not-mp4" | "stale";
    exporting: import("./types/share.js").ReviewExportProgress | null;
}>;
/** Adds the newest export as a version and resolves once it is ready, failed, or out of watch, with the sentence when
 * it did not go up. One run per project; a second asks nothing and resolves at once. A run onto another project keeps
 * a failure from before the upload to itself: the recorded page is not the one it failed on.
 * @param {VersionRequest} request @returns {Promise<string | null>} */
export function addVersion(request: VersionRequest): Promise<string | null>;
/** The popover opening reads a held video again: a running watch reads now, and one that ran out reads the video
 * back once, so a video staff approved or refused since shows as it is. A read that finds it still held changes
 * nothing; Check again starts a new watch.
 * @param {string} projectPath @param {ReviewClient} client @param {FromReview | null} [fromReview] */
export function recheckHeld(projectPath: string, client: ReviewClient, fromReview?: FromReview | null): Promise<undefined>;
/** Settle a saved upload after its host exits, without competing with an active uploader.
 * @param {string} projectPath @param {ReviewClient} client @param {FromReview | null} [fromReview] */
export function refreshReviewExport(projectPath: string, client: ReviewClient, fromReview?: FromReview | null): Promise<void>;
/** The first share puts the newest export up with the link, when there is one to put and no version yet.
 * @param {VersionRequest} request */
export function addFirstVersion(request: VersionRequest): Promise<void>;
/** What the files line and a later attach read of a project's versions: the newest one this app put on the page, with
 * whether the project is still as it was then; whether the newest export is the project now; whether a run is out.
 * @param {string} dir */
export function versionFacts(dir: string): Promise<{
    last: {
        current: boolean;
        fingerprint: string;
        versionId: string;
        exportedAt: string;
        projectId: string;
        files?: boolean;
        snapshot?: ExportRequest["snapshot"];
        checksum?: string;
    } | null;
    source: "ready" | "none" | "not-mp4" | "stale";
    running: boolean;
}>;
/** The newest version this app put on the page, read without hashing the project; null while a run is out.
 * @param {string} dir */
export function versionOnPage(dir: string): Promise<{
    fingerprint: string;
    versionId: string;
    exportedAt: string;
    projectId: string;
    files?: boolean;
    snapshot?: ExportRequest["snapshot"];
    checksum?: string;
} | null>;
/** Records that `versionId` carries files now, if it is still the last ready version.
 * @param {string} dir @param {string} versionId @param {string} [projectId] */
export function markFiles(dir: string, versionId: string, projectId?: string): Promise<void>;
/** A pending operation is not the last ready version. @param {string} projectPath */
export function pendingReviewExport(projectPath: string): Promise<{
    projectId: string | null;
    videoId: string | null;
    operationId: string;
    fingerprint: string | null;
    checksum: string;
} | null>;
export type SavedLast = Omit<NonNullable<VersionRecord["last"]>, "fingerprint"> & {
    fingerprint?: string;
};
export type Said = {
    sentence: string;
    final: boolean;
    exportHelps: boolean;
    held?: boolean;
};
export type Failure = Said & {
    exportKey: string;
};
export type ReviewClient = import("./reviewClient.mjs").ReviewClient;
export type ExportDTO = import("./types/reviewWire.js").ExportDTO;
export type ExportRequest = import("./types/reviewWire.js").ExportRequest;
export type ReviewVersion = import("./types/share.js").ReviewVersion;
export type ReviewExportProgress = import("./types/share.js").ReviewExportProgress;
export type VideoFacts = {
    duration: number;
    width: number;
    height: number;
};
export type FromReview = import("./fromReview.mjs").FromReview;
export type ReviewSent = {
    since: number;
    value?: "yes" | "no";
};
export type Added = {
    files: boolean;
    first: boolean;
    fromReview?: "yes" | "no";
};
/**
 * `pending`: the create body as sent and its video once answered, so a retry is the same; `snapshotRefused`: the
 * server refused its snapshot, so it goes up video-only; `unanswered`: its create may have gone out without a
 * definitive result; `reviewSent`: cleanup cutoff, with attribution only when the accepted attempt is
 * known; `last`: the newest version.
 */
export type VersionRecord = {
    pending: {
        body: ExportRequest;
        videoId: string | null;
        projectId?: string | null;
        renderKey?: string;
        checkingSince?: number;
        snapshotRefused?: boolean;
        unanswered?: boolean;
        reviewSent?: ReviewSent;
    } | null;
    last: {
        fingerprint: string;
        versionId: string;
        exportedAt: string;
        projectId: string;
        files?: boolean;
        snapshot?: ExportRequest["snapshot"];
        checksum?: string;
    } | null;
    failure?: (Failure & {
        projectId: string;
    }) | null;
};
/**
 * `onAdded`: a version went ready, with whether it carries files and whether it is the page's first from here.
 */
export type VersionHooks = {
    onProgress?: (progress: ReviewExportProgress | null) => void;
    onUploaded?: () => Promise<void>;
    open?: () => boolean;
    onAdded?: (added: Added) => void;
};
/**
 * `projectId` overrides the recorded review project; `open`: a held video is watched only while the project is open.
 * `filesForExport`: the synced snapshot a new version carries, null for
 * none. `allowPending` lets a host treat accepted processing or screening as a successful return.
 */
export type VersionRequest = VersionHooks & {
    projectPath: string;
    title: string;
    client: ReviewClient;
    put?: typeof putFile;
    sleep?: (ms: number) => Promise<void>;
    probe?: (file: string) => Promise<VideoFacts | null>;
    now?: () => number;
    projectId?: string | null;
    filesForExport?: FilesForRender;
    fromReview?: FromReview | null;
    allowPending?: boolean;
    requireSource?: boolean;
    omitSource?: boolean;
};
/**
 * The snapshot of `rendered`, the project as the export was rendered; null when the folder is not that render.
 */
export type FilesForRender = (projectPath: string, rendered: string | null) => Promise<import("./types/reviewWire.js").SnapshotRef | null>;
import { putFile } from "./reviewUpload.mjs";
