import {
  DELETED_VERSION,
  HistoryBusyError,
  STUDIO_SIGNATURE_MANIFEST_PATHS,
  affectsProjectSignature,
  fileContentVersion,
  hashOfVersion,
  hashVersion,
  listProjectFilesAsync,
  onFileOverwritten,
  readPlainFile,
  recordFileWriteReceipt,
  replaceOwnFile,
  stopServingAndClose,
  takeHistoryOwnership
} from "./chunk-WOHZEJ44.js";
import {
  decodeWellFormedEscapes
} from "./chunk-WOPN4D2N.js";
import {
  isSafePath,
  isWritableInProject,
  mkdirOwnedWithinProjectAsync,
  pinProjectRecord,
  realFilePath
} from "./chunk-R6DRVCJT.js";

// src/history/projectHistory.ts
import { createHash as createHash4, randomUUID as randomUUID5 } from "crypto";
import {
  lstat as lstat3,
  mkdir as mkdir3,
  readdir as readdir4,
  readFile as readFile5,
  realpath as realpath2,
  rm as rm4,
  rmdir,
  stat as stat4,
  writeFile as writeFile2
} from "fs/promises";
import {
  existsSync as existsSync2,
  lstatSync as lstatSync4,
  statSync as statSync2,
  mkdirSync as mkdirSync5,
  readdirSync as readdirSync3,
  readFileSync as readFileSync4,
  realpathSync,
  rmSync as rmSync3
} from "fs";
import { basename as basename4, dirname as dirname6, isAbsolute as isAbsolute3, join as join9, relative as relative3, resolve as resolve5, sep as sep4 } from "path";
import { replaceFileAtomically as replaceFileAtomically3 } from "@hyperframes/core/atomic-file";
import { isStudioPrivatePath } from "@hyperframes/core/safe-path";

// src/history/blobStore.ts
import { createHash, randomUUID } from "crypto";
import { constants, createReadStream, createWriteStream } from "fs";
import {
  chmod,
  copyFile,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile
} from "fs/promises";
import { basename as basename2, dirname as dirname2, join as join2 } from "path";
import { pipeline } from "stream/promises";
import { atomicTempPath as atomicTempPath2, refuseReadOnly } from "@hyperframes/core/atomic-file";
import { isWindowsHold, renameWithRetryAsync } from "@hyperframes/core/rename-retry";

// src/history/containedPath.ts
import { lstatSync, mkdirSync, renameSync, rmdirSync, rmSync } from "fs";
import { basename, dirname, join } from "path";
import { atomicTempPath } from "@hyperframes/core/atomic-file";
import { realpath, realProjectRoot } from "@hyperframes/core/safe-path";

// src/history/historyRefused.ts
var REFUSAL_REASONS = [
  "not_kept",
  "in_the_way",
  "starting_copy_saving",
  "removes_every_file"
];
var HistoryRefusedError = class extends Error {
  constructor(reason, message) {
    super(message);
    this.reason = reason;
    this.name = "HistoryRefusedError";
  }
  reason;
};
var inTheWay = (at) => new HistoryRefusedError("in_the_way", `${at} is in the way; move or delete it, then try again.`);
var notKept = (message) => new HistoryRefusedError("not_kept", message);

// src/history/containedPath.ts
var DRIVE = /^[a-z]:/i;
function withoutTrailingDotsAndSpaces(name) {
  let end = name.length;
  while (end > 0 && (name[end - 1] === "." || name[end - 1] === " ")) end -= 1;
  return name.slice(0, end);
}
var isPlainName = (name) => withoutTrailingDotsAndSpaces(name) !== "" && !DRIVE.test(name) && !(process.platform === "win32" && name.includes(":"));
function isRelativeProjectPath(path) {
  return !path.includes("\\") && path.split("/").every(isPlainName);
}
var changedWhileWriting = (folder) => new Error(`${folder} changed while history was writing to it, so it stopped.`);
function folderWithin(root, path, make) {
  if (!isRelativeProjectPath(path)) throw new Error(`${path} is not a path inside the project.`);
  let folder = realProjectRoot(root);
  const names = path.split("/").slice(0, -1);
  for (const [depth, name] of names.entries()) {
    const next = join(folder, name);
    let made = false;
    if (!lstatSync(next, { throwIfNoEntry: false })) {
      if (!make) return null;
      made = makeFolder(next);
    }
    const real = lstatSync(next, { throwIfNoEntry: false })?.isDirectory() ? realpath(next) : void 0;
    if (real === void 0 || dirname(real) !== folder) {
      if (made) rmdirSync(next);
      throw inTheWay(names.slice(0, depth + 1).join("/"));
    }
    folder = real;
  }
  return folder;
}
function makeFolder(path) {
  try {
    mkdirSync(path);
    return true;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return false;
  }
}
function assertStillWithin(folder) {
  let real;
  try {
    real = realpath(folder);
  } catch {
    real = void 0;
  }
  if (real !== folder) throw changedWhileWriting(folder);
}
function assertLandedIn(folder, path) {
  assertStillWithin(folder);
  if (dirname(path) !== folder || !lstatSync(path, { throwIfNoEntry: false })?.isFile())
    throw changedWhileWriting(folder);
}
async function removeWithin(folder, path, keep) {
  const at = join(folder, basename(path));
  const standing = lstatSync(at, { throwIfNoEntry: false });
  if (!standing) return;
  if (standing.isDirectory()) throw inTheWay(path);
  const aside = atomicTempPath(at);
  assertStillWithin(folder);
  try {
    renameSync(at, aside);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  try {
    assertLandedIn(folder, aside);
    await keep?.(aside);
  } catch (error) {
    try {
      renameSync(aside, at);
    } catch {
    }
    throw error;
  }
  rmSync(aside, { force: true });
}

// src/history/blobStore.ts
var BLOB_HASH = /^[0-9a-f]{64}$/;
var READ_ONCE_AT_MOST_BYTES = 64 * 1024;
var READS_BEFORE_LEAVING_IT = 3;
var SETTLE_MS = 100;
var unchanged = (before, after) => before.size === after.size && before.mtimeMs === after.mtimeMs && before.ctimeMs === after.ctimeMs;
function blobPath(dir, hash) {
  if (!BLOB_HASH.test(hash)) throw new Error("That is not a history blob.");
  return join2(dir, hash.slice(0, 2), hash);
}
var sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
var damaged = () => new Error("History's copy of this version is damaged, so it was not used. Nothing was changed.");
async function readChecked(path, hash) {
  const bytes = await readFile(path);
  if (sha256(bytes) !== hash) throw damaged();
  return bytes;
}
var readBlob = (dir, hash) => readChecked(blobPath(dir, hash), hash);
async function hashFile(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
async function readIfSmall(path, onRead) {
  const handle = await open(path, "r");
  try {
    const before = await handle.stat();
    if (before.size > READ_ONCE_AT_MOST_BYTES) return null;
    const bytes = await handle.readFile();
    const moved = !unchanged(before, await handle.stat());
    if (!moved) onRead();
    return { bytes, mode: before.mode, moved };
  } finally {
    await handle.close();
  }
}
async function cloneOrStream(from, to) {
  try {
    await copyFile(from, to, constants.COPYFILE_FICLONE_FORCE);
  } catch {
    const { mode } = await stat(from);
    await pipeline(createReadStream(from), createWriteStream(to, { mode }));
  }
}
var inPlaceListeners = /* @__PURE__ */ new Set();
function onRestoredInPlace(listener) {
  inPlaceListeners.add(listener);
  return () => inPlaceListeners.delete(listener);
}
async function cloneOrCopy(from, hash, root, path, beforeReplace) {
  const folder = folderWithin(root, path, true);
  const to = join2(folder, basename2(path));
  const servedAs = join2(root, path);
  refuseReadOnly(to);
  const temp = atomicTempPath2(to);
  try {
    await copyFile(from, temp, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL);
    assertLandedIn(folder, temp);
    if (await hashFile(temp) !== hash) throw damaged();
    await stopServingAndClose(servedAs);
    try {
      await renameWithRetryAsync(temp, to, {
        rename: async (from2, to2) => {
          beforeReplace?.();
          assertStillWithin(folder);
          await rename(from2, to2);
        }
      });
    } catch (error) {
      if (!isWindowsHold(error)) throw error;
      await writeInPlace(temp, folder, to, servedAs, hash);
    }
  } finally {
    await rm(temp, { force: true });
  }
}
async function writeInPlace(temp, folder, to, servedAs, hash) {
  let outcome = "failed";
  try {
    assertLandedIn(folder, to);
    await copyFile(temp, to);
    const handle = await open(to, "r+");
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
    outcome = await hashFile(to) === hash ? "restored" : "mismatch";
  } finally {
    for (const listener of inPlaceListeners) listener(servedAs, outcome);
  }
  if (outcome === "mismatch")
    throw new Error("The file was written in place, but it does not match the copy history kept.");
}
var listDir = (path) => readdir(path, { withFileTypes: true }).catch((error) => {
  if (error.code === "ENOENT") return [];
  throw error;
});
async function openBlobStore(dir) {
  const sizes = /* @__PURE__ */ new Map();
  const asideDir = join2(dirname2(dir), "aside");
  const asideSizes = /* @__PURE__ */ new Map();
  const holds = /* @__PURE__ */ new Map();
  await mkdir(dir, { recursive: true });
  for (const [root, found] of [
    [dir, sizes],
    [asideDir, asideSizes]
  ])
    for (const shard of await listDir(root)) {
      if (!shard.isDirectory()) {
        if (shard.name.startsWith("incoming-")) await rm(join2(root, shard.name), { force: true });
        continue;
      }
      for (const hash of await listDir(join2(root, shard.name)))
        found.set(hash.name, (await stat(join2(root, shard.name, hash.name))).size);
    }
  for (const hash of asideSizes.keys()) holds.set(hash, /* @__PURE__ */ new Set(["*"]));
  const pathOf = (hash) => blobPath(sizes.has(hash) ? dir : asideDir, hash);
  let total = [...sizes.values(), ...asideSizes.values()].reduce((sum, size) => sum + size, 0);
  const pins = /* @__PURE__ */ new Map();
  const pin = (hash) => pins.set(hash, (pins.get(hash) ?? 0) + 1);
  const turns = /* @__PURE__ */ new Map();
  const inTurn = (hash, step) => {
    const done = (turns.get(hash) ?? Promise.resolve()).then(step, step);
    const tail = done.catch(() => {
    });
    turns.set(hash, tail);
    void tail.then(() => turns.get(hash) === tail && turns.delete(hash));
    return done;
  };
  const forget = (hash) => inTurn(hash, async () => {
    if (pins.has(hash) || !sizes.has(hash)) return;
    await rm(blobPath(dir, hash), { force: true });
    total -= sizes.get(hash) ?? 0;
    sizes.delete(hash);
  });
  const forgetAside = async (hash) => {
    await rm(blobPath(asideDir, hash), { force: true });
    total -= asideSizes.get(hash) ?? 0;
    asideSizes.delete(hash);
    holds.delete(hash);
  };
  const file = (hash, size) => {
    if (!sizes.has(hash)) total += size;
    sizes.set(hash, size);
  };
  const withFolderMadeIfMissing = (folder, write) => write().catch(async (error) => {
    if (error.code !== "ENOENT") throw error;
    await mkdir(folder, { recursive: true });
    await write();
  });
  const putBytes = async (bytes, mode, pinned) => {
    const hash = sha256(bytes);
    return inTurn(hash, () => filedBytes(hash, bytes, mode, pinned));
  };
  const filedBytes = async (hash, bytes, mode, pinned) => {
    if (sizes.has(hash)) return pinned ? (pin(hash), hash) : hash;
    const temp = join2(dir, `incoming-${randomUUID()}`);
    try {
      await withFolderMadeIfMissing(dir, () => writeFile(temp, bytes, { mode }));
      await chmod(temp, mode & 4095);
      const to = blobPath(dir, hash);
      await withFolderMadeIfMissing(dirname2(to), () => renameWithRetryAsync(temp, to));
    } catch (error) {
      await rm(temp, { force: true });
      throw error;
    }
    file(hash, bytes.length);
    if (pinned) pin(hash);
    return hash;
  };
  const putIfUnchanged = async (absPath, pinned, onRead) => {
    const small = await readIfSmall(absPath, onRead);
    if (small?.moved) return null;
    if (small) return putBytes(small.bytes, small.mode, pinned);
    const temp = join2(dir, `incoming-${randomUUID()}`);
    await mkdir(dir, { recursive: true });
    const before = await stat(absPath);
    const moved = await cloneOrStream(absPath, temp).then(async () => !unchanged(before, await stat(absPath))).catch(async (error) => {
      await rm(temp, { force: true });
      throw error;
    });
    if (moved) {
      await rm(temp, { force: true });
      return null;
    }
    onRead();
    const hash = await hashFile(temp);
    return inTurn(hash, async () => {
      if (sizes.has(hash)) {
        await rm(temp, { force: true });
        if (pinned) pin(hash);
        return hash;
      }
      await mkdir(dirname2(blobPath(dir, hash)), { recursive: true });
      const size = (await stat(temp)).size;
      await renameWithRetryAsync(temp, blobPath(dir, hash));
      file(hash, size);
      if (pinned) pin(hash);
      return hash;
    });
  };
  return {
    async put(absPath, pinned = false, onRead = () => {
    }) {
      for (let read = 0; read < READS_BEFORE_LEAVING_IT; read += 1) {
        const hash = await putIfUnchanged(absPath, pinned, onRead);
        if (hash !== null) return hash;
      }
      return null;
    },
    reference: (absPath) => hashFile(absPath),
    has: (hash) => sizes.has(hash) || asideSizes.has(hash),
    read: (hash) => readChecked(pathOf(hash), hash),
    writeTo: async (hash, root, path, beforeReplace) => cloneOrCopy(pathOf(hash), hash, root, path, beforeReplace),
    async release(held) {
      for (const [hash, path] of held) {
        holds.get(hash)?.delete(path);
        if (holds.get(hash)?.size === 0) await forgetAside(hash);
      }
    },
    async keep(path, absPath, remove) {
      const hash = await hashFile(absPath);
      if (sizes.has(hash)) return;
      if (asideSizes.has(hash)) {
        holds.get(hash).add(path);
        return;
      }
      const to = blobPath(asideDir, hash);
      await mkdir(dirname2(to), { recursive: true });
      const moved = remove && await renameWithRetryAsync(absPath, to).then(
        () => true,
        () => false
      );
      if (!moved) {
        const temp = join2(asideDir, `incoming-${randomUUID()}`);
        await cloneOrStream(absPath, temp).catch(async (error) => {
          await rm(temp, { force: true });
          throw error;
        });
        await renameWithRetryAsync(temp, to);
      }
      const size = (await stat(to)).size;
      asideSizes.set(hash, size);
      total += size;
      holds.set(hash, /* @__PURE__ */ new Set([path]));
    },
    bytes: () => total,
    size: (hash) => sizes.get(hash) ?? 0,
    async drop(hashes) {
      for (const hash of hashes) if (sizes.has(hash)) await forget(hash);
    },
    unpin(hash) {
      const left = (pins.get(hash) ?? 0) - 1;
      if (left > 0) pins.set(hash, left);
      else pins.delete(hash);
    },
    pinned: () => pins.keys(),
    async prune(keep) {
      for (const hash of [...sizes.keys()]) if (!keep.has(hash)) await forget(hash);
      for (const hash of [...asideSizes.keys()]) if (!keep.has(hash)) await forgetAside(hash);
    }
  };
}

// src/history/uncopied.ts
import { extname } from "path";
var MEDIA_EXTENSIONS = /* @__PURE__ */ new Set([
  ".mp4",
  ".mov",
  ".m4v",
  ".webm",
  ".mkv",
  ".avi",
  ".mxf",
  ".m2ts",
  ".mp3",
  ".wav",
  ".aac",
  ".m4a",
  ".flac",
  ".ogg",
  ".opus"
]);
var COPY_NOTHING_ABOVE_BYTES = 64 * 1024 ** 2;
var isUncopiedMedia = (path) => MEDIA_EXTENSIONS.has(extname(path).toLowerCase());
var isUncopied = (path, size) => size > COPY_NOTHING_ABOVE_BYTES || isUncopiedMedia(path);
function uncopiedOnlyHashes(log, sizeOf) {
  const copied = /* @__PURE__ */ new Set();
  const uncopied = /* @__PURE__ */ new Set();
  const note = (path, hash) => {
    if (hash) (isUncopied(path, sizeOf(hash)) ? uncopied : copied).add(hash);
  };
  for (const [path, hash] of log.baseline) note(path, hash);
  for (const entry of log.entries)
    for (const file of entry.files) {
      note(file.path, file.before);
      note(file.path, file.after);
    }
  return [...uncopied].filter((hash) => !copied.has(hash));
}

// src/history/pruneHistories.ts
import { randomUUID as randomUUID3 } from "crypto";
import { readdirSync, renameSync as renameSync2, statSync } from "fs";
import { lstat as lstat2, readdir as readdir3, rm as rm3 } from "fs/promises";
import { tmpdir } from "os";
import { dirname as dirname4, join as join5 } from "path";

// src/history/historyId.ts
import { randomUUID as randomUUID2 } from "crypto";
import { mkdirSync as mkdirSync2, readFileSync, utimesSync } from "fs";
import { mkdir as mkdir2, readFile as readFile2, stat as stat2, utimes } from "fs/promises";
import { basename as basename3, join as join3, resolve } from "path";
import { replaceFileAtomically, replaceFileAtomicallyAsync } from "@hyperframes/core/atomic-file";
var ID_PATH = join3(".hyperframes", "history-id");
var ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var isHistoryId = (name) => ID_SHAPE.test(name);
function readId(projectDir) {
  try {
    const id = readFileSync(join3(projectDir, ID_PATH), "utf-8").trim();
    return ID_SHAPE.test(id) ? id : null;
  } catch {
    return null;
  }
}
async function readIdOffThread(projectDir) {
  try {
    const id = (await readFile2(join3(projectDir, ID_PATH), "utf-8")).trim();
    return ID_SHAPE.test(id) ? id : null;
  } catch {
    return null;
  }
}
async function statOffThread(path) {
  try {
    return await stat2(path);
  } catch (error) {
    const code = error.code;
    if (code === "ENOENT" || code === "ENOTDIR") return void 0;
    throw error;
  }
}
var sameFolder = (a, b) => a.ino === b.ino && a.birthtimeMs === b.birthtimeMs;
async function isRecordedFolder(historyDir, folder) {
  const was = await readRecordOffThread(historyDir);
  if (typeof was?.ino === "number")
    return sameFolder({ ino: was.ino, birthtimeMs: was.born ?? NaN }, folder);
  const unreadableSo0878KeptTheId = typeof was?.dir !== "string";
  if (unreadableSo0878KeptTheId) return true;
  return !await isCopyOf0878Folder(was.dir, basename3(historyDir), folder);
}
function readRecord(historyDir) {
  try {
    return JSON.parse(readFileSync(join3(historyDir, "project.json"), "utf-8"));
  } catch {
    return null;
  }
}
async function readRecordOffThread(historyDir) {
  try {
    return JSON.parse(await readFile2(join3(historyDir, "project.json"), "utf-8"));
  } catch {
    return null;
  }
}
async function isCopyOf0878Folder(recordedDir, id, folder) {
  let there;
  try {
    there = await statOffThread(recordedDir);
  } catch {
    return false;
  }
  return !!there && !sameFolder(there, folder) && await readIdOffThread(recordedDir) === id;
}
async function projectHistoryId(projectDir, historyRoot) {
  const dir = resolve(projectDir);
  const folder = await stat2(dir);
  let id = await readIdOffThread(dir);
  if (!id && await statOffThread(join3(dir, ID_PATH)))
    throw new HistoryIdError(
      `${join3(dir, ID_PATH)} holds no history id this version can read; move it aside to start anew.`
    );
  if (!id || await statOffThread(join3(historyRoot, id)) && !await isRecordedFolder(join3(historyRoot, id), folder)) {
    id = randomUUID2();
    await mkdirOwnedWithinProjectAsync(dir, join3(dir, ".hyperframes"));
    await replaceFileAtomicallyAsync(join3(dir, ID_PATH), `${id}
`);
  }
  await recordProjectOffThread(join3(historyRoot, id), dir, folder);
  return id;
}
var HistoryIdError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "HistoryIdError";
  }
};
var recordOf = (dir, folder) => ({
  dir,
  ino: folder.ino,
  born: folder.birthtimeMs,
  dev: folder.dev
});
var sameRecord = (was, record) => was?.dir === record.dir && was.ino === record.ino && was.born === record.born && was.dev === record.dev;
function markUsed(historyDir) {
  const now = /* @__PURE__ */ new Date();
  try {
    utimesSync(join3(historyDir, "project.json"), now, now);
  } catch {
    return;
  }
}
function recordProject(historyDir, dir, folder) {
  const record = recordOf(dir, folder);
  if (sameRecord(readRecord(historyDir), record)) return markUsed(historyDir);
  mkdirSync2(historyDir, { recursive: true });
  replaceFileAtomically(join3(historyDir, "project.json"), JSON.stringify(record), 420);
}
async function recordProjectOffThread(historyDir, dir, folder) {
  const record = recordOf(dir, folder);
  if (sameRecord(await readRecordOffThread(historyDir), record)) {
    const now = /* @__PURE__ */ new Date();
    await utimes(join3(historyDir, "project.json"), now, now).catch(() => void 0);
    return;
  }
  await mkdir2(historyDir, { recursive: true });
  await replaceFileAtomicallyAsync(join3(historyDir, "project.json"), JSON.stringify(record), 420);
}

// src/history/globalHistoryCap.ts
import { lstat, readdir as readdir2, rm as rm2, statfs } from "fs/promises";
import { join as join4 } from "path";

// src/history/historyLog.ts
import { closeSync, constants as constants2, mkdirSync as mkdirSync3, openSync, writeSync } from "fs";
import { readFile as readFile3 } from "fs/promises";
import { dirname as dirname3 } from "path";
import { replaceFileAtomically as replaceFileAtomically2 } from "@hyperframes/core/atomic-file";
var START = "start";
function parseRecord(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}
async function readLog(file, onUnreadable) {
  let text;
  try {
    text = await readFile3(file, "utf-8");
  } catch {
    return null;
  }
  const log = { baseline: /* @__PURE__ */ new Map(), entries: [], pins: /* @__PURE__ */ new Set() };
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    const record = line ? parseRecord(line) : null;
    if (record) applyRecord(log, record);
    else if (line && index < lines.length - 1) onUnreadable(index + 1);
  });
  return log;
}
function applyRecord(log, record) {
  if (record.type === "baseline") {
    log.baselineLines = (log.baselineLines ?? 0) + 1;
    log.baseline = new Map(Object.entries(record.files));
    log.keepsLedger = record.keepsLedger === true;
  } else if (record.type === "entry") log.entries.push(record.entry);
  else if (record.pinned) log.pins.add(record.id);
  else log.pins.delete(record.id);
}
function saveRecord(file, log, record) {
  let fd;
  try {
    fd = openSync(file, constants2.O_WRONLY | constants2.O_APPEND);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return writeLog(file, log);
  }
  try {
    writeSync(fd, `${JSON.stringify(record)}
`);
    if (record.type === "baseline") log.baselineLines = (log.baselineLines ?? 0) + 1;
  } finally {
    closeSync(fd);
  }
}
function baselineRecord(log) {
  return {
    type: "baseline",
    files: Object.fromEntries(log.baseline),
    ...log.keepsLedger && { keepsLedger: true }
  };
}
function writeLog(file, log) {
  const records2 = [
    baselineRecord(log),
    ...log.entries.map((entry) => ({ type: "entry", entry })),
    ...[...log.pins].map((id) => ({ type: "pin", id, pinned: true }))
  ];
  mkdirSync3(dirname3(file), { recursive: true });
  replaceFileAtomically2(file, records2.map((r) => `${JSON.stringify(r)}
`).join(""), 420);
  log.baselineLines = 1;
}
function applyEntry(manifest, entry, side) {
  for (const file of entry.files) {
    const hash = file[side];
    if (hash === null) manifest.delete(file.path);
    else manifest.set(file.path, hash);
  }
}
function manifestAt(log, point) {
  return point === START ? new Map(log.baseline) : manifestAround(log, point, "after");
}
function manifestAround(log, id, side) {
  const manifest = new Map(log.baseline);
  for (const entry of log.entries) {
    applyEntry(manifest, entry, entry.id === id ? side : "after");
    if (entry.id === id) return manifest;
  }
  return null;
}
function undoneIds(entries) {
  const undone = /* @__PURE__ */ new Set();
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry.undoes && !undone.has(entry.id)) undone.add(entry.undoes);
  }
  return undone;
}
var stepPaths = (entry) => [
  .../* @__PURE__ */ new Set([...entry.files.map((file) => file.path), ...Object.keys(entry.keptInPlace ?? {})])
];
function stepTarget(entries, direction, mine) {
  const undone = undoneIds(entries);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const owns = ownerOf(entries, byId, mine);
  const newestFirst = [...entries].reverse();
  if (direction === "back")
    return newestFirst.find((entry) => !entry.undoes && !undone.has(entry.id) && owns(entry));
  for (const entry of newestFirst) {
    if (!entry.undoes) {
      if (owns(entry)) return void 0;
      continue;
    }
    const target = byId.get(entry.undoes);
    if (mine(entry) && !undone.has(entry.id) && target && !target.undoes) return entry;
  }
  return void 0;
}
function ownerOf(entries, byId, mine) {
  const redoneBy = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const target = entry.undoes ? byId.get(entry.undoes) : void 0;
    if (target?.undoes) redoneBy.set(target.undoes, entry);
  }
  return (entry) => mine(entry) || mine(redoneBy.get(entry.id) ?? entry);
}
function foldOldest(log) {
  const oldest = log.entries[0];
  if (!oldest || log.pins.has(oldest.id)) return false;
  applyEntry(log.baseline, oldest, "after");
  log.entries.shift();
  return true;
}
function referencedHashes(log, current) {
  const keep = /* @__PURE__ */ new Set([...log.baseline.values(), ...current.values()]);
  for (const entry of log.entries)
    for (const file of entry.files) {
      if (file.before) keep.add(file.before);
      if (file.after) keep.add(file.after);
    }
  return keep;
}

// src/history/globalHistoryCap.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
var GLOBAL_HISTORY_CAP_BYTES = 10 * 1024 ** 3;
var GLOBAL_HISTORY_FREE_SHARE = 0.25;
var USE_MARKS = ["project.json", "log.jsonl"];
var BLOB_HASH2 = /^[0-9a-f]{64}$/;
function computeGlobalHistoryCap(freeBytes) {
  if (freeBytes === null || !Number.isFinite(freeBytes)) return GLOBAL_HISTORY_CAP_BYTES;
  const clamped = Math.max(0, freeBytes);
  return Math.min(GLOBAL_HISTORY_CAP_BYTES, Math.floor(clamped * GLOBAL_HISTORY_FREE_SHARE));
}
async function freeDiskBytesAt(dir) {
  try {
    const info = await statfs(dir);
    return Number(info.bavail) * Number(info.bsize);
  } catch {
    return null;
  }
}
async function listEntries(dir) {
  try {
    return await readdir2(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
var inodeKey = (info) => info.nlink > 1n && info.ino !== 0n ? `${info.dev}:${info.ino}` : "";
function accountMeasuredFile(info, inodeRefs) {
  const key = inodeKey(info);
  if (!key) return Number(info.size);
  const prev = inodeRefs.get(key) ?? 0;
  inodeRefs.set(key, prev + 1);
  return prev === 0 ? Number(info.size) : 0;
}
async function measureHistoryRoot(root) {
  let totalBytes = 0;
  const inodeRefs = /* @__PURE__ */ new Map();
  const left = [root];
  while (left.length) {
    const current = left.pop();
    const info = await lstat(current, { bigint: true }).catch(() => null);
    if (!info) continue;
    if (info.isDirectory()) {
      for (const entry of await listEntries(current)) left.push(join4(current, entry.name));
    } else if (info.isFile()) {
      totalBytes += accountMeasuredFile(info, inodeRefs);
    }
  }
  return { totalBytes, inodeRefs };
}
async function lastUsedOffThread(home) {
  const mtime = async (file) => (await statOffThread(join4(home, file)))?.mtimeMs ?? 0;
  return Math.max(...await Promise.all(USE_MARKS.map(mtime)));
}
async function collectShardFiles(shardDir, byHash) {
  for (const item of await listEntries(shardDir)) {
    if (!BLOB_HASH2.test(item.name)) continue;
    const path = join4(shardDir, item.name);
    const info = await lstat(path, { bigint: true }).catch(() => null);
    if (!info?.isFile()) continue;
    const list = byHash.get(item.name) ?? [];
    list.push({ path, size: Number(info.size), inoKey: inodeKey(info) });
    byHash.set(item.name, list);
  }
}
async function storedFilesIn(home) {
  const byHash = /* @__PURE__ */ new Map();
  for (const store of ["blobs", "aside"]) {
    const root = join4(home, store);
    for (const shard of await listEntries(root)) {
      if (shard.isDirectory()) await collectShardFiles(join4(root, shard.name), byHash);
    }
  }
  return byHash;
}
function collectUnreferenced(stored, keep, inodeRefs) {
  let freed = 0;
  const paths = [];
  for (const [hash, files] of [...stored.entries()]) {
    if (keep.has(hash)) continue;
    for (const file of files) {
      paths.push(file.path);
      if (!file.inoKey) {
        freed += file.size;
      } else {
        const left = (inodeRefs.get(file.inoKey) ?? 1) - 1;
        inodeRefs.set(file.inoKey, left);
        if (left <= 0) freed += file.size;
      }
    }
    stored.delete(hash);
  }
  return { freed, paths };
}
async function takeLockOrNull(home) {
  try {
    return await takeHistoryOwnership(home, 0);
  } catch (error) {
    if (error instanceof HistoryBusyError) return null;
    throw error;
  }
}
async function trimOneHistory(home, remaining, capBytes, inodeRefs, dryRun) {
  const release = await takeLockOrNull(home);
  if (!release) return null;
  try {
    const log = await readLog(join4(home, "log.jsonl"), () => {
    });
    if (!log) return null;
    const stored = await storedFilesIn(home);
    const current = log.entries.length ? manifestAt(log, log.entries.at(-1).id) ?? log.baseline : log.baseline;
    return await foldUntilWithinCap(
      home,
      log,
      current,
      stored,
      remaining,
      capBytes,
      inodeRefs,
      dryRun
    );
  } finally {
    await release();
  }
}
async function persistFoldAndUnlink(home, log, foldedEntries, toDelete) {
  if (foldedEntries > 0) writeLog(join4(home, "log.jsonl"), log);
  for (const path of toDelete) await rm2(path, { force: true });
}
async function foldUntilWithinCap(home, log, current, stored, remaining, capBytes, inodeRefs, dryRun) {
  const nextRefs = new Map(inodeRefs);
  const initial = collectUnreferenced(stored, referencedHashes(log, current), nextRefs);
  let freedBytes = initial.freed;
  const toDelete = [...initial.paths];
  let foldedEntries = 0;
  while (remaining - freedBytes > capBytes && log.entries.length > 1 && foldOldest(log)) {
    foldedEntries += 1;
    const step = collectUnreferenced(stored, referencedHashes(log, current), nextRefs);
    freedBytes += step.freed;
    toDelete.push(...step.paths);
  }
  if (freedBytes === 0 && foldedEntries === 0) return null;
  if (!dryRun) await persistFoldAndUnlink(home, log, foldedEntries, toDelete);
  for (const [key, count] of nextRefs) inodeRefs.set(key, count);
  return { freedBytes, foldedEntries };
}
async function rankedCandidates(historyRoot, now) {
  const ids = (await listEntries(historyRoot)).filter((entry) => entry.isDirectory() && isHistoryId(entry.name)).map((entry) => entry.name);
  const dated = await Promise.all(
    ids.map(async (id) => ({ id, lastUsed: await lastUsedOffThread(join4(historyRoot, id)) }))
  );
  return dated.filter((item) => now - item.lastUsed >= DAY_MS).sort((a, b) => a.lastUsed - b.lastUsed);
}
async function pruneHistoryToGlobalCap(historyRoot, {
  now = Date.now(),
  dryRun = false,
  capBytes: explicitCap,
  freeBytes,
  onError = (error) => console.warn("[history] could not cap history:", error),
  budgetMs = Infinity,
  stopped = () => false
} = {}) {
  const started = performance.now();
  if (stopped() || budgetMs <= 0)
    return { totalBefore: 0, totalAfter: 0, capBytes: 0, trimmed: [], finished: false };
  const capBytes = explicitCap ?? computeGlobalHistoryCap(await (freeBytes ? freeBytes() : freeDiskBytesAt(historyRoot)));
  const { totalBytes: totalBefore, inodeRefs } = await measureHistoryRoot(historyRoot);
  if (totalBefore <= capBytes)
    return { totalBefore, totalAfter: totalBefore, capBytes, trimmed: [], finished: true };
  const candidates = await rankedCandidates(historyRoot, now);
  let remaining = totalBefore;
  const trimmed = [];
  for (const { id } of candidates) {
    if (remaining <= capBytes) break;
    if (stopped() || performance.now() - started >= budgetMs)
      return { totalBefore, totalAfter: remaining, capBytes, trimmed, finished: false };
    try {
      const result = await trimOneHistory(
        join4(historyRoot, id),
        remaining,
        capBytes,
        inodeRefs,
        dryRun
      );
      if (result) {
        remaining = Math.max(0, remaining - result.freedBytes);
        trimmed.push({ id, ...result });
      }
    } catch (error) {
      onError(error);
    }
  }
  return { totalBefore, totalAfter: remaining, capBytes, trimmed, finished: true };
}

// src/history/pruneHistories.ts
var DAY_MS2 = 24 * 60 * 60 * 1e3;
var KEEP_GONE_PROJECT_HISTORY_MS = 14 * DAY_MS2;
var LOW_DISK_FREE_BYTES = 5 * 1024 ** 3;
var PRUNED_PREFIX = ".pruned-";
var LAST_PRUNE_FILE = ".last-prune";
function listProjectHistories(historyRoot) {
  return namesIn(historyRoot).filter(isHistoryId).flatMap((id) => {
    const home = join5(historyRoot, id);
    const projectDir = readRecord(home)?.dir;
    if (typeof projectDir !== "string" || readId(projectDir) !== id) return [];
    return [{ id, projectDir, lastUsedMs: lastUsed(home) }];
  });
}
function namesIn(historyRoot) {
  try {
    return readdirSync(historyRoot);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}
async function pruneGoneProjectHistories(historyRoot, options = {}) {
  return (await pruneWithin(historyRoot, options)).pruned;
}
async function pruneWithin(historyRoot, {
  now = Date.now(),
  dryRun = false,
  tempDir = tmpdir(),
  freeBytes,
  onError = (error) => console.warn("[history] could not prune a history:", error),
  budgetMs = Infinity,
  measure = true,
  stopped = () => false
}) {
  const started = performance.now();
  const free = await (freeBytes ? freeBytes() : freeDiskBytesAt(historyRoot));
  const lowDisk = free !== null && free < LOW_DISK_FREE_BYTES;
  const names = namesIn(historyRoot);
  const pruned = [];
  for (const name of names) {
    if (stopped() || performance.now() - started >= budgetMs) return { pruned, finished: false };
    try {
      const gone = await pruneEntry(historyRoot, name, {
        now,
        dryRun,
        tempDir,
        lowDisk,
        measure
      });
      if (gone) pruned.push(gone);
    } catch (error) {
      onError(error);
    }
  }
  return { pruned, finished: true };
}
async function pruneEntry(historyRoot, name, run) {
  if (name.startsWith(PRUNED_PREFIX)) {
    if (!run.dryRun) await rm3(join5(historyRoot, name), { recursive: true, force: true });
    return null;
  }
  return isHistoryId(name) ? pruneOne(historyRoot, name, run) : null;
}
async function pruneOne(historyRoot, id, run) {
  const home = join5(historyRoot, id);
  if (await abandonedProject(home, id, run.now, run.tempDir, run.lowDisk) === null) return null;
  const release = await takeUnlessBusy(home);
  if (!release) return null;
  let taken;
  try {
    taken = await recheckAndMoveAway(historyRoot, id, run);
  } catch (error) {
    await release();
    throw error;
  }
  if (!taken?.trash) await release();
  if (!taken) return null;
  const bytes = await clearAway(taken.trash, home, run.measure);
  return { id, projectDir: taken.projectDir, bytes };
}
async function clearAway(trash, home, measure) {
  const bytes = measure ? await bytesIn(trash ?? home) : 0;
  if (trash) await rm3(trash, { recursive: true, force: true });
  return bytes;
}
async function takeUnlessBusy(home) {
  try {
    return await takeHistoryOwnership(home, 0);
  } catch (error) {
    if (error instanceof HistoryBusyError) return null;
    throw error;
  }
}
async function recheckAndMoveAway(historyRoot, id, { now, dryRun, tempDir, lowDisk }) {
  const home = join5(historyRoot, id);
  const projectDir = await abandonedProject(home, id, now, tempDir, lowDisk);
  if (projectDir === null) return null;
  if (dryRun) return { projectDir, trash: null };
  const trash = join5(historyRoot, `${PRUNED_PREFIX}${id}-${randomUUID3()}`);
  renameSync2(home, trash);
  return { projectDir, trash };
}
async function abandonedProject(home, id, now, tempDir, lowDisk) {
  const record = await readRecordOffThread(home);
  const dir = record?.dir;
  if (typeof dir !== "string") return null;
  if (!lowDisk && now - await lastUsedOffThread(home) < KEEP_GONE_PROJECT_HISTORY_MS && !isSafePath(tempDir, dir))
    return null;
  return await projectGone(dir, id, record?.dev, tempDir) ? dir : null;
}
async function projectGone(dir, id, dev, tempDir) {
  if (!await statOffThread(join5(dir, ID_PATH))) return diskStillHere(dir, dev, tempDir);
  const there = await readIdOffThread(dir);
  return there !== null && there !== id;
}
async function diskStillHere(dir, dev, tempDir) {
  let at = dir;
  let stat6 = await statOffThread(at);
  while (!stat6) {
    if (dirname4(at) === at) return false;
    at = dirname4(at);
    stat6 = await statOffThread(at);
  }
  if (typeof dev === "number") return stat6.dev === dev;
  return at === dir || isSafePath(tempDir, at);
}
function lastUsed(home) {
  const mtime = (file) => statSync(join5(home, file), { throwIfNoEntry: false })?.mtimeMs ?? 0;
  return Math.max(...USE_MARKS.map(mtime));
}
async function bytesIn(dir) {
  let total = 0;
  for (const entry of await readdir3(dir, { withFileTypes: true })) {
    const path = join5(dir, entry.name);
    total += entry.isDirectory() ? await bytesIn(path) : (await lstat2(path)).size;
  }
  return total;
}
async function prunedWithinADay(stamp, now) {
  try {
    const last = Number(await readPlainFile(stamp) ?? "");
    return last <= now && now - last < DAY_MS2;
  } catch {
    return false;
  }
}
var endRunningPrune = /* @__PURE__ */ new Map();
function pruneGoneProjectHistoriesDaily(historyRoot, now, { onError, budgetMs } = {}) {
  const running = endRunningPrune.get(historyRoot);
  if (running) return running;
  const stamp = join5(historyRoot, LAST_PRUNE_FILE);
  let stopped = false;
  let started = false;
  const forget = () => {
    if (endRunningPrune.get(historyRoot) === end) endRunningPrune.delete(historyRoot);
  };
  const done = new Promise((resolve6) => setImmediate(resolve6)).then(() => {
    if (stopped) return true;
    started = true;
    return prunedWithinADay(stamp, now);
  }).then(async (recent) => {
    if (recent) return;
    const started2 = performance.now();
    const run = { now, onError, budgetMs, measure: false, stopped: () => stopped };
    const { finished } = await pruneWithin(historyRoot, run);
    if (!finished) return;
    const left = budgetMs === void 0 ? Infinity : Math.max(0, budgetMs - (performance.now() - started2));
    const capped = await pruneHistoryToGlobalCap(historyRoot, {
      now,
      onError,
      budgetMs: left,
      stopped: () => stopped
    });
    if (capped.finished) await replaceOwnFile(stamp, String(now));
  }).catch((error) => onError?.(error)).finally(forget);
  const end = () => {
    stopped = true;
    if (started) return done;
    forget();
    return Promise.resolve();
  };
  endRunningPrune.set(historyRoot, end);
  return end;
}

// src/helpers/fileReferences.ts
import { sep } from "path";
import { decodeCssEscapes, decodedUrlPath, encodeUrlPath } from "@hyperframes/parsers/asset-paths";
import {
  HTML_ATTRIBUTE_ENTITIES,
  decodeAuthoredAttribute,
  scanHtmlOpeningTags
} from "@hyperframes/parsers/html-attribute-spans";
var escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var SEPARATOR = String.raw`\\{0,2}[\\/]`;
var REFERENCE_START = String.raw`(?<![\w./\\+-])`;
var FILE_END = String.raw`(?![\w-]|\.\w)`;
var ENTITY_SPELLINGS = HTML_ATTRIBUTE_ENTITIES;
var BACKSLASHED = ["'", '"', "`", "$", " ", "(", ")"];
function urlSpellings(char) {
  const encoded = encodeUrlPath(char);
  return encoded === char ? [] : [encoded.replace(/[A-F]/g, (hex) => `[${hex}${hex.toLowerCase()}]`)];
}
function escapedSpellings(char) {
  const spellings = BACKSLASHED.includes(char) ? [escapeRegExp(`&#92;${char}`), escapeRegExp(`&#92;${escapeHtmlReference(char)}`)] : [];
  const scriptSpelling = escapeQuotedReference(char, '"');
  if (scriptSpelling !== char) spellings.push(escapeRegExp(scriptSpelling));
  if (BACKSLASHED.includes(char) && char !== '"') spellings.push(escapeRegExp(`\\${char}`));
  return spellings;
}
function controlSpellings(char) {
  const spellings = /[\t\n\f\r =<>`]/.test(char) ? [`&#${char.codePointAt(0)};`] : [];
  const code = char.charCodeAt(0);
  if (code < 32 || code === 127) spellings.push(escapeRegExp(`\\${code.toString(16)} `));
  return spellings;
}
function referenceSpellings(char) {
  const spellings = [
    escapeRegExp(char),
    ...urlSpellings(char),
    ...ENTITY_SPELLINGS[char] ?? [],
    ...escapedSpellings(char),
    ...controlSpellings(char)
  ];
  return spellings.length === 1 ? spellings[0] : `(?:${spellings.join("|")})`;
}
function escapeHtmlReference(path) {
  return path.replace(/[&"']/g, (char) => ENTITY_SPELLINGS[char][0]);
}
function escapeQuotedReference(path, quote) {
  const escaped = JSON.stringify(path).slice(1, -1);
  return quote === '"' ? escaped : escaped.replace(new RegExp(escapeRegExp(quote), "g"), `\\${quote}`);
}
function escapeRawUrlPath(path) {
  const encodeSpaces = path.startsWith(" ") || path.endsWith(" ");
  return path.replace(/[\s\S]/g, (char) => {
    if (char.charCodeAt(0) < 32 || ":?%#\\".includes(char) || encodeSpaces && char === " ") {
      return encodeUrlPath(char);
    }
    return char;
  });
}
function spellHtml(path, { url, quote }) {
  const escaped = escapeHtmlReference(url ? escapeRawUrlPath(path) : path);
  return ["'", '"'].includes(quote) ? escaped : escaped.replace(/[\t\n\f\r =<>`]/g, (char) => `&#${char.codePointAt(0)};`);
}
function spellScript(path, { quote }) {
  if (!["'", '"', "`"].includes(quote)) return path;
  const escaped = escapeQuotedReference(path, quote);
  return quote === "`" ? escaped.replace(/\$\{/g, "\\${") : escaped;
}
var SPELLINGS = {
  html: spellHtml,
  script: spellScript,
  css: (path, { url }) => url ? encodeUrlPath(path) : path,
  plain: (path) => path
};
var encodesWhole = (reference, oldPath, { url, encodeAll }) => url && (encodeAll || reference !== oldPath && /%[0-9A-Fa-f]{2}/.test(reference));
function spellLike(reference, path, oldPath, context) {
  if (encodesWhole(reference, oldPath, context)) return encodeUrlPath(path);
  return SPELLINGS[context.syntax](path, context);
}
function referenceSyntax(file) {
  if (/\.html$/i.test(file)) return "html";
  if (/\.css$/i.test(file)) return "css";
  if (/\.(?:[cm]?js|jsx|tsx?|json)$/i.test(file)) return "script";
  return "plain";
}
function decodeQuotedReference(text, syntax) {
  if (syntax === "css") return decodeCssEscapes(text);
  if (syntax === "script") {
    const controls = { b: "\b", f: "\f", n: "\n", r: "\r", t: "	" };
    return text.replace(
      /\\(?:u([0-9a-fA-F]{4})|([bfnrt"'`$\\/]))/g,
      (_escaped, hex, char) => {
        if (hex !== void 0) return String.fromCharCode(Number.parseInt(hex, 16));
        return controls[char] ?? char;
      }
    );
  }
  return text;
}
function referencePattern(oldPath, isDirectory) {
  const name = oldPath.split("/").map((segment) => Array.from(segment, referenceSpellings).join("")).join(SEPARATOR);
  const end = isDirectory ? `(?=${SEPARATOR})` : FILE_END;
  return new RegExp(
    String.raw`${REFERENCE_START}(?<lead>(?:\.{1,2}${SEPARATOR}|${SEPARATOR}){0,4})${name}${end}`,
    "g"
  );
}
function rewrittenEntityValue(attr, rewrite) {
  const decoded = decodeAuthoredAttribute(attr.value);
  if (decoded === attr.value) return null;
  let value = escapeHtmlReference(decoded);
  if (!attr.quote)
    value = value.replace(/[\t\n\f\r =<>`]/g, (char) => `&#${char.codePointAt(0)};`);
  const source = `<x ${attr.name}=${attr.quote}${value}${attr.quote}>`;
  const updated = rewrite(source);
  if (updated === source) return null;
  const replacement = scanHtmlOpeningTags(updated)[0].attributes[0];
  if (replacement.kind !== "value") throw new Error("Reference rewrite removed its attribute");
  return replacement.value;
}
function rewriteEntityAttributes(text, rewrite) {
  const parts = [];
  let cursor = 0;
  const values = scanHtmlOpeningTags(text).flatMap(
    (tag) => tag.attributes.flatMap((attr) => attr.kind === "value" ? [attr] : [])
  );
  for (const attr of values) {
    const value = rewrittenEntityValue(attr, rewrite);
    if (value === null) continue;
    parts.push(text.slice(cursor, attr.valueStart), value);
    cursor = attr.valueEnd;
  }
  parts.push(text.slice(cursor));
  return parts.join("");
}
function advancing(regions) {
  let index = 0;
  return (offset) => {
    while (regions[index] && regions[index].end <= offset) index++;
    return regions[index];
  };
}
var inside = (region, offset) => !!region && offset >= region.start;
function matchContext(text, offset, syntax, region, urlRegion) {
  const quote = text[offset - 1] ?? "";
  const matchSyntax = inside(region, offset) ? region.syntax : syntax;
  if (matchSyntax === "script" || !inside(urlRegion, offset))
    return { syntax: matchSyntax, url: false, htmlAttribute: false, encodeAll: false, quote };
  const { htmlAttribute, encodeAll } = urlRegion;
  return { syntax: urlRegion.syntax, url: true, htmlAttribute, encodeAll, quote };
}
function referenceRewriter(oldPath, newPath, isDirectory, existing = []) {
  const oldIdentity = sep === "\\" ? oldPath.replace(/\\/g, "/") : oldPath;
  const pattern = referencePattern(oldPath, isDirectory);
  const around = /* @__PURE__ */ new Map();
  const afterLengths = /* @__PURE__ */ new Set();
  let window = 0;
  for (const path of existing) {
    if (path.length <= oldPath.length) continue;
    for (const start of occurrences(path, oldPath)) {
      const [before, after] = [path.slice(0, start), path.slice(start + oldPath.length)];
      const befores = around.get(after) ?? around.set(after, /* @__PURE__ */ new Map()).get(after);
      (befores.get(before.length) ?? befores.set(before.length, /* @__PURE__ */ new Set()).get(before.length)).add(
        before
      );
      afterLengths.add(after.length);
      window = Math.max(window, path.length * 9);
    }
  }
  const normalized = (text, context, full = false) => {
    let value = text;
    if (context.syntax === "html" || context.htmlAttribute) {
      value = decodeAuthoredAttribute(value);
    }
    value = decodeQuotedReference(value, context.syntax);
    if (context.url) {
      value = value.replace(/\\/g, "/");
      value = full ? decodedUrlPath(value) : decodeWellFormedEscapes(value);
    }
    return sep === "\\" ? value.replace(/\\/g, "/") : value;
  };
  const inLonger = (head, tail) => [...afterLengths].some((after) => {
    const befores = tail.length >= after && around.get(tail.slice(0, after));
    return befores && [...befores].some(
      ([length, set]) => head.length >= length && set.has(head.slice(head.length - length))
    );
  });
  const namesOldPath = (text, offset, match, lead, context) => {
    const end = offset + match.length;
    if (normalized(match.slice(lead.length), context, true) !== oldIdentity) return false;
    if (isDirectory && !normalized(text.slice(end, end + 4), context).startsWith("/")) return false;
    const at = offset + lead.length;
    const head = normalized(text.slice(Math.max(0, at - window), at), context);
    return !inLonger(head, normalized(text.slice(end, end + window), context, context.url));
  };
  return function rewriteText(text, syntax = "html", normalizeEntities = true) {
    if (syntax === "html" && normalizeEntities) {
      text = rewriteEntityAttributes(text, (source) => rewriteText(source, "html", false));
    }
    pattern.lastIndex = 0;
    if (!pattern.test(text)) return text;
    pattern.lastIndex = 0;
    const tags = syntax === "html" ? scanHtmlOpeningTags(text) : [];
    const inlineRegions = tags.filter(
      (tag) => tag.closed && ["script", "style"].includes(tag.name) && tag.rawTextEnd !== null
    ).map((tag) => ({
      start: tag.end,
      end: tag.rawTextEnd,
      syntax: tag.name === "style" ? "css" : "script"
    }));
    const attributes = tags.flatMap(
      (tag) => tag.attributes.flatMap((attr) => attr.kind === "value" ? [attr] : [])
    );
    const cssContexts = syntax === "css" ? [{ start: 0, end: text.length, htmlAttribute: false }] : [
      ...inlineRegions.filter((region) => region.syntax === "css").map((region) => ({ ...region, htmlAttribute: false })),
      ...attributes.filter((attr) => attr.name === "style").map((attr) => ({ ...attr, htmlAttribute: true }))
    ];
    const cssFields = (pattern2) => cssContexts.flatMap(
      (context) => [...text.slice(context.start, context.end).matchAll(pattern2)].map((match) => {
        const prefix = /^(?:url\(\s*|@import\s+)/i.exec(match[0])[0];
        const rest = match[0].slice(prefix.length);
        const delimiter = context.htmlAttribute ? /^(?:["']|&quot;|&#39;|&apos;)/.exec(rest)?.[0] : /^["']/.exec(rest)?.[0];
        const start = context.start + match.index + prefix.length + (delimiter?.length ?? 0);
        return {
          start,
          end: context.start + match.index + match[0].length,
          syntax: "css",
          htmlAttribute: context.htmlAttribute,
          encodeAll: true
        };
      })
    );
    const urlRegions = [
      ...attributes.filter((attr) => ["src", "href", "poster", "xlink:href"].includes(attr.name)).map((attr) => ({
        start: attr.valueStart + (/^[\t\n\f\r ]*/.exec(attr.value)?.[0].length ?? 0),
        end: attr.valueEnd,
        syntax: "html",
        htmlAttribute: true,
        encodeAll: false
      })),
      ...attributes.filter((attr) => attr.name === "srcset").flatMap(
        (attr) => [...attr.value.matchAll(/(^|,)[\t\n\f\r ]*([^,\t\n\f\r ]+)/g)].map((match) => ({
          start: attr.valueStart + match.index + match[0].length - match[2].length,
          end: attr.valueStart + match.index + match[0].length,
          syntax: "html",
          htmlAttribute: true,
          encodeAll: true
        }))
      ),
      ...cssFields(
        /\burl\((?:\s*"(?:\\.|[^"\\])*"\s*|\s*'(?:\\.|[^'\\])*'\s*|(?:\\.|[^)\\])*)\)/gi
      ),
      ...cssFields(/@import\s+(?:"[^"]*"|'[^']*')/gi)
    ].sort((a, b) => a.start - b.start);
    const inlineAt = advancing(inlineRegions);
    const urlAt = advancing(urlRegions);
    return text.replace(pattern, (...args) => {
      const [match, offset] = [args[0], args.at(-3)];
      const { lead } = args.at(-1);
      const urlRegion = urlAt(offset);
      const context = matchContext(text, offset, syntax, inlineAt(offset), urlRegion);
      if (context.url && offset !== urlRegion.start) return match;
      const reference = match.slice(lead.length);
      if (!namesOldPath(text, offset, match, lead, context)) return match;
      return `${lead}${spellLike(reference, newPath, oldPath, context)}`;
    });
  };
}
var canNameFiles = (file) => /\.(html|css|js|jsx|ts|tsx|json|mjs|cjs|md|mdx)$/i.test(file);
var fileNames = (file, text, path, existing = []) => referenceRewriter(path, `${path}\0`, false, existing)(text, referenceSyntax(file)) !== text;
function occurrences(text, part) {
  const at = [];
  for (let i = text.indexOf(part); i >= 0; i = text.indexOf(part, i + 1)) at.push(i);
  return at;
}

// src/history/videoState.ts
import { createHash as createHash3, randomUUID as randomUUID4 } from "crypto";
import { createReadStream as createReadStream2 } from "fs";
import { readFile as readFile4, rename as rename2, stat as stat3 } from "fs/promises";
import { isAbsolute as isAbsolute2, join as join8, resolve as resolve4 } from "path";
import { replaceFileAtomicallyAsync as replaceFileAtomicallyAsync2 } from "@hyperframes/core/atomic-file";

// src/history/artifactCleanup.ts
import { createHash as createHash2 } from "crypto";
import {
  closeSync as closeSync2,
  constants as constants3,
  existsSync,
  fstatSync,
  lstatSync as lstatSync2,
  openSync as openSync2,
  readFileSync as readFileSync2,
  unlinkSync
} from "fs";
import { isAbsolute, join as join6, parse, relative, resolve as resolve2, sep as sep2 } from "path";
import { namesAnotherNetworkRoot } from "@hyperframes/parsers/asset-resolution";
var kinds = ["checks", "snapshots"];
var records = (state, kind) => [
  ...Object.values(state[kind].revisions).flat(),
  ...state[kind].unversioned
];
var protectedRevisions = (state) => /* @__PURE__ */ new Set([state.currentRevision, ...state.renders?.retainedRevisions ?? []]);
var canonicalUnlessOnAnotherShare = (projectDir, path) => namesAnotherNetworkRoot(projectDir, path) ? resolve2(path) : realFilePath(path);
var recordedFileGone = (projectDir, path) => namesAnotherNetworkRoot(projectDir, path) || !existsSync(path);
function spelledInsideArtifactsFolder(projectDir, path, kind) {
  if (!isAbsolute(path) || namesAnotherNetworkRoot(projectDir, path)) return false;
  if (parse(resolve2(path)).root.toLowerCase() !== parse(resolve2(projectDir)).root.toLowerCase())
    return false;
  const parts = resolve2(path).split(sep2).map((part) => part.toLowerCase());
  return parts.some(
    (part, i) => part === ".hyperframes" && parts[i + 1] === "artifacts" && parts[i + 2] === kind && i + 3 < parts.length
  );
}
function managedPath(projectDir, path, kind) {
  if (!spelledInsideArtifactsFolder(projectDir, path, kind)) return false;
  const canonicalProject = realFilePath(resolve2(projectDir));
  const canonicalPath = realFilePath(path);
  const root = join6(canonicalProject, ".hyperframes", "artifacts", kind);
  const rel = relative(root, canonicalPath);
  return isAbsolute(path) && rel !== "" && rel !== ".." && !rel.startsWith(`..${sep2}`) && !isAbsolute(rel) && pinProjectRecord(canonicalProject, relative(canonicalProject, canonicalPath)) === canonicalPath;
}
function updateLatest(state) {
  for (const kind of kinds) {
    const available = records(state, kind).filter((record) => record.status !== "cleaned");
    if (available.some(
      (record) => record.id === state[kind].latest?.id && record.revision === state[kind].latest?.revision
    ))
      continue;
    const latest = available.sort((a, b) => b.createdAt - a.createdAt)[0];
    state[kind].latest = latest ? { revision: latest.revision, id: latest.id } : null;
  }
}
function planArtifactCleanup(projectDir, state, render) {
  const protectedIds = protectedRevisions(state);
  const candidates = [];
  const keepPaths = /* @__PURE__ */ new Set();
  const removable = (record, path, kind) => Boolean(record.revision) && !protectedIds.has(record.revision) && record.createdAt <= render.completedAt && managedPath(projectDir, path, kind);
  for (const kind of kinds) {
    for (const record of records(state, kind)) {
      const path = record.image ?? record.report;
      if (!path || record.status === "cleaned") continue;
      if (removable(record, path, kind)) candidates.push({ kind, record, path });
      else keepPaths.add(canonicalUnlessOnAnotherShare(projectDir, path));
    }
  }
  for (const { kind, record, path } of candidates) {
    if (!keepPaths.has(realFilePath(path))) markCleaned(state, kind, record, path, render.id);
  }
  updateLatest(state);
}
function markCleaned(state, kind, record, path, renderId) {
  (state.pendingArtifactCleanup ??= []).push({
    path,
    hash: record.contentHash,
    revision: record.revision,
    id: record.id,
    kind
  });
  delete record.image;
  delete record.report;
  record.status = "cleaned";
  record.cleanedAfterRender = renderId;
}
function restoreCleaned(state, item) {
  const record = state[item.kind].revisions[item.revision]?.find(
    (candidate) => candidate.id === item.id
  );
  if (record?.status !== "cleaned") return;
  if (item.kind === "checks") record.report = item.path;
  else record.image = item.path;
  delete record.status;
  delete record.cleanedAfterRender;
}
function stillPendingAfterUnlink(item) {
  let descriptor;
  try {
    descriptor = openSync2(item.path, constants3.O_RDONLY | constants3.O_NOFOLLOW);
    const stat6 = fstatSync(descriptor);
    if (!stat6.isFile() || stat6.isSymbolicLink()) return false;
    const hash = createHash2("sha256").update(readFileSync2(descriptor)).digest("hex");
    if (hash !== item.hash) return false;
    const current = lstatSync2(item.path);
    if (current.dev !== stat6.dev || current.ino !== stat6.ino) return false;
    unlinkSync(item.path);
    return false;
  } catch (error) {
    return error.code !== "ENOENT";
  } finally {
    if (descriptor !== void 0) closeSync2(descriptor);
  }
}
function finishArtifactCleanup(projectDir, state) {
  const protectedIds = protectedRevisions(state);
  const referenced = new Set(
    kinds.flatMap(
      (kind) => records(state, kind).flatMap((record) => record.image ?? record.report ?? []).map((path) => canonicalUnlessOnAnotherShare(projectDir, path))
    )
  );
  state.pendingArtifactCleanup = (state.pendingArtifactCleanup ?? []).filter((item) => {
    if (!managedPath(projectDir, item.path, item.kind)) return false;
    const canonicalPath = realFilePath(item.path);
    if (protectedIds.has(item.revision)) {
      restoreCleaned(state, item);
      return false;
    }
    if (state.pendingChanges) return true;
    if (referenced.has(canonicalPath)) return false;
    return stillPendingAfterUnlink({ ...item, path: canonicalPath });
  });
  updateLatest(state);
}

// src/history/snapshotRuns.ts
import {
  closeSync as closeSync3,
  constants as constants4,
  fstatSync as fstatSync2,
  lstatSync as lstatSync3,
  openSync as openSync3,
  mkdirSync as mkdirSync4,
  readFileSync as readFileSync3,
  readdirSync as readdirSync2,
  rmSync as rmSync2,
  ftruncateSync,
  writeSync as writeSync2,
  writeFileSync
} from "fs";
import { dirname as dirname5, join as join7, relative as relative2, resolve as resolve3, sep as sep3 } from "path";
var SNAPSHOT_RUNS_TO_KEEP = 10;
var SNAPSHOT_GRACE_MS = 24 * 60 * 60 * 1e3;
var OWNER = ".capture-owner.json";
var ownedMarkers = /* @__PURE__ */ new Map();
var UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
var rootOf = (project) => join7(resolve3(project), ".hyperframes", "artifacts", "snapshots");
function ordinaryPath(project, path) {
  const root = resolve3(project);
  const rel = relative2(root, path);
  if (rel === ".." || rel.startsWith(`..${sep3}`)) return false;
  let current = root;
  for (const part of rel.split(sep3).filter(Boolean)) {
    current = join7(current, part);
    try {
      if (lstatSync3(current).isSymbolicLink()) return false;
    } catch {
      return false;
    }
  }
  return true;
}
function createSnapshotParents(project, path) {
  let parent = resolve3(project);
  for (const part of relative2(parent, path).split(sep3).filter(Boolean)) {
    parent = join7(parent, part);
    try {
      mkdirSync4(parent);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    }
    if (!ordinaryPath(project, parent)) throw new Error("Snapshot storage must not use symlinks.");
  }
}
function ownSnapshotRun(project, path) {
  const root = rootOf(project);
  if (dirname5(path) !== root || !UUID.test(path.slice(root.length + 1))) return;
  createSnapshotParents(project, root);
  mkdirSync4(path);
  const marker = join7(path, OWNER);
  const fd = openSync3(marker, "wx");
  try {
    writeFileSync(fd, JSON.stringify({ version: 1, pid: process.pid }));
    ownedMarkers.set(marker, fstatSync2(fd));
  } finally {
    closeSync3(fd);
  }
}
function missingFile(error) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
function retainedOutput(path) {
  try {
    lstatSync3(join7(path, ".user-output"));
    return true;
  } catch (error) {
    return !missingFile(error);
  }
}
function processIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return !(error instanceof Error && "code" in error && error.code === "ESRCH");
  }
}
function ownerPid(owner) {
  if (!owner || typeof owner !== "object" || !("pid" in owner)) return null;
  const pid = owner.pid;
  return typeof pid === "number" && Number.isSafeInteger(pid) && pid > 0 ? pid : null;
}
function ordinaryOwner(stat6) {
  return stat6.isFile() && stat6.nlink === 1;
}
function sameOwnerFile(before, current) {
  return current.dev === before.dev && current.ino === before.ino;
}
function openOwner(marker, access) {
  const fd = openSync3(marker, access | (constants4.O_NOFOLLOW ?? 0) | (constants4.O_NONBLOCK ?? 0));
  try {
    const current = fstatSync2(fd);
    const named = lstatSync3(marker);
    if (!ordinaryOwner(current) || !ordinaryOwner(named) || !sameOwnerFile(named, current))
      throw new Error("Snapshot owner changed while opening.");
    return fd;
  } catch (error) {
    closeSync3(fd);
    throw error;
  }
}
function readOwner(marker) {
  const fd = openOwner(marker, constants4.O_RDONLY);
  try {
    return JSON.parse(readFileSync3(fd, "utf8"));
  } finally {
    closeSync3(fd);
  }
}
function releasedOwner(owner) {
  return !!owner && typeof owner === "object" && "released" in owner && owner.released === true && ownerPid(owner) !== null;
}
function liveOwner(path) {
  if (retainedOutput(path)) return true;
  try {
    const marker = join7(path, OWNER);
    const owner = readOwner(marker);
    if (releasedOwner(owner)) return false;
    const pid = ownerPid(owner);
    return pid === null || processIsAlive(pid);
  } catch (error) {
    return !missingFile(error);
  }
}
function recordsOf(state) {
  return [...Object.values(state.snapshots.revisions).flat(), ...state.snapshots.unversioned];
}
function containingRun(root, path) {
  if (!path) return null;
  const name = relative2(root, resolve3(path)).split(sep3)[0];
  return name && UUID.test(name) ? join7(root, name) : null;
}
function keepContainingRun(keep, root, path) {
  const run = containingRun(root, path);
  if (run) keep.add(run);
}
function protectedRuns(root, state, records2) {
  const keep = /* @__PURE__ */ new Set();
  for (const revision of [state.currentRevision, ...state.renders?.retainedRevisions ?? []]) {
    const latest2 = records2.filter((record) => record.revision === revision && record.status !== "cleaned").sort((a, b) => b.createdAt - a.createdAt)[0];
    keepContainingRun(keep, root, latest2?.image);
  }
  const latest = records2.find((record) => record.id === state.snapshots.latest?.id);
  keepContainingRun(keep, root, latest?.image);
  for (const item of state.pendingArtifactCleanup ?? []) keepContainingRun(keep, root, item.path);
  return keep;
}
function runsOnDisk(root) {
  let entries;
  try {
    entries = readdirSync2(root, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.filter((entry) => entry.isDirectory() && UUID.test(entry.name)).flatMap((entry) => {
    const path = join7(root, entry.name);
    try {
      const stat6 = lstatSync3(path);
      return [{ path, stat: stat6 }];
    } catch {
      return [];
    }
  }).sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs || a.path.localeCompare(b.path));
}
function planSnapshotCleanup(project, state, now = Date.now()) {
  const root = rootOf(project);
  if (!ordinaryPath(project, root)) return [];
  const records2 = recordsOf(state);
  const keep = protectedRuns(root, state, records2);
  const runs = runsOnDisk(root);
  for (const run of runs.slice(0, SNAPSHOT_RUNS_TO_KEEP)) keep.add(run.path);
  const pending = [];
  for (const { path, stat: stat6 } of runs) {
    if (keep.has(path) || now - stat6.mtimeMs < SNAPSHOT_GRACE_MS || liveOwner(path)) continue;
    try {
      const run = { path, dev: stat6.dev, ino: stat6.ino, mtimeMs: stat6.mtimeMs };
      if (!unchangedRun(project, run)) continue;
      pending.push(run);
      retireReferences(records2, root, path);
    } catch {
    }
  }
  return pending;
}
function retireReferences(records2, root, path) {
  for (const record of records2) {
    if (containingRun(root, record.image) !== path) continue;
    delete record.image;
    record.status = "cleaned";
  }
}
function unchangedRun(project, run) {
  if (!ordinaryPath(project, run.path)) return false;
  const current = lstatSync3(run.path);
  return current.isDirectory() && current.dev === run.dev && current.ino === run.ino && current.mtimeMs === run.mtimeMs;
}
function finishSnapshotCleanup(project, runs) {
  for (const run of runs) {
    try {
      if (!unchangedRun(project, run) || liveOwner(run.path)) continue;
      rmSync2(run.path, { recursive: true });
    } catch {
    }
  }
}
function releaseSnapshotRun(project, path) {
  const marker = join7(path, OWNER);
  const expected = ownedMarkers.get(marker);
  if (!expected) return;
  try {
    if (dirname5(path) !== rootOf(project) || !ordinaryPath(project, path)) return;
    const fd = openOwner(marker, constants4.O_RDWR);
    try {
      if (!sameOwnerFile(expected, fstatSync2(fd))) return;
      const owner = JSON.parse(readFileSync3(fd, "utf8"));
      if (ownerPid(owner) !== process.pid) return;
      ftruncateSync(fd, 0);
      writeSync2(fd, JSON.stringify({ version: 1, pid: process.pid, released: true }), 0, "utf8");
    } finally {
      closeSync3(fd);
    }
  } catch {
  } finally {
    ownedMarkers.delete(marker);
  }
}
function retainSnapshotOutput(project, path) {
  const root = rootOf(project);
  const run = containingRun(root, path);
  if (!run) return;
  createSnapshotParents(project, resolve3(path));
  try {
    writeFileSync(
      join7(run, ".user-output"),
      "Explicit --output; retained until manual cleanup.\n",
      { flag: "wx" }
    );
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
  }
}

// src/history/videoState.ts
function statePath(dir) {
  const path = pinProjectRecord(dir, ".hyperframes/video-state.json");
  if (!path) throw new Error("Video state must stay inside the project.");
  return path;
}
var collection = () => ({ latest: null, revisions: {}, unversioned: [] });
var emptyState = () => ({
  version: 1,
  historyId: null,
  currentRevision: null,
  pendingChanges: true,
  files: {},
  revisions: {},
  checks: collection(),
  snapshots: collection()
});
async function readState(dir) {
  let text;
  try {
    text = await readFile4(statePath(dir), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return emptyState();
    throw error;
  }
  const state = JSON.parse(text);
  if (state.version !== 1 || !state.checks || !state.snapshots || !state.revisions || !state.files)
    throw new Error("Unsupported video-state schema.");
  return state;
}
var STATE_WAIT_MS = 5e3;
async function rewriteState(dir, update) {
  let state;
  try {
    state = await readState(dir);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    await rename2(statePath(dir), `${statePath(dir)}.invalid-${randomUUID4()}`);
    state = emptyState();
  }
  update(state);
  await replaceFileAtomicallyAsync2(statePath(dir), JSON.stringify(state, null, 2) + "\n", 420);
}
async function updateState(dir, update) {
  const lock = pinProjectRecord(dir, ".hyperframes/video-state-lock");
  if (!lock) throw new Error("Video state lock must stay inside the project.");
  const release = await takeHistoryOwnership(lock, STATE_WAIT_MS);
  const writeHoldingTheLock = rewriteState(dir, update).finally(release);
  let timer;
  const gaveUp = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(
        new Error(
          `The video state did not answer within ${STATE_WAIT_MS} ms. The save may still land later, so save again only through updateState, which waits for it.`
        )
      ),
      STATE_WAIT_MS
    );
  });
  try {
    await Promise.race([writeHoldingTheLock, gaveUp]);
  } finally {
    clearTimeout(timer);
  }
}
async function writeHistoryState(projectDir, historyId, historyDirectory, entries, currentFiles, committedFiles) {
  const blob = (hash) => hash === null ? null : resolve4(historyDirectory, "blobs", hash.slice(0, 2), hash);
  await updateState(projectDir, (state) => {
    if (state.historyId && state.historyId !== historyId) {
      state.checks = collection();
      state.snapshots = collection();
    }
    state.historyId = historyId;
    state.currentRevision = entries.at(-1)?.id ?? null;
    state.pendingChanges = currentFiles.size !== committedFiles.size || [...currentFiles].some(([path, hash]) => committedFiles.get(path) !== hash);
    state.files = Object.fromEntries(
      [...currentFiles].map(([path, hash]) => [path, { hash, content: blob(hash) }])
    );
    state.revisions = Object.fromEntries(
      entries.map((entry) => [entry.id, revisionState(entry, blob)])
    );
    dropArtifactsOfGoneRevisions(state);
  });
}
function revisionState(entry, blob) {
  const targets = entry.targets?.filter(
    (target) => entry.files.some((file) => file.path === target.file)
  );
  return {
    actor: entry.who,
    ...targets?.length && { targets },
    label: entry.label,
    startedAt: entry.startedAt,
    endedAt: entry.endedAt,
    ...entry.undoes && { undoes: entry.undoes },
    ...entry.restoredTo && { restoredTo: entry.restoredTo },
    files: Object.fromEntries(
      entry.files.map((file) => [
        file.path,
        { before: blob(file.before), after: blob(file.after) }
      ])
    )
  };
}
function dropArtifactsOfGoneRevisions(state) {
  const kept = (revision) => Boolean(state.revisions[revision]) || Boolean(state.renders?.retainedRevisions?.includes(revision));
  for (const artifacts of [state.checks, state.snapshots]) {
    for (const revision of Object.keys(artifacts.revisions)) {
      if (!kept(revision)) delete artifacts.revisions[revision];
    }
    if (artifacts.latest?.revision && !state.revisions[artifacts.latest.revision])
      artifacts.latest = null;
  }
}
async function fileHashes(dir) {
  const files = {};
  for (const { path } of (await listProjectFilesAsync(dir)).sort(
    (a, b) => a.path.localeCompare(b.path)
  )) {
    const hash = createHash3("sha256");
    for await (const chunk of createReadStream2(join8(dir, path))) hash.update(chunk);
    files[path] = hash.digest("hex");
  }
  return files;
}
async function beginArtifactCapture(projectDir) {
  const files = await fileHashes(projectDir);
  const state = await readState(projectDir);
  const matches = state.historyId !== null && readId(projectDir) === state.historyId && !state.pendingChanges && Object.entries(state.files).every(([path, file]) => files[path] === file.hash) && Object.keys(files).filter((path) => !path.split("/").some((part) => part.startsWith("."))).every((path) => state.files[path]?.hash === files[path]);
  return {
    revision: matches ? state.currentRevision : null,
    fingerprint: createHash3("sha256").update(JSON.stringify(files)).digest("hex")
  };
}
async function recordArtifact(projectDir, capture, artifact) {
  return recordArtifacts(projectDir, capture, [artifact]);
}
async function recordArtifacts(projectDir, capture, artifactsToRecord) {
  const records2 = [];
  const hashes = /* @__PURE__ */ new Map();
  for (const artifact of artifactsToRecord) {
    const path = artifact.kind === "check" ? artifact.report : artifact.image;
    if (!path || !isAbsolute2(path)) throw new Error("Artifact needs an absolute output path.");
    hashes.set(
      artifact.id,
      createHash3("sha256").update(await readFile4(path)).digest("hex")
    );
  }
  const after = await beginArtifactCapture(projectDir);
  const unchanged2 = after.fingerprint === capture.fingerprint;
  let cleanup = [];
  await updateState(projectDir, (state) => {
    const revision = unchanged2 ? knownRevision(state, capture.revision) : null;
    const attribution = attributionOf(unchanged2, revision);
    for (const artifact of artifactsToRecord) {
      const { kind, ...fields } = artifact;
      const record = {
        ...fields,
        createdAt: Date.now(),
        contentHash: hashes.get(artifact.id),
        revision,
        inputFingerprint: capture.fingerprint,
        inputScope: "local-project-files",
        attribution
      };
      const artifacts = kind === "check" ? state.checks : state.snapshots;
      dropSupersededArtifacts(projectDir, artifacts, artifact);
      const list = revision ? artifacts.revisions[revision] ??= [] : artifacts.unversioned;
      list.push(record);
      records2.push(record);
      artifacts.latest = { revision, id: record.id };
    }
    cleanup = planSnapshotCleanup(projectDir, state);
  });
  finishSnapshotCleanup(projectDir, cleanup);
  return records2;
}
function knownRevision(state, revision) {
  return revision && state.revisions[revision] ? revision : null;
}
function attributionOf(unchanged2, revision) {
  if (!unchanged2) return "inputs-changed";
  return revision ? "recorded-revision" : "unversioned";
}
function supersedes(projectDir, artifact, previous) {
  const path = previous.image ?? previous.report ?? "";
  if (previous.status !== "cleaned" && recordedFileGone(projectDir, path)) return true;
  if (previous.id === artifact.id) return true;
  if (artifact.image && previous.image === artifact.image) return true;
  return Boolean(artifact.report && previous.report === artifact.report);
}
function dropSupersededArtifacts(projectDir, artifacts, artifact) {
  for (const list of [...Object.values(artifacts.revisions), artifacts.unversioned]) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (supersedes(projectDir, artifact, list[i])) list.splice(i, 1);
    }
  }
}
function listsOf(artifacts) {
  return [...Object.values(artifacts.revisions), artifacts.unversioned];
}
async function forgetRecordedArtifacts(projectDir, paths) {
  const gone = new Set(paths.map((path) => resolve4(path)));
  if (gone.size === 0) return;
  await updateState(projectDir, (state) => {
    for (const artifacts of [state.checks, state.snapshots]) {
      for (const list of listsOf(artifacts)) {
        for (let i = list.length - 1; i >= 0; i--) {
          const record = list[i];
          const path = record.image ?? record.report;
          if (path && gone.has(resolve4(path))) list.splice(i, 1);
        }
      }
      if (artifacts.latest && !listsOf(artifacts).some(
        (list) => list.some((record) => record.id === artifacts.latest?.id)
      )) {
        artifacts.latest = null;
      }
    }
  });
}
function artifactDirectory(projectDir, kind) {
  const path = join8(resolve4(projectDir), ".hyperframes", "artifacts", kind, randomUUID4());
  if (kind === "snapshots") ownSnapshotRun(projectDir, path);
  return path;
}
function retainRevision(retained, revision) {
  if (!revision) return [...retained];
  return [revision, ...retained.filter((id) => id !== revision)].slice(0, 2);
}
async function recordRenderSuccess(projectDir, output, status = "completed", capture) {
  const outputFile = await stat3(output);
  if (!outputFile.isFile() && !outputFile.isDirectory() || outputFile.isFile() && outputFile.size === 0)
    throw new Error("Render output is missing or empty.");
  const after = capture ? await beginArtifactCapture(projectDir) : null;
  const record = {
    id: randomUUID4(),
    completedAt: Date.now(),
    output: resolve4(output),
    status
  };
  const unchanged2 = Boolean(capture && after?.fingerprint === capture.fingerprint);
  await updateState(projectDir, (state) => {
    record.revision = unchanged2 ? knownRevision(state, capture?.revision) : null;
    state.renders = {
      latest: record,
      retainedRevisions: retainRevision(state.renders?.retainedRevisions ?? [], record.revision)
    };
    if (outputFile.isFile() && record.revision && !state.pendingChanges)
      planArtifactCleanup(projectDir, state, record);
  });
  await updateState(projectDir, (state) => {
    finishArtifactCleanup(projectDir, state);
  });
  return record;
}
async function finishSnapshotRun(projectDir, path) {
  releaseSnapshotRun(projectDir, path);
  let cleanup = [];
  await updateState(projectDir, (state) => {
    cleanup = planSnapshotCleanup(projectDir, state);
  });
  finishSnapshotCleanup(projectDir, cleanup);
}

// src/history/projectHistory.ts
import { hyperframesCacheDir } from "@hyperframes/core/cache-dir";
var DEFAULT_HISTORY_ROOT = hyperframesCacheDir("history");
var MAX_WINDOW_IDLE_MS = 10 * 6e4;
var UNDO_MODES = ["just-this", "back-to-before", "keep-later-edits"];
var OUTSIDE = { kind: "outside", name: "Outside" };
var OUTSIDE_LABEL = "Changed outside the app";
var RACY_MS = 2e3;
var statOf = (file) => `${file.size}:${file.mtimeMs}:${file.ctimeMs}`;
var fileTimeOf = (file) => Math.max(file.mtimeMs, file.ctimeMs);
var FIRST_COPY_FILE_MS = 1e4;
async function orAfter(work, ms, late) {
  let timer;
  const missed = new Promise((owed) => timer = setTimeout(() => owed(late), ms));
  try {
    return await Promise.race([work, missed]);
  } finally {
    clearTimeout(timer);
  }
}
var startingCopySaving = () => new HistoryRefusedError(
  "starting_copy_saving",
  "The project's starting copy is still being saved; try again in a moment. Nothing was changed."
);
var hashNoVersionHas = () => createHash4("sha256").update(randomUUID5()).digest("hex");
var ADOPT_RETRY_AT_MOST_MS = 3e4;
var FIRST_COPY_SLOTS_IN_PROCESS = 4;
var firstCopiesRunning = 0;
var firstCopiesWaiting = [];
var firstCopyProgress = /* @__PURE__ */ new Set();
async function inFirstCopySlot(copy) {
  if (firstCopiesRunning < FIRST_COPY_SLOTS_IN_PROCESS) firstCopiesRunning += 1;
  else await new Promise((yours) => firstCopiesWaiting.push(yours));
  try {
    return await copy();
  } finally {
    const next = firstCopiesWaiting.shift();
    if (next) next();
    else firstCopiesRunning -= 1;
    for (const restart of firstCopyProgress) restart();
  }
}
function firstCopyOrOwed(copy, ms) {
  let timer;
  let settled = false;
  let owe = () => {
  };
  const owed = new Promise((resolve6) => owe = () => resolve6("changing"));
  const restart = () => {
    clearTimeout(timer);
    if (!settled) timer = setTimeout(owe, ms);
  };
  firstCopyProgress.add(restart);
  restart();
  const work = inFirstCopySlot(() => {
    firstCopyProgress.delete(restart);
    restart();
    return copy();
  });
  const result = Promise.race([work, owed]).finally(() => {
    settled = true;
    clearTimeout(timer);
    firstCopyProgress.delete(restart);
  });
  return { work, result };
}
var MEDIA_LEDGER = ".media/manifest.jsonl";
var KEPT_HIDDEN_PATHS = /* @__PURE__ */ new Set([...STUDIO_SIGNATURE_MANIFEST_PATHS, MEDIA_LEDGER]);
function isHistoryPath(path, ignores) {
  if (ignores?.(path)) return false;
  if (!isRelativeProjectPath(path) || isStudioPrivatePath(path)) return false;
  if (KEPT_HIDDEN_PATHS.has(path)) return true;
  return !path.split("/").some((segment) => segment.startsWith("."));
}
var logFileIn = (home) => join9(home, "log.jsonl");
function listOf(log) {
  const undone = undoneIds(log.entries);
  return log.entries.map((entry) => ({
    ...entry,
    pinned: log.pins.has(entry.id),
    undone: undone.has(entry.id)
  }));
}
function peekOf(log, point) {
  const files = manifestAt(log, point);
  return files && Object.fromEntries(files);
}
function namesBlob(log, hash) {
  for (const kept of log.baseline.values()) if (kept === hash) return true;
  return log.entries.some(
    (entry) => entry.files.some((file) => file.before === hash || file.after === hash)
  );
}
function withoutHiddenPaths(log, ignores) {
  dropUnrecordedPaths(log, ignores);
  return log;
}
var hashIfPresent = (path) => hashFile(path).catch((error) => {
  if (error.code === "ENOENT") return null;
  throw error;
});
function dropKeptOutside(entry, ignores) {
  const kept = Object.entries(entry.keptInPlace ?? {});
  const left = kept.filter(([path]) => isHistoryPath(path, ignores));
  if (left.length === kept.length) return false;
  if (left.length) entry.keptInPlace = Object.fromEntries(left);
  else delete entry.keptInPlace;
  return true;
}
function dropUnrecordedPaths(log, ignores) {
  let dropped = false;
  for (const path of log.baseline.keys())
    if (!isHistoryPath(path, ignores)) dropped = log.baseline.delete(path) || dropped;
  for (const entry of log.entries) {
    dropped = dropKeptOutside(entry, ignores) || dropped;
    const files = entry.files.filter((file) => isHistoryPath(file.path, ignores));
    if (files.length === entry.files.length) continue;
    entry.files = files;
    keepTargetsOfItsFiles(entry);
    dropped = true;
  }
  return dropped;
}
var historyFiles = async (dir, ignores) => (await listProjectFilesAsync(dir)).filter((file) => isHistoryPath(file.path, ignores));
var COPY_LATER_ABOVE_BYTES = 1024 ** 2;
var ADOPTION_SAVE_MS = 2e3;
var sameWho = (a, b) => a.kind === b.kind && a.name === b.name;
function splitAt(change, at, kept) {
  if (at === change.after) return [change, null];
  if (!at || at === change.before || !kept) return [null, change];
  return [
    { ...change, after: at },
    { ...change, before: at }
  ];
}
var isMissingFolder = (error) => ["ENOENT", "ENOTDIR"].includes(error.code ?? "");
async function removeEmptyFolders(dir) {
  let entries;
  try {
    entries = await readdir4(dir, { withFileTypes: true });
  } catch (error) {
    if (isMissingFolder(error)) return;
    throw error;
  }
  for (const entry of entries)
    if (entry.isDirectory()) await removeEmptyFolders(join9(dir, entry.name));
  assertStillWithin(dirname6(dir));
  await rmdir(dir);
}
function fileLeftIn(dir, at, deleted) {
  for (const entry of readdirSync3(dir, { withFileTypes: true })) {
    const path = `${at}/${entry.name}`;
    const left = entry.isDirectory() ? fileLeftIn(join9(dir, entry.name), path, deleted) : deleted.has(path) ? void 0 : path;
    if (left) return left;
  }
  return void 0;
}
async function ignoresCase(dir) {
  const [self, other] = await Promise.all([
    statOffThread(join9(dir, ID_PATH)),
    statOffThread(join9(dir, ID_PATH.toUpperCase()))
  ]);
  return self !== void 0 && other?.ino === self.ino && other.dev === self.dev;
}
async function readOpenedFolder(dir, home) {
  const [folder, id, foldsCase] = await Promise.all([
    statOffThread(dir),
    readIdOffThread(dir),
    ignoresCase(dir)
  ]);
  const recorded = folder !== void 0 && await isRecordedFolder(home, folder);
  return { folder, id, foldsCase, recorded };
}
var blocks = (removed, added) => added.startsWith(`${removed}/`) || removed.startsWith(`${added}/`);
var MAX_TIMER_MS = 2 ** 31 - 1;
var takesWrite = (window, { at, fileTime }) => {
  if (window.idleMs === void 0) return true;
  if (Number.isFinite(window.lastFileTime) && Number.isFinite(fileTime))
    return fileTime - window.lastFileTime <= window.idleMs;
  return at - (window.lastWriteAt ?? at) <= window.idleMs;
};
function chainBackFrom(byAfter, hash) {
  const chain = /* @__PURE__ */ new Map();
  let at = hash;
  let prior = byAfter?.get(at);
  while (prior !== void 0 && !chain.has(at)) {
    chain.set(at, prior);
    at = prior;
    prior = byAfter?.get(at);
  }
  return chain;
}
var SEEN_PER_PATH = 32;
var SeenVersions = class extends Map {
  note(path, hash) {
    const hashes = this.get(path) ?? /* @__PURE__ */ new Set();
    hashes.delete(hash);
    hashes.add(hash);
    const oldest = hashes.values().next().value;
    if (hashes.size > SEEN_PER_PATH && oldest !== void 0) hashes.delete(oldest);
    this.set(path, hashes);
  }
  sawAt(path, hash) {
    return hash && this.get(path)?.has(hash) ? hash : void 0;
  }
};
function addChange(group, path, before, after) {
  const earlier = group.changes.get(path);
  const from = earlier ? earlier.before : before;
  if (from === after) group.changes.delete(path);
  else group.changes.set(path, { path, before: from, after });
}
var targetKey = (target) => JSON.stringify([target.file, target.id, target.hfId, target.selector, target.selectorIndex]);
var keptHash = (kept, path) => Object.hasOwn(kept, path) ? kept[path] : void 0;
function keepTargetsOfItsFiles(entry) {
  const targets = entry.targets?.filter(
    (target) => entry.files.some((file) => file.path === target.file)
  );
  if (targets?.length) entry.targets = targets;
  else delete entry.targets;
  return entry;
}
var TrackedFiles = class extends Map {
  constructor(changed, seen) {
    super();
    this.changed = changed;
    this.seen = seen;
  }
  changed;
  seen;
  set(path, file) {
    const was = super.get(path);
    if (was?.hash !== file.hash || was.stat !== file.stat) this.changed();
    this.seen(path, file.hash);
    return super.set(path, file);
  }
  delete(path) {
    this.changed();
    return super.delete(path);
  }
};
var Engine = class {
  constructor(options, projectId, blobs, { folder, id, foldsCase, recorded }) {
    this.options = options;
    this.projectId = projectId;
    this.blobs = blobs;
    this.dir = resolve5(options.projectDir);
    this.home = join9(options.historyRoot, projectId);
    this.foldsCase = foldsCase;
    if (!folder || id !== projectId || !recorded) throw this.replaced();
    this.folder = { dev: folder.dev, ino: folder.ino, birthtimeMs: folder.birthtimeMs };
  }
  options;
  projectId;
  blobs;
  dir;
  foldsCase;
  folder;
  folderNow = "here";
  home;
  log = { baseline: /* @__PURE__ */ new Map(), entries: [], pins: /* @__PURE__ */ new Set() };
  owesVideoState = true;
  seen = new SeenVersions();
  tracked = new TrackedFiles(
    () => this.owesVideoState = true,
    (path, hash) => this.seen.note(path, hash)
  );
  windows = [];
  outside = null;
  /** A coalescing claim, open until another key, its idle timer, an operation, a window, or another write. */
  claimed = null;
  adopting = /* @__PURE__ */ new Map();
  claimsAsked = /* @__PURE__ */ new Map();
  wentAhead = /* @__PURE__ */ new Set();
  wentAheadBeforeReopen = /* @__PURE__ */ new Set();
  reading = /* @__PURE__ */ new Map();
  /** Bytes a save replaced in a file history holds no copy of yet: its pending first copy may start there. */
  heardBeforeCopy = /* @__PURE__ */ new Map();
  /** Per path and hash an API write left, the hash of the bytes it replaced, until walked or written past. */
  overwritten = /* @__PURE__ */ new Map();
  stopHearing;
  writeToken;
  quietTimer;
  maxTimer;
  notedTimer = null;
  adoptionSaveTimer = null;
  owesAdoptionSave = false;
  listeners = /* @__PURE__ */ new Set();
  tail = Promise.resolve();
  closed = false;
  closing;
  records = (path) => isHistoryPath(path, this.options.ignores);
  historyFiles = () => historyFiles(this.dir, this.options.ignores);
  recordsOnDisk = async (path) => {
    const { ignores } = this.options;
    if (!this.records(path)) return false;
    if (!ignores) return true;
    const at = join9(this.dir, path);
    const found = await lstat3(at).catch(() => null);
    if (!found || found.isSymbolicLink()) return true;
    const [real, root] = await Promise.all([realpath2(at), realpath2(this.dir)]);
    const onDisk = relative3(root, real).split(sep4).join("/");
    return onDisk.startsWith("../") || isAbsolute3(onDisk) || !ignores(onDisk);
  };
  /** A path as the project's disk compares names: folded where `A` and `a` are one name. */
  nameKey(path) {
    return this.foldsCase ? path.toLowerCase() : path;
  }
  get logFile() {
    return logFileIn(this.home);
  }
  latest = 0;
  now() {
    this.latest = Math.max(this.latest, (this.options.now ?? Date.now)());
    return this.latest;
  }
  statSince = /* @__PURE__ */ new Map();
  /** A stat history trusts: one it has seen unchanged for RACY_MS by its own clock; "" until then, so it re-hashes. */
  statKey(file, at) {
    const stat6 = statOf(file);
    if (this.tracked.get(file.path)?.stat === stat6) return stat6;
    const first = this.statSince.get(file.path);
    if (first?.stat !== stat6) {
      this.statSince.set(file.path, { stat: stat6, at });
      return "";
    }
    if (at - first.at < RACY_MS) return "";
    this.statSince.delete(file.path);
    return stat6;
  }
  emptied = /* @__PURE__ */ new Map();
  emptiedSinceLastLook(file) {
    const stat6 = statOf(file);
    if (this.emptied.get(file.path) === stat6) return false;
    this.emptied.set(file.path, stat6);
    return true;
  }
  /** One operation at a time, in order: sweeps, windows and undos never interleave. */
  queue(task) {
    if (this.closed)
      return Promise.reject(new HistoryClosedError("This project's history is closed."));
    const run = this.tail.then(async () => {
      try {
        await this.lookAtFolder();
        return await task();
      } finally {
        if (this.owesVideoState) await this.lookAtFolder().catch(() => void 0);
        if (this.owesVideoState && this.folderNow === "here") {
          this.owesVideoState = false;
          await writeHistoryState(
            this.dir,
            this.projectId,
            this.home,
            this.log.entries,
            this.manifest(),
            manifestAt(this.log, this.log.entries.at(-1)?.id ?? START) ?? /* @__PURE__ */ new Map()
          ).catch((error) => {
            this.owesVideoState = true;
            this.options.onError?.(error);
          });
        }
      }
    });
    this.tail = run.catch(() => void 0);
    return run;
  }
  /** whereFolder off the main thread; folderNow keeps its answer for assertOpen's sync read. */
  async lookAtFolder() {
    const now = await statOffThread(this.dir);
    if (!now) return void (this.folderNow = "gone");
    const same = now.dev === this.folder.dev && sameFolder(now, this.folder);
    this.folderNow = same && await readIdOffThread(this.dir) === this.projectId ? "here" : "replaced";
  }
  /** The folder now, asked on this thread: a write's own check right before it writes, and replacedAtPath. */
  whereFolder() {
    const now = statSync2(this.dir, { throwIfNoEntry: false });
    if (!now) return "gone";
    const same = now.dev === this.folder.dev && sameFolder(now, this.folder);
    return same && readId(this.dir) === this.projectId ? "here" : "replaced";
  }
  async folderAnswer() {
    await this.lookAtFolder();
    return this.folderNow;
  }
  assertWritable() {
    const folder = this.whereFolder();
    if (folder === "gone") throw new Error(`The project folder is gone: ${this.dir}`);
    if (folder === "replaced") throw this.replaced();
  }
  persistLog(record) {
    if (record?.type !== "baseline") this.saveAdoption();
    this.owesVideoState = true;
    if (record) saveRecord(this.logFile, this.log, record);
    else writeLog(this.logFile, this.log);
    if (!existsSync2(join9(this.home, "project.json")))
      recordProject(this.home, this.dir, this.folder);
  }
  replaced() {
    return new HistoryClosedError(`${this.dir} is now another project.`);
  }
  assertOpen() {
    if (this.closed) throw new HistoryClosedError("This project's history is closed.");
    if (this.folderNow === "replaced") throw this.replaced();
  }
  async start() {
    const log = await readLog(
      this.logFile,
      (line) => this.options.onError?.(
        new Error(`History log line ${line} could not be read and was skipped.`)
      )
    );
    if (!log) return this.firstOpen();
    this.takeLog(log);
    this.compactGrownLog();
    await this.reclaimUncopied();
    if (!this.log.keepsLedger) await this.takeInUnnamedLedger();
    const cache = await this.readStatCache();
    const last = this.log.entries.at(-1)?.id ?? START;
    for (const [path, hash] of manifestAt(this.log, last) ?? []) {
      const cached = cache.get(path);
      this.tracked.set(path, { hash, stat: cached?.hash === hash ? cached.stat : "" });
    }
    const left = await this.readAdopting();
    const files = await this.historyFiles();
    const wentAhead = await this.readJson("went-ahead.json", {
      pending: [],
      windows: {}
    });
    this.reopenClosedWindow(wentAhead.windows);
    this.markWentAheadBeforeReopen(wentAhead.pending, left, new Set(files.map((f) => f.path)));
    const unadopted = (file) => left.has(file.path) && !this.tracked.has(file.path);
    this.adoptMediaInBackground(files.filter(unadopted), this.now());
    await this.settleAll();
  }
  /** Pruning keeps only what this log names, so the log on disk must not name more than the one in memory. */
  takeLog(log) {
    const dropped = dropUnrecordedPaths(log, this.options.ignores);
    this.log = log;
    if (dropped) this.persistLog();
  }
  /** Copies an older version took of files that are no longer copied; text and small files are never touched. */
  async reclaimUncopied() {
    await this.blobs.drop(uncopiedOnlyHashes(this.log, (hash) => this.blobs.size(hash)));
  }
  hearWrites() {
    const realDir = realFilePath(this.dir);
    this.stopHearing = onFileOverwritten((absPath, version, bytes) => {
      const after = hashOfVersion(version);
      if (!after || !affectsProjectSignature(realDir, absPath)) return;
      const replaced = hashOfVersion(fileContentVersion(bytes));
      if (!replaced || replaced === after) return;
      const path = relative3(realDir, absPath).split(sep4).join("/");
      if (!this.records(path)) return;
      this.seen.note(path, replaced);
      this.seen.note(path, after);
      this.overwritten.set(
        path,
        chainBackFrom(this.overwritten.get(path), replaced).set(after, replaced)
      );
      if (this.adopting.has(path))
        this.heardBeforeCopy.set(path, (this.heardBeforeCopy.get(path) ?? /* @__PURE__ */ new Set()).add(replaced));
      this.queue(async () => {
        if (!this.blobs.has(replaced) && !isUncopied(path, bytes.length))
          await this.storeBytes(bytes);
      }).catch((error) => this.options.onError?.(error));
    });
  }
  async storeBytes(bytes) {
    const staged = join9(this.home, `overwrote-${randomUUID5()}`);
    await mkdir3(this.home, { recursive: true });
    await writeFile2(staged, bytes);
    try {
      await this.blobs.put(staged);
    } finally {
      await rm4(staged, { force: true });
    }
  }
  /** Read at a state no API write left, with no write heard since `heard`: no walk passes it, so forget the rest. */
  forgetWritesBefore(path, hash, heard) {
    if (this.overwritten.get(path) === heard && !(hash && heard?.has(hash)))
      this.overwritten.delete(path);
  }
  reopenClosedWindow(wentAheadOf) {
    const closed = this.options.closedWindow;
    if (!closed || this.log.entries.some((entry) => entry.id === closed.id)) return;
    const { id, who, label, startedAt, lastWriteAt, idleMs } = closed;
    const lastFileTime = closed.lastWriteFileTime;
    this.windows.push({
      id,
      who,
      label,
      startedAt,
      lastWriteAt,
      lastFileTime,
      idleMs,
      changes: /* @__PURE__ */ new Map(),
      ...wentAheadOf[id] && { wentAheadOf: new Set(wentAheadOf[id]) }
    });
  }
  async takeInUnnamedLedger() {
    const named = (path) => this.log.entries.some((entry) => entry.files.some((file) => file.path === path));
    const ledger = (await this.historyFiles()).find((file) => file.path === MEDIA_LEDGER);
    if (ledger && !this.log.baseline.has(MEDIA_LEDGER) && !named(MEDIA_LEDGER)) {
      const copied = await this.storeIfPresent(MEDIA_LEDGER);
      if (typeof copied === "object") this.log.baseline.set(MEDIA_LEDGER, copied.hash);
      else if (copied === "changing") this.adoptMediaInBackground([ledger], this.now());
    }
    this.log.keepsLedger = true;
    this.persistLog();
  }
  async firstOpen() {
    const sweptAt = this.now();
    const files = await this.historyFiles();
    const copied = files.filter((file) => file.size <= COPY_LATER_ABOVE_BYTES);
    const copies = copied.map(
      (file) => firstCopyOrOwed(() => this.storeIfPresent(file.path, true), this.firstCopyWaitMs(file.path))
    );
    const hashes = await Promise.allSettled(copies.map((copy) => copy.result));
    const late = /* @__PURE__ */ new Map();
    if (await this.folderAnswer() !== "here") throw this.replaced();
    const owed = [];
    copied.forEach((file, i) => {
      const result = hashes[i];
      if (result.status === "rejected") throw result.reason;
      if (result.value === "changing") {
        owed.push(file);
        late.set(file.path, copies[i].work);
      } else if (result.value !== "gone") {
        this.tracked.set(file.path, { hash: result.value.hash, stat: this.statKey(file, sweptAt) });
        this.heardBeforeCopy.delete(file.path);
        result.value.release?.();
      }
    });
    this.log.baseline = this.manifest();
    this.log.keepsLedger = true;
    this.persistLog();
    this.saveStatCache();
    this.adoptMediaInBackground(
      [...owed, ...files.filter((file) => file.size > COPY_LATER_ABOVE_BYTES)],
      sweptAt,
      late
    );
  }
  async untilFirstCopiesLandOrStall() {
    await Promise.all([...this.adopting.values()].map((adoption) => adoption.stepMayBegin));
  }
  /** Files a step went ahead of before the last close, still owed their first copy or gone since. */
  markWentAheadBeforeReopen(pending, adopting, present) {
    for (const path of pending) {
      if (!adopting.has(path)) continue;
      this.tracked.delete(path);
      if (!present.has(path)) {
        this.startUnseen(path, this.log.baseline.get(path) ?? hashNoVersionHas());
        continue;
      }
      this.wentAhead.add(path);
      this.wentAheadBeforeReopen.add(path);
    }
    this.nameAtStart([...this.wentAhead]);
    this.saveWentAhead();
  }
  markWentAhead(paths, group) {
    const fresh = paths.filter((path) => !this.wentAhead.has(path));
    for (const path of fresh) this.wentAhead.add(path);
    this.nameAtStart(fresh);
    if (group && paths.length)
      group.wentAheadOf = /* @__PURE__ */ new Set([...group.wentAheadOf ?? [], ...paths]);
    if (fresh.length || group && paths.length) this.saveWentAhead();
    return paths.length > 0;
  }
  /** Every earlier point names the file, as not kept until its copy lands: no restore deletes it, in any app. */
  nameAtStart(paths) {
    const unnamed = paths.filter((path) => !this.log.baseline.has(path));
    for (const path of unnamed) this.log.baseline.set(path, hashNoVersionHas());
    if (unnamed.length) this.persistLog(baselineRecord(this.log));
  }
  saveWentAhead() {
    if (this.owesAdoptionSave) return this.saveAdoption();
    const windows = this.windows.filter((open2) => open2.wentAheadOf?.size);
    const state = {
      pending: [...this.wentAhead],
      windows: Object.fromEntries(windows.map((open2) => [open2.id, [...open2.wentAheadOf]]))
    };
    this.saveJson("went-ahead.json", this.wentAhead.size || windows.length ? state : null);
  }
  provenanceOf(copied, path) {
    if (!this.wentAhead.has(path)) return "no-step";
    if (typeof copied !== "object" || this.wentAheadBeforeReopen.has(path)) return "unknown";
    return copied.readAfterStep ? "unknown" : "read-before";
  }
  adoptMediaInBackground(files, sweptAt, lateFirstCopies = /* @__PURE__ */ new Map()) {
    let turn = Promise.resolve();
    let stalledAhead = Promise.resolve(false);
    for (const file of files) {
      const late = lateFirstCopies.get(file.path);
      const adoption = this.adopt(file, sweptAt, turn, late);
      const landed = adoption.firstTry.then(() => false);
      const stepMayBegin = late ? Promise.resolve(true) : stalledAhead.then(
        (stalled) => stalled || orAfter(landed, this.firstCopyWaitMs(file.path), true)
      );
      if (!late) [turn, stalledAhead] = [adoption.firstTry, stepMayBegin];
      this.adopting.set(file.path, { ...adoption, stepMayBegin });
    }
    this.saveAdopting();
  }
  firstCopyWaitMs(path) {
    const wait = this.options.firstCopyFileMs;
    return typeof wait === "function" ? wait(path) : wait ?? FIRST_COPY_FILE_MS;
  }
  compactGrownLog() {
    if ((this.log.baselineLines ?? 0) > 1) this.persistLog();
  }
  saveAdopting() {
    if (this.owesAdoptionSave) return this.saveAdoption();
    this.saveJson("adopting.json", this.adopting.size ? [...this.adopting.keys()] : null);
  }
  oweAdoptionSave() {
    this.owesAdoptionSave = true;
    const save = () => void this.queue(async () => this.saveAdoption()).catch(() => {
    });
    this.adoptionSaveTimer ??= setTimeout(save, ADOPTION_SAVE_MS);
    this.adoptionSaveTimer.unref?.();
  }
  /** The baseline first: adopting.json and went-ahead.json stop naming a file only once the baseline holds it. */
  saveAdoption(compact = false) {
    if (this.adoptionSaveTimer) clearTimeout(this.adoptionSaveTimer);
    this.adoptionSaveTimer = null;
    if (!this.owesAdoptionSave) return;
    this.owesAdoptionSave = false;
    if (compact && (this.log.baselineLines ?? 0) > 0) this.persistLog();
    else this.persistLog(baselineRecord(this.log));
    this.saveStatCache();
    this.saveWentAhead();
    this.saveAdopting();
  }
  /** Null removes the file. */
  saveJson(name, value) {
    const file = join9(this.home, name);
    if (value === null) return rmSync3(file, { force: true });
    mkdirSync5(this.home, { recursive: true });
    replaceFileAtomically3(file, JSON.stringify(value), 420);
  }
  /** A file still changing stays named until a whole copy of it lands; the next open retries it. */
  adopt(file, sweptAt, turn, late) {
    let asked = [];
    let wake = () => {
    };
    const owedFromOpen = late !== void 0;
    const tryOnce = async () => {
      const served = asked;
      asked = [];
      const tried = await this.tryAdopting(file, sweptAt, late, owedFromOpen);
      late = void 0;
      for (const answer of served) answer();
      return tried === "over";
    };
    const firstTry = turn.then(tryOnce);
    const ended = firstTry.then(async (done) => {
      for (let tries = 1; !done && !this.closing; tries += 1) {
        const ms = Math.min(SETTLE_MS * 2 ** tries, ADOPT_RETRY_AT_MOST_MS);
        if (!asked.length)
          await new Promise((retry) => {
            const timer = setTimeout(retry, ms);
            timer.unref?.();
            wake = () => {
              clearTimeout(timer);
              retry();
            };
          });
        done = this.closing !== void 0 || await tryOnce();
      }
    });
    const retryNow = () => {
      const next = new Promise((answer) => asked.push(answer));
      wake();
      return Promise.race([ended, next]);
    };
    return { firstTry, ended, retryNow };
  }
  async tryAdopting(file, sweptAt, late, owedFromOpen = false) {
    try {
      if (await this.folderAnswer() !== "here") return "over";
      const first = await late?.catch(() => void 0);
      const fromOpen = typeof first === "object";
      const read = () => this.storeIfPresent(file.path, true);
      const copied = fromOpen ? first : await (owedFromOpen ? inFirstCopySlot(read) : read());
      const provenance = this.provenanceOf(copied, file.path);
      const record = this.queue(async () => {
        if (await this.recordAdopted(file, sweptAt, copied, provenance) === "changing")
          return "changing";
        this.adopting.delete(file.path);
        this.heardBeforeCopy.delete(file.path);
        this.wentAhead.delete(file.path);
        this.oweAdoptionSave();
        if (!this.adopting.size) this.saveAdoption(true);
        if (fromOpen) this.sweepIn(0);
        return "over";
      });
      return await record.finally(() => typeof copied === "object" && copied.release?.());
    } catch (error) {
      if (!(error instanceof HistoryClosedError)) this.options.onError?.(error);
      return "over";
    }
  }
  async recordAdopted(file, sweptAt, first, provenance) {
    if (first === "changing" || await this.folderAnswer() !== "here") return first;
    if (first === "gone") {
      if (provenance !== "no-step") this.startUnseen(file.path, hashNoVersionHas());
      return first;
    }
    if (!first.referenced && !this.blobs.has(first.hash)) return "changing";
    const start = this.adoptedStart(file.path, first, provenance);
    if (provenance === "no-step") this.startSeen(file, sweptAt, start, first.hash);
    else this.startUnseen(file.path, start);
    return first;
  }
  startSeen(file, sweptAt, start, hash) {
    this.tracked.set(file.path, { hash, stat: this.statKey(file, sweptAt) });
    this.log.baseline.set(file.path, start);
    if (start !== hash) addChange(this.outsideGroup(), file.path, start, hash);
    this.oweAdoptionSave();
  }
  /** A file a step went ahead of starts here; its next sweep takes in whatever stands there now. */
  startUnseen(path, start) {
    this.tracked.set(path, { hash: start, stat: "" });
    this.log.baseline.set(path, start);
    this.oweAdoptionSave();
    this.sweepIn(0);
  }
  adoptedStart(path, { hash, heardAtRead }, provenance) {
    if (provenance === "unknown") return hashNoVersionHas();
    const heard = heardAtRead ?? /* @__PURE__ */ new Map();
    const found = this.overwrittenBy(
      { path, before: null, after: hash },
      void 0,
      /* @__PURE__ */ new Set(),
      heard
    );
    return found && this.blobs.has(found) ? found : hash;
  }
  manifest() {
    return new Map([...this.tracked].map(([path, file]) => [path, file.hash]));
  }
  async readStatCache() {
    const files = await this.readJson("stat.json", {});
    return new Map(Object.entries(files ?? {}));
  }
  async readAdopting() {
    return new Set(await this.readJson("adopting.json", []));
  }
  async readJson(name, missing) {
    try {
      return JSON.parse(await readFile5(join9(this.home, name), "utf-8"));
    } catch {
      return missing;
    }
  }
  saveStatCache() {
    const files = JSON.stringify(Object.fromEntries(this.tracked));
    mkdirSync5(this.home, { recursive: true });
    replaceFileAtomically3(join9(this.home, "stat.json"), files, 420);
  }
  copiesNothing(file) {
    if (this.adopting.has(file.path) || isUncopied(file.path, file.size)) return true;
    return this.tracked.get(file.path)?.stat === statOf(file);
  }
  async unsavedBlobBytes() {
    if (await this.folderAnswer() !== "here") return 0;
    const missing = /* @__PURE__ */ new Map();
    for (const file of await this.historyFiles()) {
      if (this.copiesNothing(file)) continue;
      const hash = await hashIfPresent(join9(this.dir, file.path));
      if (hash && !this.blobs.has(hash)) missing.set(hash, file.size);
    }
    return [...missing.values()].reduce((sum, size) => sum + size, 0);
  }
  /**
   * Takes in every write since the last sweep and files each change to its writer. ponytail: always the whole
   * project (a stat per file, a hash only when the stat moved); per-path sweeps if projects reach tens of thousands.
   */
  async sweep(asItStands = /* @__PURE__ */ new Set(), foundBy = Infinity) {
    if (await this.folderAnswer() !== "here") return;
    const sweptAt = this.now();
    const seen = (await this.historyFiles()).filter((file) => !this.adopting.has(file.path));
    const at = Math.min(sweptAt, foundBy);
    const heard = new Map(this.overwritten);
    const present = new Set(seen.map((file) => file.path));
    const removed = [...this.tracked.keys()].filter((path) => !present.has(path)).map((path) => {
      const standing = this.standingAt(path);
      return { fileTime: standing ? fileTimeOf(standing.stat) : void 0, path, file: null };
    });
    const appearedAt = (file) => {
      const blocked = removed.filter((gone) => blocks(this.nameKey(gone.path), this.nameKey(file.path))).map((gone) => gone.fileTime);
      return blocked.includes(void 0) ? void 0 : Math.max(fileTimeOf(file), ...blocked);
    };
    const order = (fileTime) => fileTime ?? Infinity;
    const events = [
      ...removed,
      ...seen.map((file) => ({ fileTime: appearedAt(file), path: file.path, file }))
    ].sort((a, b) => order(a.fileTime) - order(b.fileTime));
    const waitsForQuiet = (path, file, when) => file.size === 0 && asItStands !== "every" && !asItStands.has(path) && !this.windows.some((open2) => takesWrite(open2, when)) && this.emptiedSinceLastLook(file);
    let changed = false;
    let waiting = false;
    for (const { fileTime, path, file } of events) {
      const when = { at, fileTime };
      if (file && waitsForQuiet(path, file, when)) {
        waiting = true;
        continue;
      }
      if (file) {
        this.emptied.delete(path);
        changed = await this.observe(path, this.statKey(file, sweptAt), when) || changed;
        continue;
      }
      const known = this.tracked.get(path);
      this.tracked.delete(path);
      this.forgetWritesBefore(path, null, heard.get(path));
      await this.record(path, known.hash, null, when);
      changed = true;
    }
    if (changed) this.saveStatCache();
    if (waiting) this.sweepIn(SETTLE_MS);
  }
  /** The file's hash once copied in, or why there is none: gone, or still changing through every read. */
  storeIfPresent(path, pin = false) {
    const before = this.reading.get(path) ?? Promise.resolve();
    const read = before.catch(() => {
    }).then(() => this.storeNow(path, pin));
    const turn = read.catch(() => {
    });
    this.reading.set(path, turn);
    void turn.then(() => this.reading.get(path) === turn && this.reading.delete(path));
    return read;
  }
  async storeNow(path, pin = false) {
    try {
      const abs = join9(this.dir, path);
      const { size } = await stat4(abs);
      let readAfterStep;
      let heardAtRead;
      const read = () => {
        readAfterStep = this.wentAhead.has(path) || void 0;
        heardAtRead = new Map(this.overwritten.get(path));
      };
      if (isUncopied(path, size)) {
        const hash2 = await this.blobs.reference(abs);
        read();
        return { hash: hash2, referenced: true, readAfterStep, heardAtRead };
      }
      const hash = await this.blobs.put(abs, pin, read);
      if (hash === null) return "changing";
      const release = pin ? { release: () => this.blobs.unpin(hash) } : {};
      return { hash, ...release, readAfterStep, heardAtRead };
    } catch (error) {
      if (error.code === "ENOENT") return "gone";
      throw error;
    }
  }
  async observe(path, stat6, when) {
    const known = this.tracked.get(path) ?? { hash: null, stat: null };
    if (stat6 && known.stat === stat6) return false;
    const heard = this.overwritten.get(path);
    const copied = await this.storeIfPresent(path);
    if (typeof copied === "string" || await this.folderAnswer() !== "here") return false;
    const { hash } = copied;
    this.tracked.set(path, { hash, stat: stat6 });
    this.forgetWritesBefore(path, hash, heard);
    if (known.hash !== hash) await this.record(path, known.hash, hash, when);
    return known.hash !== hash || known.stat !== stat6;
  }
  async record(path, before, after, when) {
    const endedBeforeThisWrite = this.windows.filter((open2) => !takesWrite(open2, when));
    if (endedBeforeThisWrite.length) await this.commitOutside();
    for (const window2 of endedBeforeThisWrite) await this.endWindow(window2);
    const window = this.windows.at(-1);
    if (window) this.touch(window, when);
    addChange(window ?? this.outsideGroup(), path, before, after);
  }
  /** ponytail: another's write between Studio's write and its sweep folds into Studio's entry (per-write tokens). */
  async claimNow(who, label, paths, { coalesceKey, idleMs, overwrote = {}, targets = [] }, pending = []) {
    await this.sweep(new Set(paths.map((path) => this.logPath(path))));
    const taken = await this.takeClaimed(who, paths, overwrote);
    this.markWentAhead(pending);
    if (!taken.length && pending.length) return this.claimUnseen(who, label, pending);
    if (!taken.length) return this.claimNothing(coalesceKey);
    const held = this.heldFor(coalesceKey, taken);
    if (!held) await this.commitClaim();
    await this.commitPendingUnasked();
    const group = held ?? this.newGroup(who, label);
    for (const change of taken) addChange(group, change.path, change.before, change.after);
    this.markWentAhead(pending, group);
    this.addTargets(group, targets);
    if (coalesceKey) return this.holdClaim(group, coalesceKey, idleMs);
    const entry = await this.commit(group);
    return entry && { id: entry.id };
  }
  addTargets(group, targets) {
    const unique = new Map((group.targets ?? []).map((target) => [targetKey(target), target]));
    for (const target of targets) {
      const normalized = { ...target, file: this.logPath(target.file) };
      if (group.changes.has(normalized.file)) unique.set(targetKey(normalized), normalized);
    }
    group.targets = [...unique.values()];
  }
  /** A claim on files whose first copy is pending only: its entry holds them, so its undo refuses. */
  async claimUnseen(who, label, pending) {
    await this.commitClaim();
    await this.commitPending();
    const group = this.newGroup(who, label);
    this.markWentAhead(pending, group);
    const entry = await this.commit(group);
    return { id: entry.id };
  }
  /** A claim that took nothing still ends a held claim under another key. */
  async claimNothing(coalesceKey) {
    if (coalesceKey !== this.claimed?.key) await this.commitClaim();
    return null;
  }
  async commitPendingUnasked() {
    const asked = [...this.outside?.changes.values() ?? []].filter(
      (change) => this.claimsAsked.has(change.path)
    );
    for (const change of asked) this.outside.changes.delete(change.path);
    try {
      await this.commitPending((path) => this.claimsAsked.has(path));
    } finally {
      if (asked.length) {
        const outside = this.outsideGroup();
        for (const change of asked) outside.changes.set(change.path, change);
      }
    }
  }
  countAsked(paths, step) {
    for (const path of paths) {
      const left = (this.claimsAsked.get(path) ?? 0) + step;
      if (left > 0) this.claimsAsked.set(path, left);
      else this.claimsAsked.delete(path);
    }
  }
  /** Commits every other writer's pending changes, oldest first; open windows stay open. */
  async commitPending(keep = () => false) {
    await this.commitOutside();
    for (const window of [...this.windows]) {
      const cut = [...window.changes.keys()].filter((path) => !keep(path));
      if (cut.length) await this.commitCut(window, cut);
    }
  }
  pendingElsewhere() {
    return Boolean(this.outside?.changes.size) || this.windows.some((open2) => open2.changes.size > 0);
  }
  /** The held claim `taken` continues: same key, each file from its own last change, no held file changed since. */
  heldFor(key, taken) {
    const group = key && this.claimed?.key === key && !this.pendingElsewhere() ? this.claimed.group : null;
    const after = (path, before) => {
      const own = group?.changes.get(path);
      return own ? own.after : before;
    };
    const takenPaths = new Set(taken.map((change) => change.path));
    const untouched = (change) => takenPaths.has(change.path) || (this.tracked.get(change.path)?.hash ?? null) === change.after;
    return group && taken.every((change) => after(change.path, change.before) === change.before) && [...group.changes.values()].every(untouched) ? group : null;
  }
  studioWouldWrite = (path) => isWritableInProject(this.dir, path);
  logPath(path) {
    return relative3(this.dir, resolve5(this.dir, path)).split(sep4).join("/");
  }
  /** Takes `paths`' uncommitted changes from others, cut at what `who` overwrote. */
  async takeClaimed(who, paths, overwrote) {
    const wanted = new Set(paths.map((path) => this.logPath(path)).filter(this.studioWouldWrite));
    const at = new Map(
      Object.entries(overwrote).map(([path, version]) => {
        const logPath = this.logPath(path);
        return [logPath, this.seen.sawAt(logPath, hashOfVersion(version))];
      })
    );
    const others = this.windows.filter((open2) => !sameWho(open2.who, who));
    const groups = this.outside ? [this.outside, ...others] : others;
    const hits = groups.flatMap(
      (group) => [...group.changes.values()].filter((change) => wanted.has(change.path)).map((change) => ({ group, change }))
    );
    const cuts = [];
    const walked = hits.map(() => /* @__PURE__ */ new Set());
    for (const [i, { change }] of hits.entries()) {
      const told = at.get(change.path);
      cuts.push(this.overwrittenBy(change, told, walked[i]) ?? told);
    }
    hits.forEach(({ change }, i) => this.forgetOverwritten(change.path, walked[i]));
    return hits.flatMap(({ group, change }, i) => this.cutOut(group, change, cuts[i]) ?? []);
  }
  /** Walks the server's writes back from `change.after` to the stored bytes they replaced. */
  overwrittenBy(change, told, seen, heard = this.overwritten.get(change.path)) {
    let found;
    for (let hash = change.after; hash; ) {
      if (seen.has(hash)) return void 0;
      seen.add(hash);
      const replaced = heard?.get(hash);
      if (replaced === void 0) break;
      found = hash = replaced;
      if (hash === change.before || hash === told) return hash;
    }
    return found;
  }
  forgetOverwritten(path, hashes) {
    const byAfter = this.overwritten.get(path);
    for (const hash of hashes) byAfter?.delete(hash);
    if (byAfter?.size === 0) this.overwritten.delete(path);
  }
  cutOut(group, change, cut) {
    const [kept, claimed] = splitAt(change, cut, cut !== void 0 && this.blobs.has(cut));
    group.changes.delete(change.path);
    if (kept) group.changes.set(kept.path, kept);
    return claimed;
  }
  /** Commits the window's cut `paths` as their own entry, other files staying: a window holds one change per file,
   * so the writer's next write to a cut file would otherwise span the claimer's edit. */
  async commitCut(window, paths) {
    const part = { ...this.newGroup(window.who, window.label), startedAt: window.startedAt };
    if (window.wentAheadOf) part.wentAheadOf = new Set(window.wentAheadOf);
    for (const path of paths) {
      part.changes.set(path, window.changes.get(path));
      window.changes.delete(path);
    }
    (window.parts ??= /* @__PURE__ */ new Set()).add(part.id);
    window.entry = await this.commit(part);
  }
  holdClaim(group, key, idleMs = this.options.quietMs ?? 2e3) {
    clearTimeout(this.claimed?.timer);
    const timer = Number.isFinite(idleMs) ? setTimeout(() => this.background(() => this.commitClaim()), idleMs) : void 0;
    timer?.unref?.();
    group.lastWriteAt = this.now();
    this.claimed = { group, key, timer };
    return group.changes.size ? { id: group.id } : null;
  }
  async commitClaim() {
    const held = this.claimed;
    this.claimed = null;
    if (!held) return;
    clearTimeout(held.timer);
    await this.commit(held.group);
  }
  outsideGroup() {
    const { quietMs = 2e3, maxGroupMs = 3e4 } = this.options;
    const closeIn = (ms) => {
      const timer = setTimeout(() => this.background(() => this.commitOutside()), ms);
      timer.unref?.();
      return timer;
    };
    if (!this.outside) {
      this.outside = this.newGroup(OUTSIDE, OUTSIDE_LABEL);
      this.maxTimer = closeIn(maxGroupMs);
    }
    clearTimeout(this.quietTimer);
    this.quietTimer = closeIn(quietMs);
    return this.outside;
  }
  newGroup(who, label) {
    return { id: randomUUID5(), who, label, startedAt: this.now(), changes: /* @__PURE__ */ new Map() };
  }
  async commitOutside() {
    if (this.outside?.changes.size) await this.commitClaim();
    clearTimeout(this.quietTimer);
    clearTimeout(this.maxTimer);
    const group = this.outside;
    this.outside = null;
    if (group) await this.commit(group);
  }
  /** A change no version can bring back, for each file the step could not see: older apps refuse its undo too. */
  holdUnseen(group) {
    for (const path of group.wentAheadOf ?? []) {
      if (group.changes.has(path)) continue;
      const unseen = hashNoVersionHas();
      group.changes.set(path, { path, before: unseen, after: unseen });
    }
  }
  keepsEmpty(extra) {
    if (extra.undoes === void 0) return false;
    const target = this.log.entries.find((entry) => entry.id === extra.undoes);
    return extra.keptInPlace !== void 0 || target !== void 0 && !stepPaths(target).length;
  }
  async commit(group, extra = {}) {
    this.holdUnseen(group);
    if (!group.changes.size && !this.keepsEmpty(extra)) return null;
    const pending = this.pendingEntry(group);
    const endedAt = Math.max(pending.endedAt, this.log.entries.at(-1)?.endedAt ?? 0);
    const entry = keepTargetsOfItsFiles({ ...pending, endedAt, ...extra });
    this.log.entries.push(entry);
    try {
      this.persistLog({ type: "entry", entry });
    } catch (error) {
      this.log.entries.pop();
      throw error;
    }
    for (const listener of this.listeners) listener(entry);
    for (const change of group.changes.values()) {
      const walked = /* @__PURE__ */ new Set();
      this.overwrittenBy(change, void 0, walked);
      this.forgetOverwritten(change.path, walked);
    }
    await this.keepWithinBudget();
    return entry;
  }
  keptReplacedHashes() {
    return [
      ...[...this.overwritten.values()].flatMap((byAfter) => [...byAfter.values()]),
      ...[...this.heardBeforeCopy.values()].flatMap((replaced) => [...replaced])
    ];
  }
  /** Stored bytes beyond what the current files need: a project larger than the budget still keeps its history. */
  historyBytes() {
    let current = 0;
    const baseline = [...this.tracked.values()].map((file) => file.hash);
    for (const hash of /* @__PURE__ */ new Set([...baseline, ...this.blobs.pinned(), ...this.keptReplacedHashes()]))
      current += this.blobs.size(hash);
    return this.blobs.bytes() - current;
  }
  async keepWithinBudget() {
    const budget = this.options.budgetBytes ?? 2 * 1024 ** 3;
    let folded = false;
    while (this.historyBytes() > budget) {
      await this.blobs.prune(
        /* @__PURE__ */ new Set([
          ...referencedHashes(this.log, this.manifest()),
          ...this.pendingHashes(),
          ...this.keptReplacedHashes()
        ])
      );
      if (this.historyBytes() <= budget || this.log.entries.length <= 1 || !foldOldest(this.log))
        break;
      folded = true;
    }
    if (folded) this.persistLog();
  }
  /** Hashes only pending changes point at yet, such as a claim's stored cut. */
  pendingHashes() {
    const changes = [...this.windows, this.outside, this.claimed?.group].flatMap((group) => [
      ...group?.changes.values() ?? []
    ]);
    return changes.flatMap((change) => [change.before, change.after]).filter((hash) => hash !== null);
  }
  /** Before an operation or a window: every write is filed and every pending change committed, in write order. */
  async settle() {
    await this.sweep("every");
    await this.commitClaim();
    await this.commitPending();
  }
  /** A watcher saw a write: one sweep per burst takes it in (a deleted folder is reported by its name alone). */
  noteChange(path) {
    const absolute = resolve5(this.dir, path);
    if (this.notedTimer || !affectsProjectSignature(this.dir, absolute)) return;
    if (!this.records(relative3(this.dir, absolute).split(sep4).join("/"))) return;
    this.sweepIn(20);
  }
  sweepIn(ms) {
    if (this.notedTimer || this.closed) return;
    this.notedTimer = setTimeout(() => {
      this.notedTimer = null;
      this.background(() => this.sweep());
    }, ms);
    this.notedTimer.unref?.();
  }
  background(task) {
    this.queue(task).catch((error) => {
      if (!(error instanceof HistoryClosedError)) this.options.onError?.(error);
    });
  }
  beginWindow(who, label, idleMs, exclusive = false) {
    return this.queue(async () => {
      await this.settle();
      const at = this.now();
      if (exclusive) {
        const blocking = this.windows.find(
          (open2) => !sameWho(open2.who, who) && takesWrite(open2, { at })
        );
        if (blocking)
          throw new Error(`${blocking.who.name}'s turn is open; it has to end before yours begins`);
        for (const open2 of [...this.windows])
          if (!takesWrite(open2, { at }) || sameWho(open2.who, who)) await this.endWindow(open2);
      }
      const window = { ...this.newGroup(who, label), idleMs };
      this.windows.push(window);
      this.touch(window, { at: this.now() });
      const close = () => this.queue(() => this.sweepAndEnd(window));
      return { id: window.id, startedAt: window.startedAt, close };
    });
  }
  /** A window with no write for its idleMs ends, so a close that never comes cannot hold every later write. */
  touch(window, { at, fileTime }) {
    window.lastWriteAt = Math.max(window.lastWriteAt ?? at, at);
    if (window.lastFileTime !== void 0 && fileTime !== void 0)
      window.lastFileTime = Math.max(window.lastFileTime, fileTime);
    this.endWhenIdle(window, window.idleMs);
  }
  endWhenIdle(window, delay) {
    clearTimeout(window.idleTimer);
    if (window.idleMs === void 0 || !Number.isFinite(window.idleMs) || delay === void 0)
      return;
    window.idleTimer = setTimeout(
      () => {
        const left = window.idleMs - (this.now() - (window.lastWriteAt ?? this.now()));
        if (left > 0) this.endWhenIdle(window, left);
        else this.background(() => this.sweepAndEnd(window, window.lastWriteAt + window.idleMs));
      },
      Math.min(delay, MAX_TIMER_MS)
    );
    window.idleTimer.unref?.();
  }
  async sweepAndEnd(window, foundBy) {
    await this.sweep(/* @__PURE__ */ new Set(), foundBy);
    return this.endWindow(window);
  }
  /** Commits an open window once; ending it again returns the entry it became. */
  async endWindow(window) {
    if (!this.windows.includes(window)) return window.entry ?? null;
    clearTimeout(window.idleTimer);
    await this.commitClaim();
    this.windows = this.windows.filter((open2) => open2 !== window);
    window.entry = await this.commit(window) ?? window.entry ?? null;
    return window.entry;
  }
  /** Every pending write, open window and outside group, committed: for flush and close. */
  async settleAll() {
    await this.sweep();
    await this.commitClaim();
    for (const window of [...this.windows]) await this.endWindow(window);
    await this.commitOutside();
  }
  /** What took a removed path's place, dating its removal: an entry at the path, or a file at a folder above it. */
  standingAt(path) {
    const parts = path.split("/");
    for (let depth = 1; depth <= parts.length; depth += 1) {
      const at = parts.slice(0, depth).join("/");
      const stat6 = lstatSync4(join9(this.dir, at), { throwIfNoEntry: false });
      if (!stat6) return void 0;
      if (at === path || !stat6.isDirectory()) return { at, stat: stat6 };
    }
    return void 0;
  }
  /** What a write of `path` would have to delete: a file or link at or above it, or a file in a folder at it. */
  inTheWay(path, deleted) {
    const standing = this.standingAt(path);
    if (!standing) return void 0;
    if (standing.stat.isSymbolicLink()) return standing.at;
    if (standing.at === path && !standing.stat.isDirectory()) return void 0;
    const real = realpathSync.native(join9(this.dir, standing.at));
    const at = relative3(realpathSync.native(this.dir), real).split(sep4).join("/");
    if (standing.at !== path) return deleted.has(at) ? void 0 : at;
    return fileLeftIn(real, at, deleted);
  }
  /** Writes `target` (path to hash, null deletes) as one entry of `who`'s. */
  async writeAs(who, label, target, extra) {
    this.assertWritable();
    const candidates = [...target].filter(
      ([path, hash]) => this.studioWouldWrite(path) && (this.tracked.get(path)?.hash ?? null) !== hash
    );
    const onDisk = await Promise.all(candidates.map(([path]) => this.recordsOnDisk(path)));
    const wanted = candidates.filter((_, i) => onDisk[i]);
    const named = await this.stillNamed(wanted);
    const changes = wanted.filter(([path, hash]) => hash !== null || !named.has(path)).sort(([, a], [, b]) => Number(a !== null) - Number(b !== null));
    const setAsideByDeletesFirst = new Set(
      changes.filter(([, hash]) => hash === null).map(([path]) => this.tracked.get(path)?.hash)
    );
    const gone = changes.find(
      ([, hash]) => hash !== null && !this.blobs.has(hash) && !setAsideByDeletesFirst.has(hash)
    );
    if (gone)
      throw notKept(
        `An earlier version of ${gone[0]} is not kept, so this cannot be brought back.`
      );
    const deleted = new Set(changes.filter(([, hash]) => hash === null).map(([path]) => path));
    const blocked = changes.filter(([, hash]) => hash !== null).map(([path]) => this.inTheWay(path, deleted)).find(Boolean);
    if (blocked) throw inTheWay(blocked);
    const group = this.newGroup(who, label);
    this.windows.push(group);
    try {
      for (const [path, hash] of changes) await this.writeProjectFile(path, hash);
      await this.blobs.release(
        changes.flatMap(([path, hash]) => hash ? [[hash, path]] : [])
      );
      await this.sweep();
    } finally {
      this.windows = this.windows.filter((open2) => open2 !== group);
    }
    const leftInPlace = [...named].map((path) => [path, this.tracked.get(path).hash]);
    const kept = { ...extra.keptInPlace, ...Object.fromEntries(leftInPlace) };
    return this.commit(group, { ...extra, ...Object.keys(kept).length && { keptInPlace: kept } });
  }
  async stillNamed(changes) {
    const deleting = changes.flatMap(([path, hash]) => hash === null ? [path] : []);
    const named = /* @__PURE__ */ new Set();
    if (!deleting.length) return named;
    const after = this.filesAfter(changes);
    const existing = [...after].flatMap(([path, hash]) => hash === null ? [] : [path]);
    let pages = this.pagesOf(after);
    while (pages.length) {
      const candidates = deleting.filter((path) => !named.has(path));
      const rescued = await this.namedBy(pages, candidates, existing);
      for (const path of rescued) named.add(path);
      pages = this.pagesOf(new Map(rescued.map((path) => [path, this.tracked.get(path).hash])));
    }
    return named;
  }
  filesAfter(changes) {
    const after = new Map(
      [...this.tracked].map(([path, file]) => [path, file.hash])
    );
    for (const [path, hash] of changes) after.set(path, hash);
    return after;
  }
  pagesOf(files) {
    return [...files].filter(
      (entry) => entry[1] !== null && this.studioWouldWrite(entry[0]) && canNameFiles(entry[0])
    );
  }
  async namedBy(pages, candidates, existing) {
    const found = /* @__PURE__ */ new Set();
    for (const [page, hash] of pages) {
      const text = await this.pageText(page, hash);
      for (const path of candidates) if (fileNames(page, text, path, existing)) found.add(path);
    }
    return [...found];
  }
  async pageText(page, hash) {
    try {
      if (this.blobs.has(hash)) return (await this.blobs.read(hash)).toString("utf-8");
      return readFileSync4(join9(this.dir, page), "utf-8");
    } catch {
      return "";
    }
  }
  /** Writes one project file (null deletes it), first leaving the running operation's receipt for its echo. */
  async writeProjectFile(path, hash) {
    this.assertWritable();
    const absPath = join9(this.dir, path);
    const { writeToken } = this;
    if (writeToken) {
      const version = hash === null ? DELETED_VERSION : hashVersion(hash);
      recordFileWriteReceipt(absPath, { path, version, writeToken });
    }
    const folder = folderWithin(this.dir, path, hash !== null);
    if (!folder) return;
    const at = join9(folder, basename4(path));
    const standing = lstatSync4(at, { throwIfNoEntry: false });
    const uncopied = standing?.isFile() === true && isUncopied(path, standing.size);
    if (hash === null) {
      this.assertWritable();
      await removeWithin(
        folder,
        path,
        uncopied ? (aside) => this.blobs.keep(path, aside, true) : void 0
      );
      return;
    }
    if (uncopied) await this.blobs.keep(path, at, false);
    await removeEmptyFolders(at);
    await this.blobs.writeTo(hash, this.dir, path, () => this.assertWritable());
  }
  entry(id) {
    const entry = this.log.entries.find((candidate) => candidate.id === id);
    if (!entry) throw notKept("That change is no longer kept in this project's history.");
    return entry;
  }
  undoLabel(entry) {
    if (!entry.undoes) return `Undid: ${entry.label}`;
    const original = this.log.entries.find((candidate) => candidate.id === entry.undoes);
    return `Redid: ${original?.label ?? entry.label}`;
  }
  refuseUnseen(entry) {
    const unseen = entry.wentAheadOf ?? [];
    if (unseen.some((path) => this.adopting.has(path))) throw startingCopySaving();
    if (unseen.length)
      throw notKept(
        `An earlier version of ${unseen[0]} is not kept, so this cannot be brought back.`
      );
  }
  async undoNow(id, who, mode) {
    const entry = this.entry(id);
    this.refuseUnseen(entry);
    const hashOf = (path) => this.tracked.get(path)?.hash ?? null;
    const steps = this.stepsOf(entry);
    const changed = steps.filter((step) => hashOf(step.path) !== step.holds);
    if (changed.length && !mode) return { ok: false, conflict: this.conflict(entry, changed) };
    if (mode === "back-to-before") {
      const index = this.log.entries.indexOf(entry);
      const point = index > 0 ? this.log.entries[index - 1].id : START;
      return {
        ok: true,
        entry: await this.restoreNow(point, who, `Went back to before: ${entry.label}`)
      };
    }
    const taken = steps.filter((step) => mode !== "keep-later-edits" || !changed.includes(step));
    const inPlace = taken.flatMap(
      (step) => step.to !== null && hashOf(step.path) === step.to ? [[step.path, step.to]] : []
    );
    return {
      ok: true,
      entry: await this.writeAs(
        who,
        this.undoLabel(entry),
        new Map(taken.map((step) => [step.path, step.to])),
        {
          undoes: id,
          ...entry.targets && { targets: entry.targets },
          ...inPlace.length && { keptInPlace: Object.fromEntries(inPlace) }
        }
      )
    };
  }
  /** Each file a step over `entry` writes, what it writes there, and what the file must still hold so the step undoes
   * nobody's later work: the entry's own files, and the files an undo that kept them left (back to the original's). */
  stepsOf(entry) {
    const redoKept = this.keptByRedo(entry);
    const own = entry.files.map((file) => ({
      path: file.path,
      to: file.before,
      holds: keptHash(redoKept, file.path) ?? file.after
    }));
    const original = entry.undoes ? this.log.entries.find((e) => e.id === entry.undoes) : void 0;
    const left = entry.keptInPlace ?? {};
    const kept = Object.keys(left).flatMap((path) => {
      const file = original?.files.find((change) => change.path === path);
      return file ? [{ path, to: file.after, holds: left[path] }] : [];
    });
    return [...own, ...kept];
  }
  /** What the redo of `entry` now in effect left in place of its changes, path to hash; empty when it kept none. */
  keptByRedo(entry) {
    const undone = undoneIds(this.log.entries);
    const undoOf = (id) => this.log.entries.find((e) => e.id === id)?.undoes;
    const redo = [...this.log.entries].reverse().find((e) => e.undoes !== void 0 && !undone.has(e.id) && undoOf(e.undoes) === entry.id);
    return redo?.keptInPlace ?? {};
  }
  next(direction, who) {
    const mine = (author) => sameWho(author, who) || sameWho(author, OUTSIDE);
    const writes = (paths) => [...paths].some(this.studioWouldWrite);
    const pending = [...[...this.windows].reverse(), this.outside, this.claimed?.group].find(
      (group) => group && writes([...group.changes.keys(), ...group.wentAheadOf ?? []]) && mine(group.who)
    );
    if (pending) return direction === "back" ? this.pendingEntry(pending) : void 0;
    const everyone = this.options.undoScope === "everyone";
    const ofOpenTurn = (entry) => this.windows.some((open2) => open2.parts?.has(entry.id));
    return stepTarget(
      this.log.entries,
      direction,
      (entry) => writes(stepPaths(entry)) && (mine(entry.who) || everyone && !ofOpenTurn(entry))
    );
  }
  /** A pending group as the entry it becomes once committed (a window's part gets a fresh id). */
  pendingEntry(group) {
    const files = [...group.changes.values()].sort((a, b) => a.path.localeCompare(b.path));
    const { id, who, label, startedAt, lastWriteAt } = group;
    return {
      id,
      who,
      label,
      startedAt,
      endedAt: lastWriteAt ?? this.now(),
      files,
      ...group.targets?.length && { targets: group.targets },
      ...group.wentAheadOf?.size && { wentAheadOf: [...group.wentAheadOf].sort() }
    };
  }
  conflict(entry, changed) {
    const paths = new Set(changed.map((file) => file.path));
    const after = this.log.entries.slice(this.log.entries.indexOf(entry) + 1);
    const newer = after.filter((later) => later.files.some((file) => paths.has(file.path)));
    return { files: [...paths], newer: newer.map((later) => later.id) };
  }
  async restoreNow(point, who, label) {
    const files = manifestAt(this.log, point);
    if (!files) throw notKept("That point is no longer kept in this project's history.");
    const target = new Map(
      [...this.tracked.keys()].map((path) => [path, null])
    );
    for (const [path, hash] of files) target.set(path, hash);
    if (this.adopting.size > 0 && (point === START || this.wentAhead.size > 0))
      throw startingCopySaving();
    const isProjectFile = (path) => !KEPT_HIDDEN_PATHS.has(path);
    const keepsAny = [...target].some(([path, hash]) => hash !== null && isProjectFile(path));
    if ([...this.tracked.keys()].some(isProjectFile) && !keepsAny) {
      throw new HistoryRefusedError(
        "removes_every_file",
        "Restoring this point would remove every file in this project, so nothing was changed."
      );
    }
    return this.writeAs(who, label, target, { restoredTo: point });
  }
  /** Settles, then runs `task` with its writes labelled `writeToken`. */
  operation(writeToken, task) {
    return this.queue(async () => {
      await this.settle();
      this.writeToken = writeToken;
      try {
        return await task();
      } finally {
        this.writeToken = void 0;
      }
    });
  }
  pointLabel(point) {
    return point === START ? "the start" : this.entry(point).label;
  }
  api() {
    return {
      projectId: this.projectId,
      beginWindow: async (who, label, options = {}) => {
        await this.untilFirstCopiesLandOrStall();
        const window = await this.beginWindow(
          who,
          label,
          options.idleMs ?? this.options.maxGroupMs ?? 3e4,
          options.exclusive === true
        );
        const group = this.windows.find((open2) => open2.id === window.id);
        this.markWentAhead([...this.adopting.keys()], group);
        return window;
      },
      unsavedBlobBytes: () => this.unsavedBlobBytes(),
      claim: async (who, label, paths, options = {}) => {
        const owed = (path) => this.adopting.get(this.logPath(path));
        const named = paths.map((path) => this.logPath(path));
        this.countAsked(named, 1);
        let queued = false;
        try {
          await Promise.all(
            paths.map(
              (path) => orAfter(
                Promise.resolve(owed(path)?.retryNow()),
                this.firstCopyWaitMs(this.logPath(path)),
                void 0
              )
            )
          );
          const pending = paths.filter(owed).map((path) => this.logPath(path));
          queued = true;
          return this.queue(() => {
            this.countAsked(named, -1);
            return this.claimNow(who, label, paths, options, pending);
          });
        } finally {
          if (!queued) this.countAsked(named, -1);
        }
      },
      noteChange: (path) => {
        if (!this.closed) this.noteChange(path);
      },
      list: () => {
        this.assertOpen();
        return listOf(this.log);
      },
      step: (direction, who, { writeToken } = {}) => this.operation(writeToken, async () => {
        const target = this.next(direction, who);
        if (target) this.refuseUnseen(target);
        return target ? this.undoNow(target.id, who) : { ok: true, entry: null };
      }),
      undo: (id, { who, mode, writeToken }) => this.operation(writeToken, () => this.undoNow(id, who, mode)),
      restore: (point, who, { writeToken } = {}) => this.operation(
        writeToken,
        () => this.restoreNow(point, who, `Restored: ${this.pointLabel(point)}`)
      ),
      peek: (point) => {
        this.assertOpen();
        return peekOf(this.log, point);
      },
      checkout: (entryId, side, emptyDir) => this.queue(async () => {
        this.entry(entryId);
        if (this.folderNow === "gone") throw new Error(`The project folder is gone: ${this.dir}`);
        const dest = resolve5(emptyDir);
        if (isWithin(this.dir, dest))
          throw new Error(`Checkout writes outside the project only: ${dest}`);
        if ((await readdir4(dest).catch(missingIsEmpty)).length > 0)
          throw new Error(`Checkout writes into an empty folder only: ${dest}`);
        const files = manifestAround(this.log, entryId, side);
        for (const [path, hash] of files)
          if (!this.blobs.has(hash))
            throw notKept(`The version of ${path} from then is not kept.`);
        try {
          await mkdir3(dest, { recursive: true });
          for (const [path, hash] of files) await this.blobs.writeTo(hash, dest, path);
        } catch (error) {
          for (const name of await readdir4(dest).catch(() => []))
            await rm4(join9(dest, name), { recursive: true, force: true });
          throw error;
        }
      }),
      next: (direction, who) => {
        this.assertOpen();
        return this.next(direction, who);
      },
      readBlob: async (hash) => {
        this.assertOpen();
        if (!namesBlob(this.log, hash)) throw new Error("That is not a history blob.");
        return this.blobs.read(hash);
      },
      pin: (id, pinned) => {
        this.assertOpen();
        this.entry(id);
        if (pinned) this.log.pins.add(id);
        else this.log.pins.delete(id);
        this.persistLog({ type: "pin", id, pinned });
      },
      onEntry: (listener) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
      },
      checkpoint: () => this.queue(() => this.settle()),
      flush: () => this.queue(() => this.settleAll()),
      replacedAtPath: () => this.whereFolder() === "replaced",
      replacedNow: async () => await this.folderAnswer() === "replaced",
      close: () => this.closing ??= (async () => {
        const owed = [...this.adopting.values()];
        for (const adoption of owed) void adoption.retryNow();
        await Promise.all(owed.map((adoption) => adoption.ended));
        this.saveAdoption();
        if (this.notedTimer) clearTimeout(this.notedTimer);
        this.stopHearing?.();
        const settled = this.queue(() => this.settleAll());
        this.closed = true;
        await settled;
      })()
    };
  }
};
function isWithin(dir, path) {
  let probe = resolve5(path);
  while (!existsSync2(probe) && dirname6(probe) !== probe) probe = dirname6(probe);
  const rel = relative3(realpathSync.native(dir), realpathSync.native(probe));
  return rel === "" || rel !== ".." && !rel.startsWith(`..${sep4}`) && !isAbsolute3(rel);
}
function missingIsEmpty(error) {
  if (error.code === "ENOENT") return [];
  throw error;
}
var HistoryClosedError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "HistoryClosedError";
  }
};
async function openProjectHistory(options) {
  if (!await statOffThread(options.projectDir))
    throw new HistoryClosedError(`${options.projectDir} is gone or now another project.`);
  const projectId = await projectHistoryId(options.projectDir, options.historyRoot);
  const release = await takeHistoryOwnership(
    join9(options.historyRoot, projectId),
    options.ownerWaitMs ?? 5e3,
    options.ownerUrl
  );
  try {
    const blobs = await openBlobStore(join9(options.historyRoot, projectId, "blobs"));
    const closedWindow = options.closedWindowAfterOwnership?.() ?? options.closedWindow;
    const opened = await readOpenedFolder(
      resolve5(options.projectDir),
      join9(options.historyRoot, projectId)
    );
    const engine = new Engine({ ...options, closedWindow }, projectId, blobs, opened);
    await engine.queue(async () => {
      await engine.start();
      engine.hearWrites();
    });
    const endPrune = pruneGoneProjectHistoriesDaily(options.historyRoot, engine.now(), {
      onError: options.onError,
      budgetMs: options.pruneGoneProjectsBudgetMs
    });
    const api = engine.api();
    return {
      ...api,
      close: () => api.close().finally(endPrune).finally(release)
    };
  } catch (error) {
    await release();
    throw error;
  }
}
async function readProjectHistory(options) {
  const dir = resolve5(options.projectDir);
  const id = await readIdOffThread(dir);
  const home = id && await isRecordedFolder(join9(options.historyRoot, id), await stat4(dir)) ? join9(options.historyRoot, id) : null;
  const read = home && await readLog(logFileIn(home), () => {
  });
  const log = withoutHiddenPaths(
    read || { baseline: /* @__PURE__ */ new Map(), entries: [], pins: /* @__PURE__ */ new Set() },
    options.ignores
  );
  return {
    list: () => listOf(log),
    peek: (point) => peekOf(log, point),
    readBlob: async (hash) => {
      if (!home || !namesBlob(log, hash)) throw new Error("That is not a history blob.");
      return readBlob(join9(home, "blobs"), hash);
    }
  };
}

// src/history/reclaimUncopied.ts
import { readdirSync as readdirSync4 } from "fs";
import { rm as rm5, stat as stat5 } from "fs/promises";
import { join as join10 } from "path";
function historyIds(historyRoot) {
  try {
    return readdirSync4(historyRoot).filter(isHistoryId);
  } catch {
    return [];
  }
}
function namedHashes(log) {
  const hashes = new Set(log.baseline.values());
  for (const entry of log.entries) {
    for (const file of entry.files) {
      if (file.before) hashes.add(file.before);
      if (file.after) hashes.add(file.after);
    }
  }
  return hashes;
}
async function blobSizes(blobs, hashes) {
  const sizes = /* @__PURE__ */ new Map();
  for (const hash of hashes)
    sizes.set(hash, (await stat5(blobPath(blobs, hash)).catch(() => null))?.size ?? 0);
  return sizes;
}
async function reclaimOne(home, dryRun) {
  const log = await readLog(join10(home, "log.jsonl"), () => {
  });
  if (!log) return 0;
  const blobs = join10(home, "blobs");
  const sizes = await blobSizes(blobs, namedHashes(log));
  let bytes = 0;
  for (const hash of uncopiedOnlyHashes(log, (known) => sizes.get(known) ?? 0)) {
    const size = sizes.get(hash) ?? 0;
    if (size === 0) continue;
    bytes += size;
    if (!dryRun) await rm5(blobPath(blobs, hash), { force: true });
  }
  return bytes;
}
async function reclaimUncopiedBlobs(historyRoot, { dryRun = false, onError, ids } = {}) {
  const reclaimed = [];
  const only = ids ? new Set(ids) : null;
  for (const id of historyIds(historyRoot)) {
    if (only && !only.has(id)) continue;
    const home = join10(historyRoot, id);
    let release;
    try {
      release = await takeHistoryOwnership(home, 0);
      const bytes = await reclaimOne(home, dryRun);
      if (bytes > 0) reclaimed.push({ id, bytes });
    } catch (error) {
      if (!(error instanceof HistoryBusyError)) onError?.(error);
    } finally {
      await release?.();
    }
  }
  return reclaimed;
}

// src/history/historyCache.ts
function historyCache(open2) {
  const histories = /* @__PURE__ */ new Map();
  const get = async (projectDir) => {
    let cached = histories.get(projectDir);
    if (!cached) histories.set(projectDir, cached = open2(projectDir));
    const opened = await cached;
    if (!opened || !await opened.replacedNow()) return opened;
    const reopen = () => open2(projectDir);
    if (histories.get(projectDir) === cached)
      histories.set(projectDir, opened.close().then(reopen, reopen));
    return get(projectDir);
  };
  return {
    get,
    /** The history if one was opened, without opening it. */
    peek: (projectDir) => histories.get(projectDir),
    forget: (projectDir) => histories.delete(projectDir),
    closeAll: () => Promise.all(
      [...histories.values()].map((opened) => opened.then((history) => history?.close()))
    )
  };
}

export {
  referenceSyntax,
  referenceRewriter,
  canNameFiles,
  REFUSAL_REASONS,
  HistoryRefusedError,
  onRestoredInPlace,
  isUncopiedMedia,
  isHistoryId,
  HistoryIdError,
  START,
  stepPaths,
  GLOBAL_HISTORY_CAP_BYTES,
  GLOBAL_HISTORY_FREE_SHARE,
  computeGlobalHistoryCap,
  pruneHistoryToGlobalCap,
  KEEP_GONE_PROJECT_HISTORY_MS,
  LOW_DISK_FREE_BYTES,
  listProjectHistories,
  pruneGoneProjectHistories,
  retainSnapshotOutput,
  beginArtifactCapture,
  recordArtifact,
  recordArtifacts,
  forgetRecordedArtifacts,
  artifactDirectory,
  recordRenderSuccess,
  finishSnapshotRun,
  DEFAULT_HISTORY_ROOT,
  MAX_WINDOW_IDLE_MS,
  UNDO_MODES,
  HistoryClosedError,
  openProjectHistory,
  readProjectHistory,
  reclaimUncopiedBlobs,
  historyCache
};
