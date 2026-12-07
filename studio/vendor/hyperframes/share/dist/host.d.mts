export function bindShareHost(part: Partial<ShareHost>): undefined;
/** @type {ShareHost["normalize"]} */
export const normalize: ShareHost["normalize"];
/** @type {ShareHost["assertOpenProject"]} */
export const assertOpenProject: ShareHost["assertOpenProject"];
/** @type {ShareHost["resolveOpenProjectByPath"]} */
export const resolveOpenProjectByPath: ShareHost["resolveOpenProjectByPath"];
/** @type {ShareHost["listOpenProjects"]} */
export const listOpenProjects: ShareHost["listOpenProjects"];
/** @type {ShareHost["homeName"]} */
export const homeName: ShareHost["homeName"];
/** @type {ShareHost["uploadWithProgress"]} */
export const uploadWithProgress: ShareHost["uploadWithProgress"];
/** @type {ShareHost["signedInRequest"]} */
export const signedInRequest: ShareHost["signedInRequest"];
/** @type {ShareHost["latestExportFile"]} */
export const latestExportFile: ShareHost["latestExportFile"];
export function reviewUploadOrigins(): readonly string[];
/** @type {ShareHost["projectFingerprint"]} */
export const projectFingerprint: ShareHost["projectFingerprint"];
/** @type {ShareHost["ffBinary"]} */
export const ffBinary: ShareHost["ffBinary"];
export function journalKey(): Uint8Array<ArrayBufferLike> | null;
export function channelSite(): string;
export function signinSites(): string[];
export function runFile(file: string, args: string[]): import("node:child_process").PromiseWithChild<{
    stdout: string;
    stderr: string;
}>;
export type ShareHost = import("./hosts.js").ShareHost;
