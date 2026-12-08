/** Writes every needed file the in-flight record does not list as sent. @param {UploadJob} job */
export function uploadNeeded(job: UploadJob): Promise<void>;
/** The file's multipart upload can take no more parts (`hyperframes_composition_upload_file_not_writable`): this
 * upload cannot finish, so its owner must resolve it before a retry can begin a new one. */
export class NotWritable extends Error {
    constructor();
}
export type UploadJob = import("./types.js").UploadJob;
export type Signed = {
    url: string;
    headers: Record<string, string>;
    expiresAt: string;
};
export type Part = {
    number: number;
    sha256: string;
    start: number;
    length: number;
};
export type Bytes = {
    file: {
        path: string;
        full: string;
    };
    start: number;
    length: number;
    sha256: string;
};
export type FileGrant = import("./types.js").FileGrant;
export type GrantRequest = import("./types.js").GrantRequest;
export type InflightUpload = import("./types.js").InflightUpload;
