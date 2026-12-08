/** The canonical bytes of a valid document. @param {ManifestDocument} document */
export function canonicalBytes(document: ManifestDocument): Buffer<ArrayBuffer>;
/** Validates a manifest document as the server does; throws ManifestInvalid. @param {unknown} raw
 * @param {boolean} [stored] @returns {Manifest} */
export function parseManifest(raw: unknown, stored?: boolean): Manifest;
/** Stored manifest bytes, which must already be canonical so their hash is the snapshot's manifest_sha256.
 * @param {Uint8Array} body @returns {Manifest} */
export function parseCanonicalManifest(body: Uint8Array): Manifest;
/** Confirmed requests are reconciled by ID; only an unconfirmed Begin can need its manifest again.
 * @param {{manifest?: unknown, manifestSha256?: unknown, uploadId?: unknown, snapshotId?: unknown}} saved
 * @returns {{uploadId: string} | {manifest: Manifest} | null} */
export function readUploadIntent(saved: {
    manifest?: unknown;
    manifestSha256?: unknown;
    uploadId?: unknown;
    snapshotId?: unknown;
}): {
    uploadId: string;
} | {
    manifest: Manifest;
} | null;
export const ENTRYPOINT: "index.html";
/** @typedef {import("./types.js").ManifestFile} ManifestFile @typedef {import("./types.js").Violation} Violation
 * @typedef {import("./types.js").ManifestDocument} ManifestDocument @typedef {import("./types.js").Manifest} Manifest */
/** @typedef {import("./pathPolicy.mjs").PathMode} PathMode
 * @typedef {{mode: PathMode, pathErrors: Violation[]}} Validation */
/** Why a manifest was refused; `code` is the first violation's, in the server's order. */
export class ManifestInvalid extends Error {
    /** @param {Violation[]} violations */
    constructor(violations: Violation[]);
    violations: import("./types.js").Violation[];
    code: string;
}
export function parseStoredManifest(raw: unknown): Manifest;
export function localBaseDigest(raw: unknown): string;
export type ManifestFile = import("./types.js").ManifestFile;
export type Violation = import("./types.js").Violation;
export type ManifestDocument = import("./types.js").ManifestDocument;
export type Manifest = import("./types.js").Manifest;
export type PathMode = import("./pathPolicy.mjs").PathMode;
export type Validation = {
    mode: PathMode;
    pathErrors: Violation[];
};
