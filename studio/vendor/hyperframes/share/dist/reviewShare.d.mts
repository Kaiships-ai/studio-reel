/** Every space the account is in, the signed-in one marked: the later workspace switch lists them; v1 names one.
 * @param {{ client: ReviewClient }} request @returns {Promise<ReviewSpace[]>} */
export function reviewSpaces({ client }: {
    client: ReviewClient;
}): Promise<ReviewSpace[]>;
/** The share as the person sees it: owner routes do not hold a token to its workspace, so a page in another one
 * than Desktop is signed into works as any other, and is only named (`elsewhere`). A failed list names nothing.
 * @param {ReviewClient} client @param {ShareDTO} share @returns {Promise<ReviewShare>} */
export function shown(client: ReviewClient, share: ShareDTO): Promise<ReviewShare>;
/** A line per project: each step runs once the one before it settled; `busy` while one runs or waits. */
export function projectLine(): {
    inTurn: <T>(projectPath: string, run: () => Promise<T>) => Promise<T>;
    busy: (projectPath: string) => boolean;
};
/** Applies the person's choice over whatever else the share holds; a stale revision is read again once.
 * @param {ReviewClient} client @param {string} id @param {ShareDTO} share
 * @param {Partial<Pick<ShareDTO, "access_mode" | "default_role">>} change @returns {Promise<ShareDTO>} */
export function changeShare(client: ReviewClient, id: string, share: ShareDTO, change: Partial<Pick<ShareDTO, "access_mode" | "default_role">>): Promise<ShareDTO>;
/** The server's id for a project this app finished sharing, else null; the comment feed reads it.
 * @param {string} projectPath @returns {Promise<string | null>} */
export function reviewProjectId(projectPath: string): Promise<string | null>;
/** Which local project each review project was shared from: review project id to its folder.
 * @param {string[]} paths @returns {Promise<Record<string, string>>} */
export function localReviewProjects(paths: string[]): Promise<Record<string, string>>;
/** A journal as the kernel writes it: sealed when the host gave a key, so another party's journal can't pass for it.
 * @template {object} T @param {string} dir @param {T} change */
export function sealedSwitch<T extends object>(dir: string, change: T): T;
/** The change of space waiting in the project; one the host's key did not seal is none.
 * @param {string} dir @returns {Promise<import("./reviewSwitch.mjs").Switch | null>} */
export function readReviewSwitch(dir: string): Promise<import("./reviewSwitch.mjs").Switch | null>;
/** Points the record at another review project, keeping every other field the record holds.
 * @param {string} projectPath @param {string} projectId @param {string} spaceId */
export function rebindRecord(projectPath: string, projectId: string, spaceId: string): Promise<void>;
/** Shares a project anew from the signed-in account: its record set aside, then `share` makes the new link, and the
 * feed in view follows to the new page.
 * @template T @param {string} projectPath @param {() => Promise<T>} share @returns {Promise<T>} */
export function shareAnew<T>(projectPath: string, share: () => Promise<T>): Promise<T>;
/** The link as the server holds it now; null until the first share finished.
 * @param {{ projectPath: string, client: ReviewClient }} request @returns {Promise<ReviewShare | null>} */
export function reviewStatus({ projectPath, client }: {
    projectPath: string;
    client: ReviewClient;
}): Promise<ReviewShare | null>;
/** @param {ReviewClient} client @param {string} id @param {ShareDTO} share
 * @param {import("./types/share.js").AccessMode} [audience] */
export function applyFirstAudience(client: ReviewClient, id: string, share: ShareDTO, audience?: import("./types/share.js").AccessMode): Promise<import("./types/reviewWire.js").ShareDTO>;
/** The one sentence a person reads for a failed call; the log keeps the status and reason. `fallback` names the
 * call when the reason has no sentence of its own.
 * @param {unknown} error @param {string} [fallback] */
export function reviewSentence(error: unknown, fallback?: string): string;
/** Locks each open binding involved in this removal before sending DELETE, including a move's source.
 * @param {string} projectId @param {ReviewClient} client @param {string[]} projectPaths */
export function removeReviewProject(projectId: string, client: ReviewClient, projectPaths: string[]): Promise<void>;
/** The owner workspace of an unfinished binding takes precedence over the active workspace.
 * @param {{client: ReviewClient, projectPath: string}} request @returns {Promise<ReviewSpace | null>} */
export function reviewDestination({ client, projectPath }: {
    client: ReviewClient;
    projectPath: string;
}): Promise<ReviewSpace | null>;
export function setReviewSite(now: string): void;
export function reviewRecordPath(projectPath: string): string;
export function setReviewFolderPolicy(policy: FolderPolicy | null): void;
export function reconnectReviewFolder(dir: string, ask: (id: string) => Promise<"connect" | "separate" | "cancel">): Promise<void>;
export function takenDown(share: ShareDTO): boolean;
export function listSpaces(client: ReviewClient): Promise<never[] | import("./types/reviewWire.js").SpaceDTO[]>;
export function ownerOf(reason: string): string | null;
export function oneAtATime<T>(projectPath: string, run: () => Promise<T>): Promise<T>;
export function reviewRecord(projectPath: string): Promise<ReviewRecord | null>;
export function reviewSwitchPath(projectPath: string): string;
export function onRebound(listener: (projectPath: string) => void): undefined;
export function setAsideReview(projectPath: string): Promise<void>;
export function readShare(client: ReviewClient, id: string, projectPath?: string): Promise<import("./types/reviewWire.js").ShareDTO>;
export function shareForReview({ projectPath, title, client, spaceId, audience, beforeOpen, confirmed, }: {
    projectPath: string;
    title: string;
    client: ReviewClient;
    spaceId?: string | null;
    audience?: import("./types/share.js").AccessMode | undefined;
    beforeOpen?: (projectId: string) => Promise<void>;
    confirmed?: string | null;
}): Promise<import("./types/share.js").ReviewShare>;
export function setReviewAccess({ projectPath, client, change }: {
    projectPath: string;
    client: ReviewClient;
    change: ReviewAccessChange;
}): Promise<ReviewShare>;
export function turnOffReviewLink({ projectPath, client }: {
    projectPath: string;
    client: ReviewClient;
}): Promise<ReviewShare>;
export function markReviewRemoved(projectPath: string, projectId: string): Promise<void>;
export function removeLocalReview(projectPath: string, projectId: string, client: ReviewClient): Promise<void>;
export type ReviewClient = import("./reviewClient.mjs").ReviewClient;
export type ShareDTO = import("./types/reviewWire.js").ShareDTO;
export type ProjectDTO = import("./types/reviewWire.js").ProjectDTO;
export type ReviewShare = import("./types/share.js").ReviewShare;
export type ReviewSpace = import("./types/share.js").ReviewSpace;
export type ReviewAccessChange = import("./types/share.js").ReviewAccessChange;
/**
 * Persist studioProjectId/spaceId before sending so a lost reply retries the same project and space; projectId after.
 * opened marks the first completed share; site/ownerEmail bind the record to its backend/account.
 */
export type ReviewRecord = {
    studioProjectId: string;
    spaceId: string | null;
    projectId: string | null;
    opened: boolean;
    site: string;
    ownerEmail: string | null;
    folderProof?: string;
    removed?: boolean;
    registration?: import("./types/reviewWire.js").RegisterProjectRequest | undefined;
};
export type SavedIdentity = {
    studioProjectId: string;
} & Partial<Pick<ReviewRecord, "spaceId" | "projectId" | "opened" | "removed">>;
export type FolderPolicy = {
    sign: (dir: string, record: ReviewRecord) => Promise<string>;
    verified: (dir: string, record: ReviewRecord) => Promise<boolean>;
};
