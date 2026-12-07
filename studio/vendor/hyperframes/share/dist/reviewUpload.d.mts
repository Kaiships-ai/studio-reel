/** The checksum the export route takes: the SHA-256 digest as padded base64, never hex.
 * @param {string} file @returns {Promise<string>} */
export function fileSha256Base64(file: string): Promise<string>;
/** @typedef {"sent" | "expired" | "refused" | "offline"} PutOutcome */
/** @param {string} url */
export function trustedUploadUrl(url: string): URL | null;
/** Streams the file to the signed URL through main's fetch (the app's proxy), the server's headers as given plus
 * the length, and no bearer. Nothing sent or answered for `stallMs` ends it as offline, never "Uploading" forever.
 * @param {{ put_url: string, headers: Record<string, string> }} upload @param {string} file @param {number} size
 * @param {(sent: number) => void} onSent @param {{ stallMs?: number, fetchImpl?: typeof fetch }} [options] */
export function putFile(upload: {
    put_url: string;
    headers: Record<string, string>;
}, file: string, size: number, onSent: (sent: number) => void, { stallMs, fetchImpl }?: {
    stallMs?: number;
    fetchImpl?: typeof fetch;
}): Promise<PutOutcome>;
export type PutOutcome = "sent" | "expired" | "refused" | "offline";
