/** Resolve an older capture before starting an upload for the current files.
 * @param {SourceUpload & Pick<SourceRun, "manifest">} job @returns {Promise<import("./adapterTypes.js").SourceResult | null>} */
export function recoverSourceUpload(job: SourceUpload & Pick<SourceRun, "manifest">): Promise<import("./adapterTypes.js").SourceResult | null>;
/** Only published verification results can become share source; conflict_saved is preserved for explicit recovery.
 * @param {SourceRun} run @returns {Promise<import("./adapterTypes.js").SourceResult>} */
export function uploadSource(run: SourceRun): Promise<import("./adapterTypes.js").SourceResult>;
export type SourceRun = import("./adapterTypes.js").SourceRun;
export type SourceUpload = Pick<SourceRun, "binding" | "api" | "store">;
export type UploadReceipt = import("./types.js").UploadReceipt;
