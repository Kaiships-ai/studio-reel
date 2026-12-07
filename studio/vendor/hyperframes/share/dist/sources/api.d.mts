/** @param {{ access: import("../signedInRequest.mjs").SignedInAccess, fetchImpl?: typeof fetch }} deps */
export function sourceApi({ access, fetchImpl }: {
    access: import("../signedInRequest.mjs").SignedInAccess;
    fetchImpl?: typeof fetch;
}): {
    /** @param {string} space */
    list: (space: string) => Promise<import("./types.js").Composition[]>;
    /** @param {string} space @param {string} composition */
    get: (space: string, composition: string) => Promise<import("./types.js").Composition>;
    /** @param {string} space */
    limits: (space: string) => Promise<{
        at: "read";
        syncAllowed: boolean;
        maxCompositions: number;
        compositions: number;
        push: import("./types.js").Limits;
    }>;
    /** @param {string} space @param {string} composition @param {string} title */
    create: (space: string, composition: string, title: string) => Promise<{
        created: boolean;
        id: string;
        spaceId: string;
        title: string;
        createdBy: string;
        latestSnapshotId: string | null;
        createdAt: string;
        updatedAt: string;
    }>;
    /** @param {string} space @param {string} composition @param {string} snapshot */
    snapshot: (space: string, composition: string, snapshot: string) => Promise<import("./types.js").Snapshot>;
    /** @param {string} space @param {string} composition @param {import("./types.js").BeginRequest} body */
    begin: (space: string, composition: string, body: import("./types.js").BeginRequest) => Promise<import("./types.js").BeginResult>;
    /** @param {string} space @param {string} composition @param {string} upload @param {import("./types.js").GrantRequest[]} files */
    uploadUrls: (space: string, composition: string, upload: string, files: import("./types.js").GrantRequest[]) => Promise<import("./types.js").FileGrant[]>;
    /** @param {string} space @param {string} composition @param {string} upload */
    status: (space: string, composition: string, upload: string) => Promise<import("./types.js").UploadReceipt>;
    /** @param {string} space @param {string} composition @param {string} upload */
    cancel: (space: string, composition: string, upload: string) => Promise<import("./types.js").UploadReceipt>;
    /** @param {string} space @param {string} composition @param {string} upload */
    submit: (space: string, composition: string, upload: string) => Promise<import("./types.js").UploadReceipt>;
};
export type SourceApi = Omit<ReturnType<typeof sourceApi>, "list" | "get">;
