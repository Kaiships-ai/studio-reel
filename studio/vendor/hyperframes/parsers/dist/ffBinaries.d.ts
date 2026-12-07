import { Readable } from 'node:stream';
export { assertLiteralMediaInput } from './literalMediaInput.js';

/** Whether a program in `dir` may be run without the person naming it. */
declare function isTrustedDirectory(dir: string): boolean;
/** Whether `file` is an absolute path in a folder {@link isTrustedDirectory} accepts. */
declare function isTrustedExecutablePath(file: string): boolean;
/** PATH entries as the program search reads them: Windows allows quotes, shells expand a leading `~`. */
declare function pathEntries(pathValue: string, platform?: NodeJS.Platform): string[];
/** The PATH folders a helper program may come from, in PATH order. Windows always keeps its system folders. */
declare function trustedPathDirs(pathValue?: string, platform?: NodeJS.Platform, env?: NodeJS.ProcessEnv): string[];
/** The program `name` in `dir`, trying the Windows program extensions there. */
declare function executableIn(dir: string, name: string): string | undefined;
declare function findTrustedExecutable(name: string): string | undefined;

declare const FFMPEG_PATH_ENV = "HYPERFRAMES_FFMPEG_PATH";
declare const FFPROBE_PATH_ENV = "HYPERFRAMES_FFPROBE_PATH";
type FfBinaryName = "ffmpeg" | "ffprobe";
declare function isX86OnlyMachO(file: string): boolean;
/** The first x86_64-only `name` binary skipped on this Mac, for naming in the "not found" hint. */
declare function getSkippedX86Binary(name: FfBinaryName): string | undefined;
interface FindFfBinaryOptions {
    /**
     * How to treat an env override that points at a missing file: `true`
     * reports the binary as not found (callers that surface an install hint or
     * skip probing), `false`/unset returns the configured path as-is (callers
     * that validate the override separately and want spawn errors to name the
     * path the user configured).
     */
    configuredMustExist?: boolean;
}
/**
 * Resolve an FFmpeg-family binary: env override first, then a native
 * in-process PATH scan, then well-known Unix install dirs,
 * then an `@ffmpeg-installer`/`@ffprobe-installer` package installed next to HyperFrames.
 * Discovery never returns a file in the working directory (see trustedExecutable.ts).
 * A found binary is cached for the process lifetime; a miss only for a few
 * seconds, so a long-running server sees an install made after it started. The env
 * override is re-read on every call.
 */
declare function findFfBinary(name: FfBinaryName, options?: FindFfBinaryOptions): string | undefined;
/** {@link findFfBinary}, or an ENOENT error naming the override. Never the bare name for the OS to look up. */
declare function requireFfBinary(name: FfBinaryName): string;
/** Test hook: drop cached system lookups so resolution can be re-exercised. */
declare function clearFfBinaryLookupCache(): void;
/** One `file` entry per path; a path holding what ends a list line (LF, CR, NUL) is refused. */
declare function concatListText(entries: readonly (string | {
    path: string;
    durationSeconds: number;
})[], options?: {
    videoContainersOnly?: boolean;
}): string;
/**
 * Concat input for a list HyperFrames wrote: entries open only as local mov, matroska or concat
 * files (an ffconcat entry is followed in safe mode), and `-xerror` fails at a refused entry.
 */
declare function concatListInputArgs(concatListPath: string): string[];
/** What a render service lets a media input open: containers that name no other file. */
declare const SELF_CONTAINED_FORMATS = "mov,matroska,mxf,avi,mpeg,mpegts,mpegvideo,flv,asf,ogg,wav,mp3,aac,flac,aiff,caf,w64,wv,au,ac3,gif,image2,png_pipe,jpeg_pipe,webp_pipe,bmp_pipe,tiff_pipe";
/** Tests feed a `-demuxers` listing so none spawns a binary; no argument forgets it. */
declare function _setDemuxerListingForTests(listing?: string): void;
/** Empty folder ffmpeg runs from, so a name it opens as written finds no project file. Callers pass absolute paths. */
declare function ffmpegWorkingDir(): string;
/** Runs `work` with ffmpeg spawned from {@link ffmpegWorkingDir}; every path it hands ffmpeg must be absolute. */
declare const fromEmptyFolder: <T>(work: () => T) => T;
declare const ffmpegCwd: () => string | undefined;
declare function localContainerInputArgs(container: "mov" | "matroska" | undefined): string[];

/** The `-format_whitelist` pair for `input` (no playlists unless `playlists: true`); callers read it by position. */
declare function mediaInputFormatArgs(listingBinary: string, input: string, { playlists }?: {
    playlists?: boolean;
}): string[];
declare function mediaInputArgs(listingBinary: string, input: string, options?: {
    playlists?: boolean;
}): string[];
/** Hears the furthest output time, in seconds, that ffmpeg's `-progress pipe:1` lines on `stream` report. */
declare function followFfmpegProgress(stream: Readable, onSeconds: (seconds: number) => void): void;

export { FFMPEG_PATH_ENV, FFPROBE_PATH_ENV, type FfBinaryName, type FindFfBinaryOptions, SELF_CONTAINED_FORMATS, _setDemuxerListingForTests, clearFfBinaryLookupCache, concatListInputArgs, concatListText, executableIn, ffmpegCwd, ffmpegWorkingDir, findFfBinary, findTrustedExecutable, followFfmpegProgress, fromEmptyFolder, getSkippedX86Binary, isTrustedDirectory, isTrustedExecutablePath, isX86OnlyMachO, localContainerInputArgs, mediaInputArgs, mediaInputFormatArgs, pathEntries, requireFfBinary, trustedPathDirs };
