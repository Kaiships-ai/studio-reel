import {
  PROXY_STILL_EXTENSION,
  PROXY_VARIANT_CONFIG,
  contentCopyKey,
  contentIndexPath,
  copyCheckedSource,
  fastCopyKey,
  fastIndexPath,
  ffmpegHasHdrFilters,
  readCopyIndex,
  sourceSizeBytes,
  sourceVersion,
  writeCopyIndex
} from "./chunk-R675MLFC.js";
import {
  probeFirstFrameColour,
  probeMediaMetadata
} from "./chunk-UJIVQM44.js";
import {
  NOT_MEDIA,
  mediaInputArgs
} from "./chunk-5HYFRU4A.js";
import {
  isLinkFreeWithinProject,
  isProjectCacheFile,
  isProjectCacheFileAsync,
  mkdirWithinProject,
  realProjectRootAsync,
  realpathOff
} from "./chunk-R6DRVCJT.js";

// src/helpers/proxyTranscoder.ts
import { spawn } from "child_process";
import { createHash, createHmac, randomBytes, randomUUID } from "crypto";
import { rm as rm2, stat as statAsync, utimes, writeFile } from "fs/promises";
import os, { availableParallelism, totalmem } from "os";
import {
  basename as basename2,
  dirname as dirname3,
  extname as extname2,
  isAbsolute,
  join as join3,
  parse,
  relative,
  resolve,
  sep
} from "path";
import { hdrToSdrToneMapFilter } from "@hyperframes/core";
import { previewToken } from "@hyperframes/core/preview-proof";
import { renameWithRetryAsync } from "@hyperframes/core/rename-retry";
import {
  concatListInputArgs,
  concatListText,
  findFfBinary,
  followFfmpegProgress,
  localContainerInputArgs
} from "@hyperframes/parsers/ff-binaries";
import { alphaDecoderFor } from "@hyperframes/parsers/media-alpha";

// src/helpers/proxyCache.ts
import { existsSync, readdirSync as readdirSync2, statSync, unlinkSync } from "fs";
import { dirname as dirname2, extname, join as join2 } from "path";

// src/helpers/proxyLock.ts
import { readdirSync, readFileSync } from "fs";
import { open, readdir, readFile, rm, stat } from "fs/promises";
import { basename, dirname, join } from "path";
var POLL_MS = 500;
var UNREADABLE_LOCK_MS = 1e4;
function lockPathFor(cachePath) {
  return join(dirname(cachePath), `.lock-${basename(cachePath)}`);
}
function holdsACopyLock(cacheDir, pid) {
  const lockedBy = (name) => {
    try {
      return Number(readFileSync(join(cacheDir, name), "utf8"));
    } catch {
      return Number.NaN;
    }
  };
  return processIsAlive(pid) && readdirSync(cacheDir).some((name) => name.startsWith(".lock-") && lockedBy(name) === pid);
}
var CopyLockStalledError = class extends Error {
  constructor(copy, stallMs) {
    super(
      `another process holds the copy of ${copy} and has made no progress for ${Math.round(stallMs / 1e3)}s`
    );
    this.name = "CopyLockStalledError";
  }
};
function changedNoLaterThanFirstSeen(sightings, file, mtimeMs) {
  const earlier = sightings.get(file);
  const seenAt = earlier?.mtimeMs === mtimeMs ? earlier.seenAt : Date.now();
  sightings.set(file, { mtimeMs, seenAt });
  return Math.min(mtimeMs, seenAt);
}
async function lastActivityMs(cachePath, lockPath, unguessablePieceName, sightings) {
  const name = basename(cachePath);
  const isPiece = (file) => unguessablePieceName !== void 0 && (file.startsWith(unguessablePieceName) || file.startsWith(".tmp-") && file.includes(`-${unguessablePieceName}`));
  const mine = (file) => file === basename(lockPath) || file.startsWith(".tmp-") && file.endsWith(`-${name}`) || isPiece(file);
  let newest = 0;
  for (const file of await readdir(dirname(cachePath))) {
    if (!mine(file)) continue;
    const changed = (await stat(join(dirname(cachePath), file)).catch(() => void 0))?.mtimeMs;
    newest = Math.max(newest, changedNoLaterThanFirstSeen(sightings, file, changed ?? 0));
  }
  return newest;
}
async function ownerIsAlive(lockPath) {
  try {
    const pid = Number(await readFile(lockPath, "utf8"));
    if (!Number.isInteger(pid) || pid <= 0) {
      return Date.now() - (await stat(lockPath)).mtimeMs < UNREADABLE_LOCK_MS;
    }
    return processIsAlive(pid);
  } catch {
    return false;
  }
}
function processIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}
function pause(ms, signal) {
  return new Promise((resolve2, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve2();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
async function acquireCopyLock(cachePath, copyMade, signal, stallMs, unguessablePieceName) {
  const lockPath = lockPathFor(cachePath);
  const sightings = /* @__PURE__ */ new Map();
  for (; ; ) {
    signal.throwIfAborted();
    if (copyMade(cachePath)) return null;
    try {
      const lock = await open(lockPath, "wx");
      try {
        await lock.writeFile(String(process.pid));
      } finally {
        await lock.close();
      }
      if (!copyMade(cachePath)) return () => rm(lockPath, { force: true });
      await rm(lockPath, { force: true });
      return null;
    } catch (err) {
      if (err.code !== "EEXIST") throw err;
    }
    if (!await ownerIsAlive(lockPath)) await rm(lockPath, { force: true });
    else if (Date.now() - await lastActivityMs(cachePath, lockPath, unguessablePieceName, sightings) > stallMs)
      throw new CopyLockStalledError(basename(cachePath), stallMs);
    else await pause(POLL_MS, signal);
  }
}

// src/helpers/proxyCache.ts
var DEFAULT_MAX_BYTES = 10 * 1024 * 1024 * 1024;
var DEFAULT_STALE_TEMP_MS = 60 * 60 * 1e3;
var DEFAULT_MIN_SWEEP_INTERVAL_MS = 5 * 60 * 1e3;
var PROXY_EXTENSIONS = /* @__PURE__ */ new Set([
  ...Object.values(PROXY_VARIANT_CONFIG).map(({ extension }) => extension),
  PROXY_STILL_EXTENSION
]);
var TRANSCODER_PROXY_NAME = /^[0-9a-f]{64}\.\w+$/;
var TRANSCODER_TEMP_NAME = /^\.tmp-[0-9a-f-]{36}-(?:\.part-[0-9a-f]{64}-(?:[0-9a-f]{32}-)?\d+|[0-9a-f]{64})\.\w+$/;
var TRANSCODER_PIECE_NAME = /^\.part-([0-9a-f]{64})-([0-9a-f]{32}-)?\d+(\.\w+)$/;
var STAGED_INPUT_NAME = /^\.in-([1-9]\d*)-[0-9a-f-]{36}-[0-9a-f]{64}(?:\..*)?$/;
var STALE_PIECE_MS = 60 * 60 * 1e3;
var lastSweepAt = /* @__PURE__ */ new Map();
function positiveEnvNumber(name, fallback) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
function proxyCacheCleanupDefaults() {
  return {
    maxBytes: positiveEnvNumber("HYPERFRAMES_PROXY_CACHE_MAX_BYTES", DEFAULT_MAX_BYTES),
    maxIdleMs: positiveEnvNumber("HYPERFRAMES_PROXY_CACHE_MAX_IDLE_DAYS", 30) * 24 * 60 * 60 * 1e3,
    staleTempMs: positiveEnvNumber("HYPERFRAMES_PROXY_CACHE_STALE_TEMP_MS", DEFAULT_STALE_TEMP_MS),
    minSweepIntervalMs: positiveEnvNumber(
      "HYPERFRAMES_PROXY_CACHE_SWEEP_INTERVAL_MS",
      DEFAULT_MIN_SWEEP_INTERVAL_MS
    )
  };
}
function shouldSkipSweep(cacheDir, now, minSweepIntervalMs) {
  const previousSweep = lastSweepAt.get(cacheDir);
  if (previousSweep !== void 0 && now - previousSweep < minSweepIntervalMs) return true;
  lastSweepAt.set(cacheDir, now);
  return false;
}
function isLeftoverName(name) {
  return [TRANSCODER_TEMP_NAME, TRANSCODER_PIECE_NAME, STAGED_INPUT_NAME].some(
    (leftover) => leftover.test(name)
  );
}
function leftoverIsDead(cacheDir, name, modifiedAt, protectedPaths, now, staleTempMs) {
  const staged = STAGED_INPUT_NAME.exec(name);
  if (staged && now - modifiedAt >= staleTempMs) {
    const owner = Number(staged[1]);
    if (owner === process.pid ? protectedPaths.has(join2(cacheDir, name)) : processIsAlive(owner))
      return false;
    return !holdsACopyLock(cacheDir, owner);
  }
  const piece = TRANSCODER_PIECE_NAME.exec(name);
  if (!piece) return now - modifiedAt >= staleTempMs;
  const taggedForThisVersion = piece[2] !== void 0;
  const copyIsRunning = taggedForThisVersion && protectedPaths.has(join2(cacheDir, `${piece[1]}${piece[3]}`));
  const ageEvenIfFutureDated = Math.abs(now - modifiedAt);
  return !copyIsRunning && ageEvenIfFutureDated >= STALE_PIECE_MS;
}
function readCacheInventory(cacheDir, protectedPaths, now, staleTempMs) {
  const entries = [];
  const staleTemps = [];
  for (const dirent of readdirSync2(cacheDir, { withFileTypes: true })) {
    if (!dirent.isFile()) continue;
    const path = join2(cacheDir, dirent.name);
    const stat2 = statSync(path);
    const entry = {
      path,
      size: stat2.size,
      modifiedAt: stat2.mtimeMs,
      protected: protectedPaths.has(path)
    };
    if (isLeftoverName(dirent.name)) {
      if (leftoverIsDead(cacheDir, dirent.name, stat2.mtimeMs, protectedPaths, now, staleTempMs)) {
        staleTemps.push(entry);
      }
    } else if (TRANSCODER_PROXY_NAME.test(dirent.name) && PROXY_EXTENSIONS.has(extname(dirent.name))) {
      entries.push(entry);
    }
  }
  const oldestFirst = (a, b) => a.modifiedAt - b.modifiedAt || a.path.localeCompare(b.path);
  entries.sort(oldestFirst);
  staleTemps.sort(oldestFirst);
  return { entries, staleTemps };
}
function evictCacheEntries(entries, staleTemps, now, maxIdleMs, maxBytes, dryRun) {
  const bytesBefore = entries.reduce((total, entry) => total + entry.size, 0);
  let bytesAfter = bytesBefore;
  const removed = [];
  const remove = (entry, countsTowardBudget) => {
    if (!dryRun) unlinkSync(entry.path);
    removed.push(entry.path);
    if (countsTowardBudget) bytesAfter -= entry.size;
  };
  for (const entry of staleTemps) remove(entry, false);
  const kept = [];
  for (const entry of entries) {
    if (!entry.protected && now - entry.modifiedAt >= maxIdleMs) remove(entry, true);
    else kept.push(entry);
  }
  for (const entry of kept) {
    if (bytesAfter <= maxBytes) break;
    if (!entry.protected && existsSync(entry.path)) remove(entry, true);
  }
  return { removed, bytesBefore, bytesAfter };
}
function cleanupProxyCache(cacheDir, options = {}) {
  const defaults = proxyCacheCleanupDefaults();
  const now = options.now ?? Date.now();
  const minSweepIntervalMs = options.minSweepIntervalMs ?? defaults.minSweepIntervalMs;
  if (shouldSkipSweep(cacheDir, now, minSweepIntervalMs)) {
    return { removed: [], bytesBefore: 0, bytesAfter: 0, skipped: true };
  }
  if (!existsSync(cacheDir) || !isLinkFreeWithinProject(dirname2(cacheDir), cacheDir)) {
    return { removed: [], bytesBefore: 0, bytesAfter: 0, skipped: false };
  }
  const maxBytes = options.maxBytes ?? defaults.maxBytes;
  const maxIdleMs = options.maxIdleMs ?? defaults.maxIdleMs;
  const staleTempMs = options.staleTempMs ?? defaults.staleTempMs;
  const protectedPaths = options.protectedPaths ?? /* @__PURE__ */ new Set();
  const { entries, staleTemps } = readCacheInventory(cacheDir, protectedPaths, now, staleTempMs);
  return {
    ...evictCacheEntries(entries, staleTemps, now, maxIdleMs, maxBytes, options.dryRun ?? false),
    skipped: false
  };
}

// src/helpers/proxyTranscoder.ts
var PROXY_PARAMS_VERSION = "v8";
var STILL_ENCODING = "jpeg-matrix";
var CACHE_DIR_NAME = ".transcode-cache";
function boundedEnvInteger(name, fallback, min, max) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}
var MAX_CONCURRENT_TRANSCODES = boundedEnvInteger("HYPERFRAMES_PROXY_MAX_CONCURRENCY", 2, 1, 16);
var FOREGROUND_NICENESS = os.constants.priority.PRIORITY_BELOW_NORMAL;
var BACKGROUND_NICENESS = os.constants.priority.PRIORITY_LOW;
var PLAYBACK_THROTTLE_MS = 3e3;
var MAX_QUEUED_TRANSCODES = boundedEnvInteger("HYPERFRAMES_PROXY_MAX_QUEUE", 8, 0, 256);
var STDERR_TAIL_MAX_CHARS = 4e3;
var TRANSCODE_STALL_MS = boundedEnvInteger(
  "HYPERFRAMES_PROXY_STALL_MS",
  3 * 60 * 1e3,
  1e4,
  60 * 60 * 1e3
);
var PROXY_CHUNK_SECONDS = 15;
var CHUNK_PREFIX = ".part-";
var UNSIGNED_PIECE_SECRET = randomBytes(32).toString("hex");
var warnedNoPieceToken = false;
function pieceSecret() {
  const token = previewToken();
  if (token) return token;
  if (!warnedNoPieceToken) {
    warnedNoPieceToken = true;
    console.warn(
      "[media-proxy] no preview token could be read, so a stopped copy restarts from its first piece after Studio restarts"
    );
  }
  return UNSIGNED_PIECE_SECRET;
}
function unguessablePiecePrefix(cacheDir, stem) {
  const tag = createHmac("sha256", pieceSecret()).update(`proxy-picture-piece
${stem}`).digest("hex").slice(0, 32);
  return join3(cacheDir, `${CHUNK_PREFIX}${stem}-${tag}-`);
}
var CONCAT_TIMEOUT_MS = 2 * 60 * 1e3;
var JOIN_FROM_CACHE_FOLDER = process.platform !== "win32";
var FAILURE_CACHE_TTL_MS = 60 * 1e3;
var PROXY_PENDING_RETRY_AFTER_SECONDS = 2;
var ENVIRONMENT_FAILURE_TTL_MS = 5 * PROXY_PENDING_RETRY_AFTER_SECONDS * 1e3;
var MAX_FAILURE_CACHE_ENTRIES = 128;
var DEFAULT_PROXY_WAIT_TIMEOUT_MS = 2 * 60 * 1e3;
var UNTOUCHED_TEMP_IS_DEAD_MS = 10 * 60 * 1e3;
var ProxyTranscodeError = class extends Error {
  exitCode;
  stderrTail;
  constructor(message, exitCode, stderrTail) {
    super(message);
    this.name = "ProxyTranscodeError";
    this.exitCode = exitCode;
    this.stderrTail = stderrTail;
  }
};
var FfmpegUnavailableError = class extends ProxyTranscodeError {
  constructor(message = "ffmpeg binary not found", stderrTail = "") {
    super(message, null, stderrTail);
    this.name = "FfmpegUnavailableError";
  }
};
var FfmpegMissingFilterError = class extends ProxyTranscodeError {
  constructor() {
    super(
      "HDR proxying requires ffmpeg zscale/tonemap filters (libzimg); install an ffmpeg build with libzimg support",
      null,
      ""
    );
    this.name = "FfmpegMissingFilterError";
  }
};
var ProxyCapacityError = class extends ProxyTranscodeError {
  constructor() {
    super("media proxy queue is full; retry shortly", null, "");
    this.name = "ProxyCapacityError";
  }
};
var StillPastEndError = class extends ProxyTranscodeError {
  constructor() {
    super("media still is past the end of the source", null, "");
    this.name = "StillPastEndError";
  }
};
var ProxySourceOutsideProjectError = class extends ProxyTranscodeError {
  constructor() {
    super("media proxy source must be addressed through the project", null, "");
    this.name = "ProxySourceOutsideProjectError";
  }
};
var ProxyWaitTimeoutError = class extends ProxyTranscodeError {
  constructor(timeoutMs) {
    super(`media proxy did not become ready within ${timeoutMs}ms`, null, "");
    this.name = "ProxyWaitTimeoutError";
  }
};
async function waitForProxy(promise, timeoutMs = DEFAULT_PROXY_WAIT_TIMEOUT_MS) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new ProxyWaitTimeoutError(timeoutMs)), timeoutMs);
        timer.unref();
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
async function canonicalizeProxySource(projectDir, absoluteSourcePath) {
  const requestedProjectDir = resolve(projectDir);
  const requestedSourcePath = resolve(absoluteSourcePath);
  const requestedRelativePath = relative(requestedProjectDir, requestedSourcePath);
  if (requestedRelativePath === ".." || requestedRelativePath.startsWith(`..${sep}`) || isAbsolute(requestedRelativePath)) {
    throw new ProxySourceOutsideProjectError();
  }
  const [real, sourcePath] = await Promise.all([
    realProjectRootAsync(projectDir),
    realpathOff(absoluteSourcePath)
  ]);
  return { projectDir: real, sourcePath };
}
async function getCanonicalProxyCachePath(source, checked, variant, box, limitSeconds) {
  const key = fastCopyKey(
    source.sourcePath,
    checked,
    PROXY_PARAMS_VERSION,
    keyVariant(variant, limitSeconds),
    box
  );
  const made = join3(
    source.projectDir,
    CACHE_DIR_NAME,
    `${key}${PROXY_VARIANT_CONFIG[variant].extension}`
  );
  return await isProjectCacheFileAsync(source.projectDir, made) ? made : await readCopyIndex(source.projectDir, fastIndexPath(made)) ?? made;
}
async function getProxyCachePath(projectDir, absoluteSourcePath, variant = "h264", box, limitSeconds) {
  const source = await canonicalizeProxySource(projectDir, absoluteSourcePath);
  return getCanonicalProxyCachePath(
    source,
    await sameVersion(source.sourcePath),
    variant,
    box,
    limitSeconds
  );
}
function copiedSeconds(duration, limitSeconds) {
  return limitSeconds === void 0 ? duration : Math.min(limitSeconds, duration ?? limitSeconds);
}
function lengthArgs(seconds) {
  return seconds === void 0 ? [] : ["-t", String(seconds)];
}
function keyVariant(variant, limitSeconds) {
  return limitSeconds === void 0 ? variant : `${variant}@${limitSeconds}s`;
}
async function proxyWindowSeconds(absoluteSourcePath, neededSeconds) {
  const { durationSeconds } = await probeMediaMetadata(absoluteSourcePath);
  const window = Math.ceil((neededSeconds + 1) / PROXY_CHUNK_SECONDS) * PROXY_CHUNK_SECONDS;
  return durationSeconds && window + PROXY_CHUNK_SECONDS <= durationSeconds ? window : void 0;
}
function reportProgress(job, progress) {
  job.lastProgress = progress;
  for (const listener of job.progress) listener(progress);
}
var ProxyDroppedError = class extends ProxyTranscodeError {
  constructor(message = "media proxy copy dropped: every caller left") {
    super(message, null, "");
    this.name = "ProxyDroppedError";
  }
};
var sourceChanged = () => new ProxyDroppedError("media changed while it was copied");
async function sameVersion(sourcePath, expected) {
  const version = sourceVersion(await statAsync(sourcePath, { bigint: true }));
  if (expected && version !== expected) throw sourceChanged();
  return version;
}
var activeTranscodes = 0;
var activePriority = 0;
var playbackActiveUntil = 0;
var playbackResumeTimer;
var waitQueue = [];
var isPlaybackActive = () => Date.now() < playbackActiveUntil;
function notePlaybackActive() {
  playbackActiveUntil = Date.now() + PLAYBACK_THROTTLE_MS;
  clearTimeout(playbackResumeTimer);
  playbackResumeTimer = setTimeout(() => {
    playbackResumeTimer = void 0;
    startWaiting();
  }, PLAYBACK_THROTTLE_MS);
  playbackResumeTimer.unref();
}
function clearPlaybackThrottleForTest() {
  playbackActiveUntil = 0;
  clearTimeout(playbackResumeTimer);
  playbackResumeTimer = void 0;
}
var hasRoom = (job) => (isPlaybackActive() ? activeTranscodes < 1 : activeTranscodes < MAX_CONCURRENT_TRANSCODES) || job.priority && activePriority === 0;
function takeSlot(job) {
  activeTranscodes++;
  job.holdsPrioritySlot = job.priority;
  if (job.priority) activePriority++;
}
function startWaiting() {
  while (waitQueue[0] && hasRoom(waitQueue[0])) waitQueue.shift()?.queued?.start();
}
function enqueue(job) {
  if (job.priority) waitQueue.unshift(job);
  else waitQueue.push(job);
}
function dequeue(job) {
  const index = waitQueue.indexOf(job);
  if (index !== -1) waitQueue.splice(index, 1);
}
function acquireSlot(job) {
  if (hasRoom(job)) {
    takeSlot(job);
    return Promise.resolve();
  }
  return new Promise((resolveSlot, reject) => {
    job.queued = {
      start: () => {
        job.queued = void 0;
        takeSlot(job);
        resolveSlot();
      },
      drop: () => {
        job.queued = void 0;
        dequeue(job);
        forget(job);
        reject(new ProxyDroppedError());
      }
    };
    enqueue(job);
  });
}
function queueIsFull() {
  return activeTranscodes >= MAX_CONCURRENT_TRANSCODES && waitQueue.length >= MAX_QUEUED_TRANSCODES;
}
function releaseSlot(job) {
  activeTranscodes--;
  if (job.holdsPrioritySlot) activePriority--;
  startWaiting();
}
function prioritize(job) {
  job.priority = true;
  if (!job.queued) return;
  dequeue(job);
  enqueue(job);
  startWaiting();
}
function leave(job) {
  job.callers--;
  if (job.callers > 0) return;
  if (job.queued) {
    job.queued.drop();
    return;
  }
  forget(job);
  job.abandoned.abort();
}
var inFlight = /* @__PURE__ */ new Map();
function forget(job) {
  if (inFlight.get(job.cachePath)?.job === job) inFlight.delete(job.cachePath);
}
var pathsInUse = /* @__PURE__ */ new Set();
function maintainProxyCache(cacheDir, staleTempMs, justServed) {
  const protectedPaths = /* @__PURE__ */ new Set([...inFlight.keys(), ...stillsInFlight.keys(), ...pathsInUse]);
  if (justServed) protectedPaths.add(justServed);
  try {
    cleanupProxyCache(cacheDir, { protectedPaths, staleTempMs });
  } catch (error) {
    console.warn(
      `[media-proxy] cache cleanup failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
function servedFromCache(cachePath) {
  const now = /* @__PURE__ */ new Date();
  void utimes(cachePath, now, now).catch(() => void 0);
  maintainProxyCache(dirname3(cachePath), void 0, cachePath);
  return cachePath;
}
var failedTranscodes = /* @__PURE__ */ new Map();
async function ensureHdrFilters(ffmpegPath) {
  if (!await ffmpegHasHdrFilters(ffmpegPath)) throw new FfmpegMissingFilterError();
}
function rememberFailure(cachePath, error) {
  const ttlMs = error instanceof FfmpegUnavailableError || error instanceof FfmpegMissingFilterError ? ENVIRONMENT_FAILURE_TTL_MS : FAILURE_CACHE_TTL_MS;
  failedTranscodes.delete(cachePath);
  failedTranscodes.set(cachePath, { error, expiresAt: Date.now() + ttlMs });
  while (failedTranscodes.size > MAX_FAILURE_CACHE_ENTRIES) {
    const oldest = failedTranscodes.keys().next().value;
    if (oldest === void 0) break;
    failedTranscodes.delete(oldest);
  }
}
function clearFailedTranscodesForTest() {
  failedTranscodes.clear();
}
function proxyScaleSize(box) {
  if (!box) return { width: "trunc(iw/2)*2", height: "trunc(ih/2)*2" };
  const factor = `min(1\\,max(${box.width}/iw\\,${box.height}/ih))`;
  const side = (d) => `min(trunc(${d}/2)*2\\,ceil(${d}*${factor}/2)*2)`;
  return { width: side("iw"), height: side("ih") };
}
function proxyScaleFilter(box) {
  const { width, height } = proxyScaleSize(box);
  return `scale=${width}:${height}`;
}
var STDERR_ERROR_LINE = /error|invalid|denied|no space|not found|unknown/i;
var OPEN_OUTPUT_LINE = /^Error opening output file /;
var ABSOLUTE_PATH = /(?:[A-Za-z]:)?(?:[\\/][^\\/\s'"]+){2,}/g;
var REASON_LINES = 3;
function stderrReason(stderrTail, knownPaths) {
  const lines = stderrTail.split("\n").map((line) => line.trim()).filter(Boolean);
  const openedAt = lines.map((candidate) => OPEN_OUTPUT_LINE.test(candidate)).lastIndexOf(true);
  const causes = lines.filter(
    (line, index) => !OPEN_OUTPUT_LINE.test(line) && (STDERR_ERROR_LINE.test(line) || index === openedAt - 1)
  );
  const shown = (causes.length ? causes : lines.slice(-1)).slice(-REASON_LINES);
  const byLength = knownPaths.filter(isAbsolute).sort((a, b) => b.length - a.length);
  const reason = shown.map(
    (line) => byLength.reduce((text, path) => text.split(path).join("<path>"), line).replace(ABSOLUTE_PATH, "<path>").replace(/[.!]+$/, "")
  );
  return reason.length ? `: ${reason.join("; ")}` : "";
}
var CLOUD_FOLDER = /\/(?:Library\/CloudStorage|Dropbox|OneDrive|Google Drive)(?:[ \-/]|$)/i;
function sourceFolderKind(sourcePath) {
  const path = sourcePath.replace(/\\/g, "/");
  if (path.includes("/Library/Mobile Documents/")) return "icloud";
  if (CLOUD_FOLDER.test(path)) return "cloud-storage";
  return path.startsWith("/Volumes/") ? "external-volume" : "local";
}
async function describeSource(sourcePath, metadata) {
  const { codecName, pixelFormat, colorTransfer } = metadata.color;
  const megabytes = await sourceSizeBytes(sourcePath);
  return [
    metadata.kind,
    codecName,
    pixelFormat,
    colorTransfer,
    metadata.hasAudio ? "with audio" : "no audio",
    metadata.streams?.length ? `streams ${metadata.streams.join(" ")}` : void 0,
    metadata.durationSeconds ? `${Math.round(metadata.durationSeconds)}s` : void 0,
    megabytes === void 0 ? "missing" : `${Math.round(megabytes / 1e6)} MB`,
    sourceFolderKind(sourcePath)
  ].filter(Boolean).join(", ");
}
async function withSource(err, describe) {
  if (err instanceof ProxyTranscodeError && err.name === "ProxyTranscodeError") {
    return new ProxyTranscodeError(
      `${err.message} (source: ${await describe()})`,
      err.exitCode,
      err.stderrTail
    );
  }
  return err;
}
function chunkRanges(durationSeconds) {
  if (!durationSeconds || durationSeconds <= PROXY_CHUNK_SECONDS * 1.5) return null;
  const count = Math.floor(durationSeconds / PROXY_CHUNK_SECONDS);
  return Array.from({ length: count }, (_, index) => ({
    startSeconds: index * PROXY_CHUNK_SECONDS,
    lengthSeconds: index === count - 1 ? durationSeconds - index * PROXY_CHUNK_SECONDS : PROXY_CHUNK_SECONDS
  }));
}
var UNGATED = { size: 1, acquire: async () => {
}, release: () => {
} };
function createPieceGate(size) {
  let free = size;
  const waiters = [];
  return {
    size,
    acquire: (signal) => {
      signal.throwIfAborted();
      if (free > 0) {
        free--;
        return Promise.resolve();
      }
      return new Promise((resolve2, reject) => {
        const grant = () => {
          signal.removeEventListener("abort", onAbort);
          resolve2();
        };
        const onAbort = () => {
          waiters.splice(waiters.indexOf(grant), 1);
          reject(signal.reason);
        };
        signal.addEventListener("abort", onAbort, { once: true });
        waiters.push(grant);
      });
    },
    release: () => {
      const next = waiters.shift();
      if (next) next();
      else free++;
    }
  };
}
async function encodeInChunks(ranges, chunks, tempPath, encode, concat, signal, gate, isWhole, onDone = () => {
}) {
  const extension = extname2(tempPath);
  const pieces = ranges.map((_, index) => `${chunks.prefix}${index}${extension}`);
  const madeAsPlainFile = (piece) => isProjectCacheFile(chunks.projectDir, piece);
  const kept = await keptPieces(
    pieces,
    ranges,
    signal,
    (piece, range) => madeAsPlainFile(piece) ? isWhole(piece, range) : Promise.resolve(false)
  );
  const pending = ranges.flatMap((_, index) => kept[index] ? [] : [index]);
  let doneSeconds = 0;
  for (const [index, range] of ranges.entries()) {
    if (!pending.includes(index)) doneSeconds += range.lengthSeconds;
  }
  if (doneSeconds) onDone(doneSeconds);
  const inFlight2 = /* @__PURE__ */ new Map();
  const stop = new AbortController();
  const pieceSignal = AbortSignal.any([signal, stop.signal]);
  let failure;
  let cursor = 0;
  const work = async () => {
    for (; ; ) {
      await gate.acquire(pieceSignal);
      try {
        if (cursor >= pending.length) return;
        const index = pending[cursor++];
        const range = ranges[index];
        const piece = pieces[index];
        const pieceTemp = join3(dirname3(piece), `.tmp-${randomUUID()}-${basename2(piece)}`);
        try {
          await encode(pieceTemp, range, pieceSignal, (encodedSeconds) => {
            inFlight2.set(index, encodedSeconds);
            onDone(doneSeconds + [...inFlight2.values()].reduce((sum, seconds) => sum + seconds, 0));
          });
          await renameWithRetryAsync(pieceTemp, piece);
          inFlight2.delete(index);
          doneSeconds += range.lengthSeconds;
          onDone(doneSeconds);
        } finally {
          await rm2(pieceTemp, { force: true });
        }
      } finally {
        gate.release();
      }
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(gate.size, pending.length) },
      () => work().catch((error) => {
        failure ??= error;
        stop.abort();
      })
    )
  );
  if (failure !== void 0) throw failure;
  const listPath = join3(dirname3(tempPath), `${basename2(tempPath, extension)}.txt`);
  try {
    await writeFile(
      listPath,
      concatListText(
        pieces.map((piece, index) => ({
          path: JOIN_FROM_CACHE_FOLDER ? basename2(piece) : piece.replace(/\\/g, "/"),
          durationSeconds: ranges[index].lengthSeconds
        }))
      )
    );
    await concat(listPath, tempPath);
  } catch (error) {
    if (signal.aborted) throw error;
    await removeAll(pieces);
    if (pending.length === ranges.length) throw error;
    return await encodeInChunks(
      ranges,
      chunks,
      tempPath,
      encode,
      concat,
      signal,
      gate,
      isWhole,
      onDone
    );
  } finally {
    await rm2(listPath, { force: true });
  }
  await removeAll(pieces);
}
async function stillWhole(piece, range, frameRate, signal) {
  const seconds = (await probeMediaMetadata(piece, void 0, signal)).durationSeconds;
  const halfFrame = frameRate ? 0.5 / frameRate : 0;
  return seconds !== void 0 && seconds >= range.lengthSeconds - halfFrame;
}
async function keptPieces(pieces, ranges, signal, keep) {
  const kept = [];
  for (const [index, range] of ranges.entries()) {
    signal.throwIfAborted();
    kept.push(await keep(pieces[index], range));
  }
  signal.throwIfAborted();
  return kept;
}
var removeAll = (paths) => Promise.all(paths.map((path) => rm2(path, { force: true })));
var KEYFRAME_EVERY_SECOND_ARGS = ["-force_key_frames", "expr:gte(t,n_forced*1)"];
var H264_ARGS = [
  "-c:v",
  "libx264",
  "-profile:v",
  "high",
  "-pix_fmt",
  "yuv420p",
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-crf",
  "18",
  "-preset",
  "veryfast",
  "-c:a",
  "aac",
  "-movflags",
  "+faststart"
];
var CORES = availableParallelism();
var MAX_ENCODE_THREADS = boundedEnvInteger(
  "HYPERFRAMES_PROXY_THREADS",
  Math.max(1, Math.min(4, Math.floor(CORES / 2))),
  1,
  16
);
function proxyEncodeThreads(pieces = 1) {
  return Math.max(1, Math.min(MAX_ENCODE_THREADS, Math.floor(CORES / Math.max(1, pieces))));
}
var PIECE_MEMORY_BYTES = 3 * 1024 ** 3;
var ALPHA_PIECE_GATE = createPieceGate(
  Math.max(1, Math.min(4, CORES - 1, Math.floor(totalmem() / PIECE_MEMORY_BYTES)))
);
var VP8_ARGS = [
  "-c:v",
  "libvpx",
  "-b:v",
  "0",
  "-crf",
  "23",
  "-deadline",
  "good",
  "-pix_fmt",
  "yuva420p",
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-cpu-used",
  "4",
  "-auto-alt-ref",
  "0",
  "-metadata:s:v:0",
  "alpha_mode=1",
  "-ac",
  "2",
  "-c:a",
  "libopus"
];
async function buildVideoFilter(ffmpegPath, sourcePath, metadata, keepsAlpha, box, probeRunner, signal) {
  const { hdrTransfer } = metadata.color;
  const toneMap = (hdrTransfer === "pq" || hdrTransfer === "hlg") && !keepsAlpha;
  if (toneMap) await ensureHdrFilters(ffmpegPath);
  const firstFrame = toneMap ? await probeFirstFrameColour(sourcePath, metadata.color.codecName, probeRunner, signal) : {};
  const evenScale = proxyScaleFilter(box);
  const pixelFormat = keepsAlpha ? "yuva420p" : "yuv420p";
  return toneMap ? [
    hdrToSdrToneMapFilter(metadata.color, firstFrame, box && proxyScaleSize(box)),
    `${evenScale}:out_color_matrix=bt709:out_range=tv`,
    `format=${pixelFormat}`
  ].join(",") : [evenScale, `format=${pixelFormat}`].join(",");
}
async function withBoundInput(source, run) {
  const bound = await source.openBoundInput();
  if (!bound) throw sourceChanged();
  try {
    return await run(bound.path, bound.fd);
  } finally {
    await bound.close();
  }
}
function boundProbeRunner(source) {
  return (command, args, options) => withBoundInput(source, (inputPath, extraFd) => {
    options?.signal?.throwIfAborted();
    const boundArgs = args.map((arg) => arg === source.path ? inputPath : arg);
    return new Promise((resolvePromise, rejectPromise) => {
      const proc = spawn(command, boundArgs, {
        stdio: extraFd !== void 0 ? ["ignore", "pipe", "pipe", extraFd] : ["ignore", "pipe", "pipe"],
        killSignal: "SIGKILL",
        signal: options?.signal,
        windowsHide: true
      });
      const maxBuffer = options?.maxBuffer ?? 1024 * 1024;
      let stdout = "";
      let stderr = "";
      let overflowed = false;
      let settled = false;
      let timer;
      if (options?.timeout) {
        timer = setTimeout(() => proc.kill("SIGKILL"), options.timeout);
        timer.unref();
      }
      const append = (chunk, target) => {
        if (target === "out") stdout += chunk.toString();
        else stderr += chunk.toString();
        if (stdout.length > maxBuffer || stderr.length > maxBuffer) {
          overflowed = true;
          proc.kill("SIGKILL");
        }
      };
      proc.stdout?.on("data", (chunk) => append(chunk, "out"));
      proc.stderr?.on("data", (chunk) => append(chunk, "err"));
      proc.on("error", (error) => {
        if (settled) return;
        if (options?.signal?.aborted || error.name === "AbortError") {
          if (proc.exitCode === null && proc.signalCode === null) return;
          settled = true;
          clearTimeout(timer);
          rejectPromise(options?.signal?.reason ?? error);
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolvePromise({ status: null, stdout: "", stderr: "", error });
      });
      proc.on("close", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (options?.signal?.aborted) {
          rejectPromise(options.signal.reason);
          return;
        }
        resolvePromise({ status: overflowed ? 1 : code ?? 1, stdout, stderr });
      });
    });
  });
}
async function runFfmpeg(source, outputPath, chunks, variant, box, limitSeconds, signal, onProgress, isBackground = () => false) {
  const metadata = await probeMediaMetadata(
    source.path,
    boundProbeRunner(source),
    signal,
    source.head
  );
  if (metadata.probeError === NOT_MEDIA) throw new ProxyTranscodeError(NOT_MEDIA, null, "");
  await source.stillChecked();
  const ffmpegPath = findFfBinary("ffmpeg", { configuredMustExist: true });
  if (!ffmpegPath) {
    throw new FfmpegUnavailableError();
  }
  const keepsAlpha = variant === "vp8";
  const videoFilter = await buildVideoFilter(
    ffmpegPath,
    source.path,
    metadata,
    keepsAlpha,
    box,
    boundProbeRunner(source),
    signal
  );
  const alphaDecoder = keepsAlpha ? alphaDecoderFor(metadata.color.codecName) : null;
  const decoderArgs = alphaDecoder ? ["-c:v", alphaDecoder] : [];
  const soundMap = metadata.audioStream === void 0 ? [] : ["-map", `0:a:${metadata.audioStream}`];
  const totalSeconds = copiedSeconds(metadata.durationSeconds, limitSeconds);
  const gate = keepsAlpha ? ALPHA_PIECE_GATE : UNGATED;
  const encode = async (target, range, pieceSignal, onEncoded) => {
    const threads = String(proxyEncodeThreads(keepsAlpha && range ? gate.size : 1));
    await withBoundInput(
      source,
      (inputPath, extraFd) => spawnFfmpeg(
        ffmpegPath,
        [
          "-y",
          "-progress",
          "pipe:1",
          "-nostats",
          ...range ? ["-ss", String(range.startSeconds)] : [],
          "-threads",
          threads,
          ...decoderArgs,
          ...mediaInputArgs(inputPath),
          "-i",
          inputPath,
          ...["-map", "0:V:0"],
          ...range ? [] : soundMap,
          ...lengthArgs(range?.lengthSeconds ?? limitSeconds),
          "-vf",
          videoFilter,
          "-filter_threads",
          threads,
          ...KEYFRAME_EVERY_SECOND_ARGS,
          ...keepsAlpha ? VP8_ARGS : H264_ARGS,
          "-threads",
          threads,
          target
        ],
        TRANSCODE_STALL_MS,
        pieceSignal,
        onEncoded,
        isBackground(),
        void 0,
        extraFd
      )
    );
    await source.stillChecked();
  };
  const ranges = chunkRanges(totalSeconds);
  try {
    if (!ranges) {
      return await encode(
        outputPath,
        void 0,
        signal,
        (encodedSeconds) => onProgress({ doneSeconds: encodedSeconds, totalSeconds })
      );
    }
    await copyInPieces(ranges, outputPath, {
      ffmpegPath,
      input: source,
      soundMap,
      variant,
      limitSeconds,
      signal,
      gate,
      chunks,
      encode,
      source: metadata.source,
      onDone: (doneSeconds) => onProgress({ doneSeconds, totalSeconds })
    });
  } catch (err) {
    throw await withSource(err, () => describeSource(source.from, metadata));
  }
}
function besideAsTemp(path, extension = extname2(path)) {
  const copyName = basename2(path, extname2(path)).replace(/^\.tmp-[0-9a-f-]{36}-/, "");
  return join3(dirname3(path), `.tmp-${randomUUID()}-${copyName}${extension}`);
}
async function copyInPieces(ranges, outputPath, copy) {
  const withSound = copy.soundMap.length > 0;
  const picturePath = withSound ? besideAsTemp(outputPath) : outputPath;
  try {
    await encodeInChunks(
      ranges,
      copy.chunks,
      picturePath,
      copy.encode,
      (listPath, target) => {
        const cwd = JOIN_FROM_CACHE_FOLDER ? dirname3(listPath) : void 0;
        return spawnFfmpeg(
          copy.ffmpegPath,
          concatArgs(cwd ? basename2(listPath) : listPath, target, copy.variant),
          CONCAT_TIMEOUT_MS,
          copy.signal,
          void 0,
          false,
          cwd
        );
      },
      copy.signal,
      copy.gate,
      (piece, range) => stillWhole(piece, range, copy.source?.frameRate, copy.signal),
      copy.onDone
    );
    if (withSound) await addSoundFromSource(copy, picturePath, outputPath);
  } finally {
    if (withSound) await rm2(picturePath, { force: true });
  }
}
async function addSoundFromSource({ ffmpegPath, input, soundMap, variant, limitSeconds, signal }, picturePath, outputPath) {
  const keepsAlpha = variant === "vp8";
  const soundPath = besideAsTemp(outputPath, keepsAlpha ? ".webm" : ".m4a");
  const container = keepsAlpha ? "matroska" : "mov";
  try {
    await withBoundInput(
      input,
      (inputPath, extraFd) => spawnFfmpeg(
        ffmpegPath,
        [
          ...["-y", "-progress", "pipe:1", "-nostats"],
          ...mediaInputArgs(inputPath),
          ...["-i", inputPath, ...soundMap],
          ...lengthArgs(limitSeconds),
          ...keepsAlpha ? ["-ac", "2", "-c:a", "libopus"] : ["-c:a", "aac"],
          soundPath
        ],
        TRANSCODE_STALL_MS,
        signal,
        void 0,
        false,
        void 0,
        extraFd
      )
    );
    await input.stillChecked();
    await spawnFfmpeg(
      ffmpegPath,
      [
        ...["-y", "-copyts"],
        ...[...localContainerInputArgs(container), "-i", picturePath],
        ...[...localContainerInputArgs(container), "-i", soundPath],
        ...["-map", "0:v:0", "-map", "1:a:0", "-c", "copy"],
        ...keepsAlpha ? [] : ["-movflags", "+faststart"],
        outputPath
      ],
      CONCAT_TIMEOUT_MS,
      signal
    );
  } finally {
    await rm2(soundPath, { force: true });
  }
}
function concatArgs(listPath, target, variant) {
  return [
    "-y",
    "-copyts",
    ...concatListInputArgs(listPath),
    "-c",
    "copy",
    ...variant === "h264" ? ["-movflags", "+faststart"] : [],
    target
  ];
}
function applyProxyPriority(pid, background) {
  try {
    os.setPriority(pid, background ? BACKGROUND_NICENESS : FOREGROUND_NICENESS);
  } catch {
    return;
  }
}
function spawnFfmpeg(ffmpegPath, args, stallMs, signal, onProgress, background = false, cwd, extraFd) {
  return new Promise((resolvePromise, reject) => {
    signal.throwIfAborted();
    const proc = spawn(ffmpegPath, args, {
      cwd,
      stdio: extraFd !== void 0 ? ["ignore", "pipe", "pipe", extraFd] : ["ignore", "pipe", "pipe"],
      killSignal: "SIGKILL",
      signal,
      windowsHide: true
    });
    if (proc.pid !== void 0) applyProxyPriority(proc.pid, background);
    let stalled = false;
    let timer;
    const armStall = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stalled = true;
        proc.kill("SIGKILL");
      }, stallMs);
      timer.unref();
    };
    armStall();
    if (proc.stdout) {
      followFfmpegProgress(proc.stdout, (seconds) => {
        armStall();
        onProgress?.(seconds);
      });
    }
    let stderrTail = "";
    proc.stderr?.on("data", (chunk) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-STDERR_TAIL_MAX_CHARS);
    });
    proc.on("error", (err) => {
      clearTimeout(timer);
      if (signal.aborted) return;
      reject(new FfmpegUnavailableError(`failed to spawn ffmpeg: ${err.message}`, stderrTail));
    });
    proc.on("close", (code, killedBy) => {
      clearTimeout(timer);
      if (code === 0) {
        resolvePromise();
      } else if (stalled) {
        reject(
          new ProxyTranscodeError(
            `ffmpeg made no progress for ${Math.round(stallMs / 1e3)}s and was ended; finished pieces are kept for the next attempt`,
            null,
            stderrTail
          )
        );
      } else if (killedBy) {
        reject(
          new ProxyTranscodeError(`ffmpeg killed by ${killedBy} (external kill)`, null, stderrTail)
        );
      } else {
        reject(
          new ProxyTranscodeError(
            `ffmpeg exited with code ${code}${stderrReason(stderrTail, args)}`,
            code,
            stderrTail
          )
        );
      }
    });
  });
}
async function transcodeToCache(job, projectDir, absoluteSourcePath, cachePath, variant, box, limitSeconds) {
  await acquireSlot(job);
  try {
    if (isProjectCacheFile(projectDir, cachePath)) return cachePath;
    const cacheDir = dirname3(cachePath);
    mkdirWithinProject(projectDir, cacheDir);
    const checkedPath = join3(
      cacheDir,
      `.in-${process.pid}-${randomUUID()}-${parse(cachePath).name}${extname2(absoluteSourcePath)}`
    );
    pathsInUse.add(checkedPath);
    let copied = null;
    try {
      copied = await copyCheckedSource(
        absoluteSourcePath,
        job.version,
        checkedPath,
        job.abandoned.signal
      );
      if (!copied) throw sourceChanged();
      const { head, isStill, openBoundInput } = copied;
      const copyMade = (path) => isProjectCacheFile(projectDir, path);
      const contentKey = contentCopyKey(
        copied.bytesHash,
        PROXY_PARAMS_VERSION,
        keyVariant(variant, limitSeconds),
        box
      );
      const { target, contentIndex, made } = await copyTarget(
        projectDir,
        cachePath,
        copied,
        contentKey
      );
      if (made) return made;
      const filed = async () => {
        if (contentIndex) {
          await writeCopyIndex(contentIndex, target);
          await writeCopyIndex(fastIndexPath(cachePath), target);
        }
        return target;
      };
      const chunks = {
        projectDir,
        prefix: unguessablePiecePrefix(cacheDir, parse(target).name)
      };
      const release = await acquireCopyLock(
        target,
        copyMade,
        job.abandoned.signal,
        TRANSCODE_STALL_MS,
        basename2(chunks.prefix)
      ).catch((error) => {
        throw error instanceof CopyLockStalledError ? new ProxyTranscodeError(error.message, null, "") : error;
      });
      if (!release) {
        if (copyMade(target)) return await filed();
        throw new ProxyTranscodeError("the copy is not a plain file in the cache", null, "");
      }
      const tempPath = join3(cacheDir, `.tmp-${randomUUID()}-${basename2(target)}`);
      pathsInUse.add(target);
      try {
        await runFfmpeg(
          {
            path: checkedPath,
            from: absoluteSourcePath,
            head,
            openBoundInput,
            stillChecked: async () => {
              if (!await isStill()) throw sourceChanged();
            }
          },
          tempPath,
          chunks,
          variant,
          box,
          limitSeconds,
          job.abandoned.signal,
          (progress) => reportProgress(job, progress),
          () => (job.background || isPlaybackActive()) && !job.priority
        );
        await renameWithRetryAsync(tempPath, target);
        await filed();
        maintainProxyCache(cacheDir);
        return target;
      } finally {
        await rm2(tempPath, { force: true });
        pathsInUse.delete(target);
        await release();
      }
    } finally {
      pathsInUse.delete(checkedPath);
      try {
        await copied?.close();
      } finally {
        await rm2(checkedPath, { force: true });
      }
    }
  } finally {
    releaseSlot(job);
  }
}
async function copyTarget(projectDir, cachePath, staged, contentKey) {
  const contentPath = join3(dirname3(cachePath), `${contentKey}${extname2(cachePath)}`);
  if (staged.unlocked) {
    const target = unlockedCopyPath(contentPath);
    return {
      target,
      contentIndex: null,
      made: isProjectCacheFile(projectDir, target) ? target : null
    };
  }
  const contentIndex = contentIndexPath(dirname3(cachePath), contentKey);
  const made = await readCopyIndex(projectDir, contentIndex);
  if (made) await writeCopyIndex(fastIndexPath(cachePath), made);
  return { target: contentPath, contentIndex, made };
}
function unlockedCopyPath(cachePath) {
  const { dir, name, ext } = parse(cachePath);
  return join3(dir, createHash("sha256").update(`unlocked\0${name}`).digest("hex") + ext);
}
async function proxyCopyProgress(projectDir, absoluteSourcePath, variant, box) {
  const source = await canonicalizeProxySource(projectDir, absoluteSourcePath);
  const checked = await sameVersion(source.sourcePath);
  const progress = inFlight.get(await getCanonicalProxyCachePath(source, checked, variant, box))?.job.lastProgress;
  return progress?.totalSeconds ? Math.min(1, progress.doneSeconds / progress.totalSeconds) : void 0;
}
async function retryProxyCopy(projectDir, absoluteSourcePath, variant, box) {
  const source = await canonicalizeProxySource(projectDir, absoluteSourcePath);
  const checked = await sameVersion(source.sourcePath);
  failedTranscodes.delete(await getCanonicalProxyCachePath(source, checked, variant, box));
}
var proxyActivity = 0;
async function proxyActivityMark(projectDir) {
  const real = await realpathOff(projectDir).catch(() => null);
  if (real === null) return String(proxyActivity);
  const cacheDir = join3(real, CACHE_DIR_NAME) + sep;
  for (const cachePath of inFlight.keys()) if (cachePath.startsWith(cacheDir)) return null;
  return String(proxyActivity);
}
async function lookUpCopy(projectDir, absoluteSourcePath, variant, box, options) {
  const source = await canonicalizeProxySource(projectDir, absoluteSourcePath);
  const version = await sameVersion(
    source.sourcePath,
    options.checkedSource && sourceVersion(options.checkedSource)
  );
  const cachePath = await getCanonicalProxyCachePath(
    source,
    version,
    variant,
    box,
    options.limitSeconds
  );
  const cached = await isProjectCacheFileAsync(source.projectDir, cachePath);
  await sameVersion(source.sourcePath, version);
  return { source, version, cachePath, cached };
}
var askOrder = /* @__PURE__ */ new Map();
function reachQueueInAskOrder(projectDir, looked) {
  void looked.catch(() => void 0);
  const turn = (askOrder.get(projectDir) ?? Promise.resolve()).then(() => looked);
  const passed = turn.then(
    () => void 0,
    () => void 0
  );
  askOrder.set(projectDir, passed);
  void passed.then(() => {
    if (askOrder.get(projectDir) === passed) askOrder.delete(projectDir);
  });
  return turn;
}
async function resolveProxy(projectDir, absoluteSourcePath, variant = "h264", box, options = {}) {
  options.signal?.throwIfAborted();
  if (options.playing) notePlaybackActive();
  const { source, version, cachePath, cached } = await reachQueueInAskOrder(
    projectDir,
    lookUpCopy(projectDir, absoluteSourcePath, variant, box, options)
  );
  options.signal?.throwIfAborted();
  if (cached) {
    return servedFromCache(cachePath);
  }
  const rememberedFailure = failedTranscodes.get(cachePath);
  if (rememberedFailure) {
    if (rememberedFailure.expiresAt > Date.now()) throw rememberedFailure.error;
    failedTranscodes.delete(cachePath);
  }
  let entry = inFlight.get(cachePath);
  if (!entry) {
    if (!options.priority && queueIsFull()) {
      proxyActivity += 1;
      throw new ProxyCapacityError();
    }
    const job = {
      cachePath,
      version,
      priority: options.priority === true,
      background: options.background === true,
      callers: 0,
      abandoned: new AbortController(),
      progress: /* @__PURE__ */ new Set()
    };
    const promise = transcodeToCache(
      job,
      source.projectDir,
      source.sourcePath,
      cachePath,
      variant,
      box,
      options.limitSeconds
    ).catch((err) => {
      if (!(err instanceof ProxyDroppedError) && !job.abandoned.signal.aborted) {
        rememberFailure(cachePath, err);
      }
      throw err;
    }).finally(() => {
      forget(job);
      proxyActivity += 1;
    });
    entry = { promise, job };
    inFlight.set(cachePath, entry);
  }
  if (options.priority) prioritize(entry.job);
  const listener = options.onProgress;
  const joined = joinJob(entry.promise, entry.job, options.signal);
  if (listener) {
    entry.job.progress.add(listener);
    if (entry.job.lastProgress) listener(entry.job.lastProgress);
    const stop = () => void entry.job.progress.delete(listener);
    joined.then(stop, stop);
  }
  return options.waitMs === void 0 ? joined : waitForProxy(joined, options.waitMs);
}
async function resolveProxies(projectDir, sources, onSettled = () => {
}, onProgress = () => {
}, signal) {
  const first = sources[0];
  if (first) {
    maintainProxyCache(
      dirname3(await getProxyCachePath(projectDir, first.sourcePath, first.variant)),
      Math.min(
        Number(process.env.HYPERFRAMES_PROXY_CACHE_STALE_TEMP_MS) || UNTOUCHED_TEMP_IS_DEAD_MS,
        UNTOUCHED_TEMP_IS_DEAD_MS
      )
    );
  }
  const results = [];
  let next = 0;
  const worker = async () => {
    for (let index = next++; index < sources.length; index = next++) {
      const { sourcePath, variant, box, limitSeconds } = sources[index];
      results[index] = await resolveProxy(projectDir, sourcePath, variant, box, {
        limitSeconds,
        onProgress: (progress) => onProgress(index, progress),
        signal
      }).then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason })
      );
      onSettled(index);
    }
  };
  const workers = Math.min(MAX_CONCURRENT_TRANSCODES, sources.length);
  await Promise.all(Array.from({ length: workers }, worker));
  return results;
}
var stillsInFlight = /* @__PURE__ */ new Map();
async function resolveStill(projectDir, absoluteSourcePath, atSeconds, box, startUncachedStill = (make) => make(), signal) {
  signal?.throwIfAborted();
  const source = await canonicalizeProxySource(projectDir, absoluteSourcePath);
  const at = Math.max(0, Math.floor(atSeconds * 10 + 1e-6) / 10);
  const key = fastCopyKey(
    source.sourcePath,
    await sameVersion(source.sourcePath),
    PROXY_PARAMS_VERSION,
    `still-${STILL_ENCODING}@${at}`,
    box
  );
  const cachePath = join3(source.projectDir, CACHE_DIR_NAME, `${key}${PROXY_STILL_EXTENSION}`);
  if (await isProjectCacheFileAsync(source.projectDir, cachePath)) {
    return servedFromCache(cachePath);
  }
  signal?.throwIfAborted();
  let job = stillsInFlight.get(cachePath);
  if (!job) {
    const abandoned = new AbortController();
    const made = startUncachedStill(
      () => makeStill(source, at, box, cachePath, abandoned.signal)
    ).finally(() => forgetStill(cachePath, started));
    const started = { made, waiters: 0, abandoned };
    stillsInFlight.set(cachePath, started);
    job = started;
  }
  return waitForStill(job, cachePath, signal);
}
function forgetStill(cachePath, job) {
  if (stillsInFlight.get(cachePath) === job) stillsInFlight.delete(cachePath);
}
function waitForStill(job, cachePath, signal) {
  job.waiters++;
  if (!signal) return job.made;
  return new Promise((resolveWait, rejectWait) => {
    const leave2 = () => {
      rejectWait(signal.reason);
      if (--job.waiters > 0) return;
      forgetStill(cachePath, job);
      job.abandoned.abort();
    };
    signal.addEventListener("abort", leave2, { once: true });
    job.made.finally(() => signal.removeEventListener("abort", leave2)).then(resolveWait, rejectWait);
  });
}
var SD_MATRICES = /* @__PURE__ */ new Set(["bt470bg", "smpte170m"]);
var browserMatrixOf = (colorSpace) => SD_MATRICES.has(colorSpace ?? "") ? "bt470bg" : "bt709";
async function makeStill(source, at, box, cachePath, signal) {
  const ffmpegPath = findFfBinary("ffmpeg", { configuredMustExist: true });
  if (!ffmpegPath) throw new FfmpegUnavailableError();
  const metadata = await probeMediaMetadata(source.sourcePath);
  if (metadata.probeError === NOT_MEDIA) throw new ProxyTranscodeError(NOT_MEDIA, null, "");
  if (metadata.durationSeconds !== void 0 && at > metadata.durationSeconds) {
    throw new StillPastEndError();
  }
  const toJpegMatrix = `colorspace=all=bt709:iall=bt709:ispace=${browserMatrixOf(metadata.color.colorSpace)}:space=bt470bg`;
  const filter = `${await buildVideoFilter(ffmpegPath, source.sourcePath, metadata, false, box, void 0, signal)},${toJpegMatrix}`;
  mkdirWithinProject(source.projectDir, dirname3(cachePath));
  const tempPath = join3(dirname3(cachePath), `.tmp-${randomUUID()}-${basename2(cachePath)}`);
  try {
    const args = [
      "-y",
      "-ss",
      String(at),
      ...mediaInputArgs(source.sourcePath),
      "-i",
      source.sourcePath,
      "-map",
      "0:V:0"
    ];
    args.push("-frames:v", "1", "-vf", filter, "-pix_fmt", "yuvj420p", "-q:v", "3", tempPath);
    await spawnFfmpeg(ffmpegPath, args, TRANSCODE_STALL_MS, signal);
    await renameWithRetryAsync(tempPath, cachePath);
  } finally {
    await rm2(tempPath, { force: true });
  }
  maintainProxyCache(dirname3(cachePath), void 0, cachePath);
  return cachePath;
}
function joinJob(promise, job, signal) {
  job.callers++;
  if (!signal) return promise;
  return new Promise((resolveJoin, rejectJoin) => {
    const onAbort = () => {
      leave(job);
      rejectJoin(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.finally(() => signal.removeEventListener("abort", onAbort)).then(resolveJoin, rejectJoin);
  });
}

export {
  cleanupProxyCache,
  PROXY_PARAMS_VERSION,
  CACHE_DIR_NAME,
  TRANSCODE_STALL_MS,
  PROXY_CHUNK_SECONDS,
  PROXY_PENDING_RETRY_AFTER_SECONDS,
  DEFAULT_PROXY_WAIT_TIMEOUT_MS,
  ProxyTranscodeError,
  FfmpegUnavailableError,
  FfmpegMissingFilterError,
  ProxyCapacityError,
  StillPastEndError,
  ProxySourceOutsideProjectError,
  ProxyWaitTimeoutError,
  waitForProxy,
  getProxyCachePath,
  proxyWindowSeconds,
  clearPlaybackThrottleForTest,
  clearFailedTranscodesForTest,
  proxyScaleFilter,
  sourceFolderKind,
  proxyEncodeThreads,
  proxyCopyProgress,
  retryProxyCopy,
  proxyActivityMark,
  resolveProxy,
  resolveProxies,
  resolveStill
};
