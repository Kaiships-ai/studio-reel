import { P as ProjectHistory, f as HistoryTarget, g as HistoryWho } from '../projectHistory-CiT3Mvsj.js';
export { C as ClosedWindow, D as DEFAULT_HISTORY_ROOT, S as HISTORY_START, H as HistoryClosedError, a as HistoryEntry, b as HistoryEntrySide, c as HistoryFileChange, d as HistoryListItem, e as HistoryResult, h as HistoryWindow, M as MAX_WINDOW_IDLE_MS, i as ProjectHistoryOptions, j as ProjectHistoryView, U as UNDO_MODES, k as UndoMode, o as openProjectHistory, r as readProjectHistory } from '../projectHistory-CiT3Mvsj.js';

declare const REFUSAL_REASONS: readonly ["not_kept", "in_the_way", "starting_copy_saving", "removes_every_file"];
type RefusalReason = (typeof REFUSAL_REASONS)[number];
/** History said no and changed nothing: the person can act on `message`; `reason` is for code. */
declare class HistoryRefusedError extends Error {
    readonly reason: RefusalReason;
    constructor(reason: RefusalReason, message: string);
}

interface ReclaimedHistory {
    id: string;
    bytes: number;
}
interface ReclaimOptions {
    dryRun?: boolean;
    onError?: (error: unknown) => void;
    ids?: readonly string[];
}
/** Drops the media copies older versions left in every history no running process holds; the same rule as on open. */
declare function reclaimUncopiedBlobs(historyRoot: string, { dryRun, onError, ids }?: ReclaimOptions): Promise<ReclaimedHistory[]>;

declare const isUncopiedMedia: (path: string) => boolean;

declare class HistoryBusyError extends Error {
    readonly pid: number;
    readonly url?: string | undefined;
    constructor(pid: number, url?: string | undefined);
}

type InPlaceOutcome = "restored" | "mismatch" | "failed";
type InPlaceListener = (absPath: string, outcome: InPlaceOutcome) => void;
declare function onRestoredInPlace(listener: InPlaceListener): () => void;

declare const isHistoryId: (name: string) => boolean;
declare class HistoryIdError extends Error {
    constructor(message: string);
}

type Opened = Promise<ProjectHistory | null>;
/** A host's histories, one per project folder, opened on first use; a new project at the path gets its own. */
declare function historyCache(open: (projectDir: string) => Opened): {
    get: (projectDir: string) => Promise<ProjectHistory | null>;
    /** The history if one was opened, without opening it. */
    peek: (projectDir: string) => Opened | undefined;
    forget: (projectDir: string) => boolean;
    closeAll: () => Promise<(void | undefined)[]>;
};

/** A gone project's history stays this long after its last use, so a moved project reopened in time keeps it. */
declare const KEEP_GONE_PROJECT_HISTORY_MS: number;
declare const LOW_DISK_FREE_BYTES: number;
interface PruneOptions {
    now?: number;
    /** Reports what would go, with the same checks, and removes nothing. */
    dryRun?: boolean;
    /** Projects under this folder are scratch: their history goes as soon as they do. */
    tempDir?: string;
    freeBytes?: () => Promise<number | null>;
    /** One history that could not be checked or removed; the rest are still pruned. */
    onError?: (error: unknown) => void;
    /** Starts no further history after this long; the rest wait for the next run. */
    budgetMs?: number;
}
interface ProjectHistoryRecord {
    id: string;
    projectDir: string;
    lastUsedMs: number;
}
/** Every history whose project is still in the folder it was recorded for; reads only. */
declare function listProjectHistories(historyRoot: string): ProjectHistoryRecord[];
interface PrunedHistory {
    id: string;
    projectDir: string;
    bytes: number;
}
/** Removes the histories whose project is gone and that no live process holds. */
declare function pruneGoneProjectHistories(historyRoot: string, options?: PruneOptions): Promise<PrunedHistory[]>;

declare const GLOBAL_HISTORY_CAP_BYTES: number;
declare const GLOBAL_HISTORY_FREE_SHARE = 0.25;
interface GlobalCapOptions {
    now?: number;
    dryRun?: boolean;
    capBytes?: number;
    freeBytes?: () => Promise<number | null>;
    onError?: (error: unknown) => void;
    budgetMs?: number;
    stopped?: () => boolean;
}
interface TrimmedHistory {
    id: string;
    freedBytes: number;
    foldedEntries: number;
}
interface GlobalCapResult {
    totalBefore: number;
    totalAfter: number;
    capBytes: number;
    trimmed: TrimmedHistory[];
    finished: boolean;
}
/** Global history cap: never more than 10 GB or 25% of free disk, whichever is smaller. */
declare function computeGlobalHistoryCap(freeBytes: number | null): number;
/** Enforces the global history cap across `historyRoot` by folding oldest versions of stale projects first, never
 * dropping the newest version of any project and never touching projects opened today. */
declare function pruneHistoryToGlobalCap(historyRoot: string, { now, dryRun, capBytes: explicitCap, freeBytes, onError, budgetMs, stopped, }?: GlobalCapOptions): Promise<GlobalCapResult>;

interface PendingArtifactCleanup {
    path: string;
    hash: string;
    revision: string;
    id: string;
    kind: "checks" | "snapshots";
}

interface FileVersion {
    hash: string;
    content: string;
}
interface RevisionState {
    targets?: HistoryTarget[];
    actor: HistoryWho;
    label: string;
    startedAt: number;
    endedAt: number;
    undoes?: string;
    restoredTo?: string;
    files: Record<string, {
        before: string | null;
        after: string | null;
    }>;
}
interface ArtifactInput {
    kind: "check" | "snapshot";
    id: string;
    scope: string;
    report?: string;
    image?: string;
    time?: number;
    metadata?: Record<string, unknown>;
}
interface ArtifactRecord extends Omit<ArtifactInput, "kind"> {
    status?: "cleaned";
    cleanedAfterRender?: string;
    createdAt: number;
    contentHash: string;
    revision: string | null;
    inputFingerprint: string;
    inputScope: "local-project-files";
    attribution: "recorded-revision" | "unversioned" | "inputs-changed";
}
interface ArtifactCollection {
    latest: {
        revision: string | null;
        id: string;
    } | null;
    revisions: Record<string, ArtifactRecord[]>;
    unversioned: ArtifactRecord[];
}
interface RenderRecord {
    revision?: string | null;
    id: string;
    completedAt: number;
    output: string;
    status: "completed" | "completed_with_warnings";
}
interface VideoState {
    version: 1;
    historyId: string | null;
    currentRevision: string | null;
    pendingChanges: boolean;
    files: Record<string, FileVersion>;
    revisions: Record<string, RevisionState>;
    checks: ArtifactCollection;
    snapshots: ArtifactCollection;
    renders?: {
        latest: RenderRecord | null;
        retainedRevisions?: string[];
    };
    pendingArtifactCleanup?: PendingArtifactCleanup[];
}
interface ArtifactCapture {
    revision: string | null;
    fingerprint: string;
}
declare function beginArtifactCapture(projectDir: string): Promise<ArtifactCapture>;
declare function recordArtifact(projectDir: string, capture: ArtifactCapture, artifact: ArtifactInput): Promise<ArtifactRecord[]>;
declare function recordArtifacts(projectDir: string, capture: ArtifactCapture, artifactsToRecord: readonly ArtifactInput[]): Promise<ArtifactRecord[]>;
declare function forgetRecordedArtifacts(projectDir: string, paths: readonly string[]): Promise<void>;
declare function artifactDirectory(projectDir: string, kind: "checks" | "snapshots"): string;
declare function recordRenderSuccess(projectDir: string, output: string, status?: RenderRecord["status"], capture?: ArtifactCapture): Promise<RenderRecord>;
declare function finishSnapshotRun(projectDir: string, path: string): Promise<void>;

declare function registerRenderOutput(projectDir: string, output: string): Promise<void>;

/** Explicit outputs remain user evidence even when reusing a managed UUID folder. */
declare function retainSnapshotOutput(project: string, path: string): void;

export { type ArtifactCapture, type ArtifactInput, type ArtifactRecord, GLOBAL_HISTORY_CAP_BYTES, GLOBAL_HISTORY_FREE_SHARE, type GlobalCapOptions, type GlobalCapResult, HistoryBusyError, HistoryIdError, HistoryRefusedError, HistoryTarget, HistoryWho, type InPlaceOutcome, KEEP_GONE_PROJECT_HISTORY_MS, LOW_DISK_FREE_BYTES, ProjectHistory, type ProjectHistoryRecord, type PrunedHistory, REFUSAL_REASONS, type ReclaimedHistory, type RefusalReason, type RenderRecord, type TrimmedHistory, type VideoState, artifactDirectory, beginArtifactCapture, computeGlobalHistoryCap, finishSnapshotRun, forgetRecordedArtifacts, historyCache, isHistoryId, isUncopiedMedia, listProjectHistories, onRestoredInPlace, pruneGoneProjectHistories, pruneHistoryToGlobalCap, reclaimUncopiedBlobs, recordArtifact, recordArtifacts, recordRenderSuccess, registerRenderOutput, retainSnapshotOutput };
