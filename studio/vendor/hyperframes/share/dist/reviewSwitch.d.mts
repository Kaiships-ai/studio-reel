/** What the popover says of an old link still on: where it is, and whether retries keep failing.
 * @param {string} projectPath @returns {Promise<ReviewShare["oldLink"]>} */
export function oldLinkOf(projectPath: string): Promise<ReviewShare["oldLink"]>;
/** The sentence for a failed change of space; any other failure reads as the share's, or as `fallback`.
 * @param {unknown} error @param {string} [fallback] */
export function switchSentence(error: unknown, fallback?: string): string;
export function switchOperationId(studioProjectId: string, spaceId: string, from: string, title: string): string;
export function retryOldLink({ projectPath, client }: {
    projectPath: string;
    client: ReviewClient;
}): Promise<void>;
export function changeSpace({ projectPath, title, client, spaceId, upload, canUpload, audience }: {
    projectPath: string;
    title: string;
    client: ReviewClient;
    spaceId: string;
    upload: Upload;
    canUpload: CanUpload;
    audience?: import("./types/share.js").AccessMode | undefined;
}): Promise<ReviewShare>;
export function resumeSpaceChange({ projectPath, client, upload, canUpload }: {
    projectPath: string;
    client: ReviewClient;
    upload: Upload;
    canUpload: CanUpload;
}): Promise<void>;
export type ReviewClient = import("./reviewClient.mjs").ReviewClient;
export type ReviewShare = import("./types/share.js").ReviewShare;
/**
 * `body`: the registration as sent, so a retry is exact; `revokeFailures`: failed turn-offs of the old link.
 */
export type Switch = {
    id?: string;
    from: string;
    fromSpace?: string;
    spaceId: string;
    space: string;
    projectId: string | null;
    opened?: boolean;
    paused?: boolean;
    audience?: import("./types/share.js").AccessMode | undefined;
    revokeFailures?: number;
    body: import("./types/reviewWire.js").RegisterProjectRequest;
};
/**
 * Puts the newest export on `projectId`; `onUploaded` runs once the server has it. Answers the sentence when it did
 * not go up.
 */
export type Upload = (projectId: string, onUploaded: () => Promise<void>) => Promise<string | null>;
/**
 * Why the newest export cannot go up now, or null when it can.
 */
export type CanUpload = () => Promise<"export_first" | "version_running" | null>;
