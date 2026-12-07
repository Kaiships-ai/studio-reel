/** @param {{ access: import("./types/access.js").ApiAccess, fetchImpl?: typeof fetch,
 *   signedInEmail?: () => Promise<string | null> }} deps */
export function reviewClient({ access, fetchImpl, signedInEmail }: {
    access: import("./types/access.js").ApiAccess;
    fetchImpl?: typeof fetch;
    signedInEmail?: () => Promise<string | null>;
}): {
    /** Accept, dismiss, reopen or resolve a thread. @param {string} id @param {string} rootId
     * @param {{ action: import("./types/review.js").ReviewAction, expected_status_revision: number }} body */
    setStatus: (id: string, rootId: string, body: {
        action: import("./types/review.js").ReviewAction;
        expected_status_revision: number;
    }) => Promise<any>;
    /** @param {string} id @param {string} rootId
     * @param {{ client_operation_id: string, body: string, attachment_ids: string[] }} body */
    reply: (id: string, rootId: string, body: {
        client_operation_id: string;
        body: string;
        attachment_ids: string[];
    }) => Promise<any>;
    /** @param {string} id @param {string} grantId @param {{role: import("./types/reviewWire.js").AccessGrantDTO["role"],
     * expected_revision: number}} body @returns {Promise<import("./types/reviewWire.js").AccessGrantDTO>} */
    updateGrant: (id: string, grantId: string, body: {
        role: import("./types/reviewWire.js").AccessGrantDTO["role"];
        expected_revision: number;
    }) => Promise<import("./types/reviewWire.js").AccessGrantDTO>;
    /** @param {string} id @param {string} grantId @returns {Promise<null>} */
    revokeGrant: (id: string, grantId: string) => Promise<null>;
    /** The project's live grants. @param {string} id
     * @returns {Promise<{items: import("./types/reviewWire.js").AccessGrantDTO[]}>} */
    grants: (id: string) => Promise<{
        items: import("./types/reviewWire.js").AccessGrantDTO[];
    }>;
    /** @param {string} id @param {import("./types/reviewWire.js").CreateGrantRequest} body
     * @returns {Promise<import("./types/reviewWire.js").AccessGrantDTO>} */
    createGrant: (id: string, body: import("./types/reviewWire.js").CreateGrantRequest) => Promise<import("./types/reviewWire.js").AccessGrantDTO>;
    /** @param {string} id @param {{ title: string, expected_title: string }} body
     * @returns {Promise<{title: string}>} */
    updateTitle: (id: string, body: {
        title: string;
        expected_title: string;
    }) => Promise<{
        title: string;
    }>;
    /** @param {string} spaceId @param {string | null} [cursor] @returns
     * {Promise<import("./types/reviewWire.js").ManagedReviewPage>} */
    listProjects: (spaceId: string, cursor?: string | null) => Promise<import("./types/reviewWire.js").ManagedReviewPage>;
    /** @param {string} id @returns {Promise<null>} */
    removeProject: (id: string) => Promise<null>;
    openSummary: (token: string, versionId: string | null) => Promise<import("./types/shareOpen.js").OpenSummaryDTO>;
    versionFiles: (token: string, versionId: string) => Promise<import("./types/shareOpen.js").VersionFilesDTO>;
    fileUrls: (token: string, versionId: string, continuation: string, sha256s: string[]) => Promise<import("./types/shareOpen.js").FileUrlsDTO>;
    logCopy: (token: string, versionId: string, handoffId: string | null) => Promise<null>;
    /** The signed-in account's email, null when unknown; the record keeps it as the project's owner. */
    signedInEmail: () => Promise<string | null>;
    /** The spaces this account can share into, personal first.
     * @returns {Promise<import("./types/reviewWire.js").SpaceDTO[]>} */
    spaces: () => Promise<import("./types/reviewWire.js").SpaceDTO[]>;
    /** The server's per-account flags on review-spaces, each on only for `true`: `hyperframes-review-version-sharing`
     * and `hyperframes-review-share-files`. One read answers both.
     * @returns {Promise<{ versionSharing: boolean, shareFiles: boolean }>} */
    reviewFlags: () => Promise<{
        versionSharing: boolean;
        shareFiles: boolean;
    }>;
    /** Registers into `spaceId`; without one the server uses the caller's default space. `created` is true only for
     * a 201: a 200 answers a project that was already bound to this `studio_project_id`.
     * @param {import("./types/reviewWire.js").RegisterProjectRequest} body @param {string | null} [spaceId]
     * @returns {Promise<ProjectDTO & { created: boolean }>} */
    register: (body: import("./types/reviewWire.js").RegisterProjectRequest, spaceId?: string | null) => Promise<ProjectDTO & {
        created: boolean;
    }>;
    /** @param {string} id @returns {Promise<ShareDTO>} */
    share: (id: string) => Promise<ShareDTO>;
    /** @param {string} id @param {import("./types/reviewWire.js").UpdateProjectShareRequest} body
     * @returns {Promise<ShareDTO>} */
    updateShare: (id: string, body: import("./types/reviewWire.js").UpdateProjectShareRequest) => Promise<ShareDTO>;
    /** @param {string} id @param {import("./types/reviewWire.js").ProjectOperationRequest} body @returns {Promise<ShareDTO>} */
    linkOn: (id: string, body: import("./types/reviewWire.js").ProjectOperationRequest) => Promise<ShareDTO>;
    /** @param {string} id @returns {Promise<null>} */
    linkOff: (id: string) => Promise<null>;
    /** @param {string} id @returns {Promise<ProjectDTO>} */
    project: (id: string) => Promise<ProjectDTO>;
    /** @param {string} id @returns {Promise<{frames: unknown[]}>} */
    storyboard: (id: string) => Promise<{
        frames: unknown[];
    }>;
    /** @param {string} id @param {string} compositionId @returns {Promise<{composition_id: string}>} */
    bindComposition: (id: string, compositionId: string) => Promise<{
        composition_id: string;
    }>;
    /** One page of the project's comments, every state. @param {string} id @param {URLSearchParams} query
     * @returns {Promise<import("./types/reviewWire.js").FeedbackPage>} */
    feedback: (id: string, query: URLSearchParams) => Promise<import("./types/reviewWire.js").FeedbackPage>;
    /** A new version from a local MP4. A body factory runs after sign-in on each attempt.
     * @param {string} id @param {ExportRequest | (() => Promise<ExportRequest>)} body @returns {Promise<ExportDTO>} */
    createExport: (id: string, body: ExportRequest | (() => Promise<ExportRequest>)) => Promise<ExportDTO>;
    /** @param {string} id @param {string} videoId @returns {Promise<ExportDTO>} */
    readExport: (id: string, videoId: string) => Promise<ExportDTO>;
    /** The upload is in storage: start processing. @param {string} id @param {string} videoId
     * @returns {Promise<ExportDTO>} */
    completeExport: (id: string, videoId: string) => Promise<ExportDTO>;
    /** Attaches the synced snapshot to a version that has none; the same one again is a no-op, another is refused
     * with 409 `snapshot_already_attached`. @param {string} id @param {string} versionId
     * @param {import("./types/reviewWire.js").SnapshotRef} snapshot @returns {Promise<unknown>} */
    attachSnapshot: (id: string, versionId: string, snapshot: import("./types/reviewWire.js").SnapshotRef) => Promise<unknown>;
};
/** A refused or failed call: the HTTP status (0 when the server was never reached) and the server's reason. */
export class ReviewFailed extends Error {
    /** @param {number} status @param {string} reason @param {number} [currentRevision] @param {number} [retryAfterMs]
     * @param {import("./types/reviewWire.js").ErrorEnvelope["data"]} [details] */
    constructor(status: number, reason: string, currentRevision?: number, retryAfterMs?: number, details?: import("./types/reviewWire.js").ErrorEnvelope["data"]);
    status: number;
    reason: string;
    currentRevision: number | undefined;
    retryAfterMs: number | undefined;
    details: {
        reason: string;
        current_revision?: number;
        space?: {
            name: string;
            kind: "team";
        };
        workspace_id?: string;
        project_limit?: number;
        projects_used_up_to_limit?: number;
        requested_feature?: string;
    } | undefined;
}
/** The server's own "no" to the sharing read: signed out, not allowed, or no such route. */
export const SHARING_REFUSALS: number[];
export type ReviewClient = ReturnType<typeof reviewClient>;
export type ExportRequest = import("./types/reviewWire.js").ExportRequest;
export type ShareDTO = import("./types/reviewWire.js").ShareDTO;
export type ProjectDTO = import("./types/reviewWire.js").ProjectDTO;
export type ExportDTO = import("./types/reviewWire.js").ExportDTO;
