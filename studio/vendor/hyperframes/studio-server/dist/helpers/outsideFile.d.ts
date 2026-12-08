import { S as StudioApiAdapter } from '../types-BtWpdcXb.js';
import '@hyperframes/core';
import 'sharp';
import '@hyperframes/parsers';
import '@hyperframes/core/compiler';
import '../projectHistory-CiT3Mvsj.js';

declare const VIDEO_EXTS: Set<string>;
declare const AUDIO_EXTS: Set<string>;
declare const CONVERTIBLE_IMAGE_EXTS: Set<string>;
declare const MEDIA_INPUT_ARGS: readonly string[];
declare function mediaInputArgs(input: string): readonly string[];
declare function startsAsMediaPlaylist(head: Buffer): boolean;

/** What an upload copies from outside the project: the same types without scripts. */
declare const UPLOADED_OUTSIDE_FILE_EXTENSIONS: ReadonlySet<string>;
declare const isCopiedOutsideFileType: (absPath: string) => boolean;
declare const isUploadedOutsideFileType: (absPath: string) => boolean;
declare function isEnvOrGitPath(path: string): boolean;
/** An existing file outside the project that publish leaves out: env files, Git data, hidden, system and app-data folders. */
declare const isPrivateOutsideFile: (projectDir: string, absPath: string) => boolean;
declare const linksOutside: (projectDir: string, filePath: string) => boolean;
interface OutsideFilePolicy {
    includeScripts?: boolean;
}
declare function outsideLinkRefusal(projectDir: string, path: string, policy?: OutsideFilePolicy): LeftOutReason | null;
/** `blocklisted`: a private location; `received`: reached from an imported file; `file_type`: not a type uploads copy; `network_share`: on another computer; `script`: a script a local render was not told to run; `not_approved`: the person has not approved uploading it. */
type LeftOutReason = "blocklisted" | "received" | "file_type" | "private" | "network_share" | "script" | "not_approved" | "unreadable";
declare const INCLUDE_OUTSIDE_FILES_HINT = "Pass --include-outside-files to upload it.";
declare function leftOutWarning(file: string, reference: string, reason: LeftOutReason, from?: "upload" | "render"): string;
declare function servesProjectPath(adapter: Pick<StudioApiAdapter, "outsideAssetsAllowed">, projectDir: string, path: string): Promise<boolean>;

export { AUDIO_EXTS, CONVERTIBLE_IMAGE_EXTS, INCLUDE_OUTSIDE_FILES_HINT, type LeftOutReason, MEDIA_INPUT_ARGS, type OutsideFilePolicy, UPLOADED_OUTSIDE_FILE_EXTENSIONS, VIDEO_EXTS, isCopiedOutsideFileType, isEnvOrGitPath, isPrivateOutsideFile, isUploadedOutsideFileType, leftOutWarning, linksOutside, mediaInputArgs, outsideLinkRefusal, servesProjectPath, startsAsMediaPlaylist };
