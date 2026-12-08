/** @param {(what: string, method: string, route: string, body?: unknown) => Promise<any>} tokenCall */
export function shareOpenCalls(tokenCall: (what: string, method: string, route: string, body?: unknown) => Promise<any>): {
    /** C1, for the requested version or the latest. @param {string} token @param {string | null} versionId
     * @returns {Promise<import("./types/shareOpen.js").OpenSummaryDTO>} */
    openSummary: (token: string, versionId: string | null) => Promise<import("./types/shareOpen.js").OpenSummaryDTO>;
    /** C2: the snapshot's manifest and the first signed URLs (at most 500 files).
     * @param {string} token @param {string} versionId @returns {Promise<import("./types/shareOpen.js").VersionFilesDTO>} */
    versionFiles: (token: string, versionId: string) => Promise<import("./types/shareOpen.js").VersionFilesDTO>;
    /** C2's refresh: URLs for `sha256s` (at most 500) of the same snapshot, by the token the last answer carried.
     * @param {string} token @param {string} versionId @param {string} continuation @param {string[]} sha256s
     * @returns {Promise<import("./types/shareOpen.js").FileUrlsDTO>} */
    fileUrls: (token: string, versionId: string, continuation: string, sha256s: string[]) => Promise<import("./types/shareOpen.js").FileUrlsDTO>;
    /** C3: a copy finished; the same handoff again is the same copy. The server answers 204 with no body.
     * @param {string} token @param {string} versionId @param {string | null} handoffId @returns {Promise<null>} */
    logCopy: (token: string, versionId: string, handoffId: string | null) => Promise<null>;
};
