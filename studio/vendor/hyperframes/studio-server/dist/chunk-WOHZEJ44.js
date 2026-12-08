import {
  pinProjectRecord,
  realFilePath
} from "./chunk-R6DRVCJT.js";

// src/history/ownerLock.ts
import { execFile } from "child_process";
import { randomUUID } from "crypto";
import { constants } from "fs";
import { link, mkdir, open, readFile, rm, stat, writeFile } from "fs/promises";
import { uptime } from "os";
import { join } from "path";
import { promisify } from "util";
import { cannotHardLink, replaceFileAtomicallyAsync } from "@hyperframes/core/atomic-file";
var run = promisify(execFile);
var HistoryBusyError = class extends Error {
  constructor(pid, url) {
    super(`This project's history is open in another process (pid ${pid}).`);
    this.pid = pid;
    this.url = url;
    this.name = "HistoryBusyError";
  }
  pid;
  url;
};
var WINDOWS_BUSY = /* @__PURE__ */ new Set(["EPERM", "EBUSY", "EACCES"]);
var TAKING_MS = 2e3;
var BOOT_SLACK_MS = 6e4;
var NO_FOLLOW = constants.O_NOFOLLOW ?? 0;
var NON_BLOCK = constants.O_NONBLOCK ?? 0;
var LINKED = /* @__PURE__ */ new Set(["ELOOP", "EMLINK"]);
var WRITE_REFUSED = /* @__PURE__ */ new Set(["EPERM", "EACCES", "EROFS"]);
function busyOnWindows(error) {
  return process.platform === "win32" && WINDOWS_BUSY.has(error.code ?? "");
}
function mayOnlyRead(error) {
  return !busyOnWindows(error) && WRITE_REFUSED.has(error.code ?? "");
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}
async function processStart(pid) {
  try {
    if (process.platform === "linux") {
      const fields = await readFile(`/proc/${pid}/stat`, "utf-8");
      return fields.slice(fields.lastIndexOf(")") + 2).split(" ")[19] ?? null;
    }
    if (process.platform === "win32") return null;
    const ps = await run("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf-8",
      env: { ...process.env, LC_ALL: "C" }
    });
    return ps.stdout.trim() || null;
  } catch {
    return null;
  }
}
async function readPlainFile(path) {
  const handle = await open(path, constants.O_RDONLY | NO_FOLLOW | NON_BLOCK);
  try {
    return (await handle.stat()).isFile() ? await handle.readFile("utf-8") : null;
  } finally {
    await handle.close();
  }
}
async function recordedStart(file, pid) {
  try {
    const [owner, ...start] = (await readPlainFile(`${file}.start`) ?? "").split("\n");
    return Number(owner) === pid && start.length > 0 ? start.join("\n") : null;
  } catch {
    return null;
  }
}
async function replaceOwnFile(path, content) {
  await rm(path, { force: true });
  await replaceFileAtomicallyAsync(path, content);
}
async function recordStart(file) {
  const start = await processStart(process.pid);
  if (start) await replaceOwnFile(`${file}.start`, `${process.pid}
${start}`);
}
async function holdsLock(file, pid) {
  if (!alive(pid)) return false;
  const recorded = await recordedStart(file, pid);
  if (recorded !== null) {
    const now = await processStart(pid);
    return now === null || now === recorded;
  }
  try {
    return (await stat(file)).mtimeMs > Date.now() - uptime() * 1e3 - BOOT_SLACK_MS;
  } catch {
    return true;
  }
}
async function ownerOf(file) {
  try {
    const text = await readPlainFile(file);
    return text !== null && /^\d+$/.test(text) ? Number(text) : Number.NaN;
  } catch (error) {
    const code = error.code ?? "";
    if (code === "ENOENT") return null;
    if (LINKED.has(code)) return Number.NaN;
    throw error;
  }
}
async function beingTaken(file) {
  try {
    const { size, mtimeMs } = await stat(file);
    return size === 0 && Date.now() - mtimeMs < TAKING_MS;
  } catch {
    return false;
  }
}
async function deadHolder(file, pid) {
  return !await holdsLock(file, pid) && !await beingTaken(file);
}
async function claim(file) {
  const draft = `${file}-${process.pid}-${randomUUID()}.tmp`;
  await writeFile(draft, String(process.pid));
  try {
    try {
      await link(draft, file);
    } catch (error) {
      if (error.code === "EEXIST") return false;
      if (!cannotHardLink(error)) throw error;
      return createExclusively(file);
    }
    return await recordOwnership(file);
  } finally {
    await rm(draft, { force: true });
  }
}
async function createExclusively(file) {
  try {
    await writeFile(file, String(process.pid), { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return false;
  }
  return recordOwnership(file);
}
async function recordOwnership(file) {
  try {
    await recordStart(file);
    return true;
  } catch (error) {
    await releaseOwn(file);
    throw error;
  }
}
async function releaseOwn(file) {
  if (await ownerOf(file) !== process.pid) return;
  await rm(`${file}.start`, { force: true });
  await rm(file, { force: true });
}
async function evictDeadOwner(file) {
  const evictor = `${file}.evict`;
  if (!await claim(evictor)) {
    const holder = await ownerOf(evictor);
    if (holder !== null && await deadHolder(evictor, holder)) await rm(evictor, { force: true });
    return false;
  }
  try {
    const pid = await ownerOf(file);
    if (pid !== null && await deadHolder(file, pid)) {
      await rm(`${file}.start`, { force: true });
      await rm(file, { force: true });
    }
    return true;
  } finally {
    await releaseOwn(evictor);
  }
}
async function advertise(urlFile, url) {
  if (!url) return rm(urlFile, { force: true });
  await replaceFileAtomicallyAsync(urlFile, JSON.stringify({ pid: process.pid, url }));
}
async function servedBy(file, urlFile, pid) {
  try {
    const said = JSON.parse(await readPlainFile(urlFile) ?? "");
    const live = said.pid === pid && await holdsLock(file, pid) && await ownerOf(file) === pid;
    return live && typeof said.url === "string" ? said.url : void 0;
  } catch {
    return void 0;
  }
}
async function claimOrBusy(file, urlFile) {
  try {
    return await claim(file);
  } catch (error) {
    const pid = mayOnlyRead(error) ? await ownerOf(file) : null;
    if (pid === null || await deadHolder(file, pid)) throw error;
    throw new HistoryBusyError(pid, await servedBy(file, urlFile, pid));
  }
}
async function attemptClaim(file, urlFile, deadline) {
  if (await claimOrBusy(file, urlFile)) return "claimed";
  const pid = await ownerOf(file);
  if (pid === null) return "retry";
  if (await deadHolder(file, pid) && await evictDeadOwner(file)) return "retry";
  if (Date.now() >= deadline) throw new HistoryBusyError(pid, await servedBy(file, urlFile, pid));
  return "wait";
}
async function takeHistoryOwnership(home, waitMs, url) {
  const file = join(home, "owner.pid");
  const urlFile = join(home, "owner-url.json");
  const deadline = Date.now() + waitMs;
  await mkdir(home, { recursive: true });
  for (; ; ) {
    let next = "wait";
    try {
      next = await attemptClaim(file, urlFile, deadline);
    } catch (error) {
      if (!busyOnWindows(error) || Date.now() >= deadline) throw error;
    }
    if (next === "claimed") break;
    if (next === "wait") await new Promise((settle) => setTimeout(settle, 50));
  }
  try {
    await advertise(urlFile, url);
  } catch (error) {
    await releaseOwn(file);
    throw error;
  }
  const release = async () => {
    if (await servedBy(file, urlFile, process.pid)) await rm(urlFile, { force: true });
    await releaseOwn(file);
  };
  let released;
  return () => released ??= release().catch((error) => {
    released = void 0;
    throw error;
  });
}

// src/helpers/renderOutputs.ts
import { readFileSync } from "fs";
import { isAbsolute, relative, resolve, sep } from "path";
import { replaceFileAtomically } from "@hyperframes/core/atomic-file";
var manifest = ".hyperframes/render-outputs.json";
function readRenderOutputs(projectDir) {
  const path = pinProjectRecord(projectDir, manifest);
  if (!path) return [];
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    const code = error.code;
    if (code === "ENOENT" || code === "ENOTDIR") return [];
    throw error;
  }
  const value = JSON.parse(text);
  if (value.version !== 1 || !Array.isArray(value.paths) || !value.paths.every(
    (p) => typeof p === "string" && p !== "" && !isAbsolute(p) && !p.split(/[\\/]/).some((part) => part === ".." || part === ".")
  ))
    throw new Error("Invalid render output registry.");
  return value.paths;
}
function readRenderOutputsOrNone(projectDir) {
  try {
    return readRenderOutputs(projectDir);
  } catch {
    return [];
  }
}
function isRenderOutput(projectDir, path, outputs) {
  const candidate = relative(resolve(projectDir), resolve(path)).split(sep).join("/");
  return outputs.some((output) => candidate === output || candidate.startsWith(`${output}/`));
}
async function registerRenderOutput(projectDir, output) {
  const path = relative(resolve(projectDir), resolve(output)).split(sep).join("/");
  if (path === "") throw new Error("Render output cannot replace the project directory.");
  if (isAbsolute(path) || path === ".." || path.startsWith("../")) return;
  const registry = pinProjectRecord(projectDir, manifest);
  const lock = pinProjectRecord(projectDir, ".hyperframes/render-outputs-lock");
  if (!registry || !lock) throw new Error("Render output registry must stay inside the project.");
  const release = await takeHistoryOwnership(lock, 5e3);
  try {
    const paths = [.../* @__PURE__ */ new Set([...readRenderOutputs(projectDir), path])].sort();
    replaceFileAtomically(registry, JSON.stringify({ version: 1, paths }) + "\n", 420);
  } finally {
    await release();
  }
}

// src/helpers/projectSignature.ts
import { createHash } from "crypto";
import { lstatSync, readFileSync as readFileSync2, readdirSync } from "fs";
import { lstat, readFile as readFile2, readdir } from "fs/promises";
import { extname, isAbsolute as isAbsolute2, relative as relative2, resolve as resolve2, sep as sep2 } from "path";
import { isAtomicTempPath } from "@hyperframes/core/atomic-file";
import { isProjectIgnoredDir } from "@hyperframes/core/project-folders";
var SIGNATURE_TEXT_EXTENSIONS = /* @__PURE__ */ new Set([
  ".cjs",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".mjs",
  ".svg",
  ".ts",
  ".tsx"
]);
var MAX_SIGNATURE_TEXT_BYTES = 2e6;
var STUDIO_SIGNATURE_MANIFEST_PATHS = [
  ".hyperframes/studio-manual-edits.json",
  ".hyperframes/studio-motion.json"
];
function affectsProjectSignature(projectDir, changedPath) {
  const relativePath = relative2(resolve2(projectDir), resolve2(changedPath));
  if (relativePath === "" || relativePath.startsWith("..") || isAbsolute2(relativePath) || isAtomicTempPath(relativePath)) {
    return false;
  }
  if (isRenderOutput(projectDir, changedPath, readRenderOutputsOrNone(projectDir))) return false;
  const segments = relativePath.split(sep2);
  if (STUDIO_SIGNATURE_MANIFEST_PATHS.includes(segments.join("/"))) return true;
  return !segments.some(isProjectIgnoredDir);
}
var projectSignatureCache = /* @__PURE__ */ new Map();
var COARSEST_FILE_TIME_TICK_MS = 2e3;
function isPathWithin(parentDir, childPath) {
  const childRelativePath = relative2(parentDir, childPath);
  return childRelativePath === "" || !childRelativePath.startsWith("..") && !isAbsolute2(childRelativePath);
}
function isTextContentEligible(file, size) {
  return SIGNATURE_TEXT_EXTENSIONS.has(extname(file).toLowerCase()) && size <= MAX_SIGNATURE_TEXT_BYTES;
}
var isSkippedEntry = (entry) => isProjectIgnoredDir(entry) || isAtomicTempPath(entry);
function signatureEntryStat(projectDir, entry, file, outputs) {
  if (isSkippedEntry(entry) || !isPathWithin(projectDir, file)) return null;
  if (isRenderOutput(projectDir, file, outputs)) return null;
  try {
    const stat2 = lstatSync(file);
    return stat2.isSymbolicLink() ? null : stat2;
  } catch {
    return null;
  }
}
function signatureFileOf(file, stat2) {
  return {
    file,
    mtimeMs: stat2.mtimeMs,
    ctimeMs: stat2.ctimeMs,
    size: stat2.size,
    textContentEligible: isTextContentEligible(file, stat2.size)
  };
}
function walkProjectDir(projectDir, dir, onFile, outputs) {
  let entries;
  try {
    entries = readdirSync(dir).sort();
  } catch {
    return;
  }
  for (const entry of entries) {
    const file = resolve2(dir, entry);
    const stat2 = signatureEntryStat(projectDir, entry, file, outputs);
    if (!stat2) continue;
    if (stat2.isDirectory()) {
      walkProjectDir(projectDir, file, onFile, outputs);
    } else if (stat2.isFile()) {
      onFile(signatureFileOf(file, stat2));
    }
  }
}
function walkManifestFiles(projectDir, onFile) {
  for (const manifestPath of STUDIO_SIGNATURE_MANIFEST_PATHS) {
    const file = resolve2(projectDir, manifestPath);
    if (!isPathWithin(projectDir, file)) continue;
    let stat2;
    try {
      stat2 = lstatSync(file);
    } catch {
      continue;
    }
    if (stat2.isSymbolicLink() || !stat2.isFile()) continue;
    onFile(signatureFileOf(file, stat2));
  }
}
async function signatureEntryStatAsync(projectDir, entry, file, outputs) {
  if (isSkippedEntry(entry) || !isPathWithin(projectDir, file)) return null;
  if (isRenderOutput(projectDir, file, outputs)) return null;
  try {
    const stat2 = await lstat(file);
    return stat2.isSymbolicLink() ? null : stat2;
  } catch {
    return null;
  }
}
var STAT_BATCH = 64;
async function walkProjectDirAsync(projectDir, dir, onFile, outputs) {
  let entries;
  try {
    entries = (await readdir(dir)).sort();
  } catch {
    return;
  }
  for (let at = 0; at < entries.length; at += STAT_BATCH) {
    const batch = entries.slice(at, at + STAT_BATCH);
    const paths = batch.map((entry) => resolve2(dir, entry));
    const stats = await Promise.all(
      batch.map((entry, i) => signatureEntryStatAsync(projectDir, entry, paths[i], outputs))
    );
    for (const [i, stat2] of stats.entries()) {
      if (!stat2) continue;
      if (stat2.isDirectory()) {
        await walkProjectDirAsync(projectDir, paths[i], onFile, outputs);
      } else if (stat2.isFile()) {
        onFile(signatureFileOf(paths[i], stat2));
      }
    }
  }
}
function walkProject(normalizedProjectDir, onFile) {
  const outputs = readRenderOutputsOrNone(normalizedProjectDir);
  walkProjectDir(normalizedProjectDir, normalizedProjectDir, onFile, outputs);
  walkManifestFiles(normalizedProjectDir, onFile);
}
async function walkProjectAsync(normalizedProjectDir, onFile) {
  const outputs = readRenderOutputsOrNone(normalizedProjectDir);
  await walkProjectDirAsync(normalizedProjectDir, normalizedProjectDir, onFile, outputs);
  walkManifestFiles(normalizedProjectDir, onFile);
}
async function listProjectFilesAsync(projectDir) {
  const normalizedProjectDir = resolve2(projectDir);
  const everyFileStartsWith = normalizedProjectDir.endsWith(sep2) ? normalizedProjectDir : normalizedProjectDir + sep2;
  const listed = [];
  await walkProjectAsync(
    normalizedProjectDir,
    (entry) => listed.push({
      path: entry.file.slice(everyFileStartsWith.length).split(sep2).join("/"),
      size: entry.size,
      mtimeMs: entry.mtimeMs,
      ctimeMs: entry.ctimeMs
    })
  );
  return listed;
}
async function resolveProjectSignature(adapter, projectDir) {
  return await adapter.getProjectSignature?.(projectDir) ?? createProjectSignatureAsync(projectDir);
}
async function resolveProjectAndSignature(adapter, projectId) {
  const project = await adapter.resolveProject(projectId);
  if (!project) return null;
  return { project, signature: await resolveProjectSignature(adapter, project.dir) };
}
var SignatureFold = class {
  constructor(dir, excluding, signedAt) {
    this.dir = dir;
    this.excluding = excluding;
    this.signedAt = signedAt;
  }
  dir;
  excluding;
  signedAt;
  fingerprintHash = createHash("sha256");
  hash = createHash("sha256");
  texts = [];
  newest = 0;
  add = (entry) => {
    const path = relative2(this.dir, entry.file);
    if (this.excluding.size && this.excluding.has(path.split(sep2).join("/"))) return;
    for (const part of [path, entry.size, entry.mtimeMs, entry.ctimeMs]) {
      this.fingerprintHash.update(String(part));
      this.fingerprintHash.update("\0");
    }
    this.fingerprintHash.update(entry.textContentEligible ? "text\0" : "binary\0");
    this.newest = Math.max(this.newest, entry.mtimeMs, entry.ctimeMs);
    if (entry.textContentEligible) this.texts.push(entry);
    else hashSignatureEntry(this.hash, this.dir, entry, null);
  };
  get cacheKey() {
    return this.excluding.size ? `${this.dir}\0${createHash("sha256").update([...this.excluding].sort().join("\0")).digest("hex")}` : this.dir;
  }
  fingerprint;
  cached() {
    this.fingerprint = this.fingerprintHash.digest("hex").slice(0, 24);
    const cached = projectSignatureCache.get(this.cacheKey);
    return cached?.fingerprint === this.fingerprint ? cached.signature : void 0;
  }
  finish() {
    const signature = this.hash.digest("hex").slice(0, 24);
    if (this.newest < this.signedAt - COARSEST_FILE_TIME_TICK_MS && this.fingerprint) {
      projectSignatureCache.set(this.cacheKey, { fingerprint: this.fingerprint, signature });
    }
    return signature;
  }
};
function hashSignatureEntry(hash, dir, entry, content) {
  hash.update(relative2(dir, entry.file));
  hash.update("\0");
  hash.update(String(entry.size));
  hash.update("\0");
  hash.update(content ?? String(entry.mtimeMs));
  hash.update("\0");
}
function createProjectSignature(projectDir, excluding = /* @__PURE__ */ new Set()) {
  const fold = new SignatureFold(resolve2(projectDir), excluding, Date.now());
  walkProject(fold.dir, fold.add);
  const cached = fold.cached();
  if (cached !== void 0) return cached;
  for (const entry of fold.texts) {
    let content = null;
    try {
      content = readFileSync2(entry.file);
    } catch {
      content = null;
    }
    hashSignatureEntry(fold.hash, fold.dir, entry, content);
  }
  return fold.finish();
}
var SIGNATURE_READ_BATCH = 32;
async function createProjectSignatureAsync(projectDir, excluding = /* @__PURE__ */ new Set()) {
  const fold = new SignatureFold(resolve2(projectDir), excluding, Date.now());
  await walkProjectAsync(fold.dir, fold.add);
  const cached = fold.cached();
  if (cached !== void 0) return cached;
  for (let at = 0; at < fold.texts.length; at += SIGNATURE_READ_BATCH) {
    const batch = fold.texts.slice(at, at + SIGNATURE_READ_BATCH);
    const contents = await Promise.all(
      batch.map((entry) => readFile2(entry.file).catch(() => null))
    );
    for (const [i, entry] of batch.entries())
      hashSignatureEntry(fold.hash, fold.dir, entry, contents[i]);
  }
  return fold.finish();
}

// src/helpers/fileVersion.ts
import { createHash as createHash2, randomUUID as randomUUID2 } from "crypto";
var RECEIPT_TTL_MS = 1e4;
var receipts = /* @__PURE__ */ new Map();
var overwriteListeners = /* @__PURE__ */ new Set();
function fileContentVersion(content) {
  return hashVersion(createHash2("sha256").update(content).digest("hex"));
}
var DELETED_VERSION = '"deleted"';
function hashVersion(hex) {
  return `"sha256:${hex}"`;
}
function hashOfVersion(version) {
  return /^"sha256:([0-9a-f]{64})"$/.exec(version)?.[1];
}
function settledFileTag(stat2, now = Date.now()) {
  if (now - stat2.ctimeMs < 3e3) return null;
  return [stat2.ino, stat2.ctimeMs, stat2.size].map((n) => n.toString(36)).join("-");
}
function createWriteToken(requestToken) {
  const token = requestToken?.trim();
  return token && token.length <= 200 ? token : randomUUID2();
}
function onFileOverwritten(listener) {
  overwriteListeners.add(listener);
  return () => overwriteListeners.delete(listener);
}
function recordFileWriteReceipt(filePath, {
  overwrote,
  path,
  version,
  writeToken
}) {
  const receipt = { path, version, writeToken };
  const absPath = realFilePath(filePath);
  if (overwrote !== void 0)
    for (const listener of overwriteListeners) listener(absPath, receipt.version, overwrote);
  const now = Date.now();
  for (const [path2, list] of receipts) {
    const live = list.filter((entry) => now - entry.recordedAt < RECEIPT_TTL_MS);
    if (live.length > 0) receipts.set(path2, live);
    else receipts.delete(path2);
  }
  const from = overwrote === void 0 ? void 0 : fileContentVersion(overwrote);
  receipts.set(absPath, [
    ...receipts.get(absPath) ?? [],
    { ...receipt, ...from && { from }, recordedAt: now }
  ]);
}
function clearFileWriteReceipt(filePath, version, writeToken) {
  const absPath = realFilePath(filePath);
  const current = (receipts.get(absPath) ?? []).filter(
    (entry) => entry.version !== version || entry.writeToken !== writeToken
  );
  if (current.length > 0) receipts.set(absPath, current);
  else receipts.delete(absPath);
}
function identifyFileWrite(filePath, expectedVersion) {
  const receipt = newestReceipt(realFilePath(filePath), expectedVersion);
  if (!receipt) return null;
  const { path, version, writeToken, from } = receipt;
  return { path, version, writeToken, ...from && { from } };
}
function newestReceipt(absPath, expectedVersion) {
  const now = Date.now();
  const current = (receipts.get(absPath) ?? []).filter(
    (entry) => now - entry.recordedAt < RECEIPT_TTL_MS
  );
  if (current.length > 0) receipts.set(absPath, current);
  else receipts.delete(absPath);
  let receipt;
  for (let i = current.length - 1; i >= 0 && !receipt; i -= 1) {
    if (current[i]?.version === expectedVersion) receipt = current[i];
  }
  return receipt;
}
var consumeFileWriteReceipt = identifyFileWrite;

// src/helpers/servedFiles.ts
import { resolve as resolve3 } from "path";
var serving = /* @__PURE__ */ new Map();
var keyOf = (path) => process.platform === "win32" ? resolve3(path).toLowerCase() : resolve3(path);
function serveWhileOpen(path, stream) {
  const key = keyOf(path);
  const reads = serving.get(key) ?? /* @__PURE__ */ new Set();
  serving.set(key, reads.add(stream));
  stream.once("close", () => {
    reads.delete(stream);
    if (reads.size === 0 && serving.get(key) === reads) serving.delete(key);
  });
  return stream;
}
async function stopServingAndClose(path) {
  const reads = [...serving.get(keyOf(path)) ?? []];
  await Promise.all(
    reads.map(
      (stream) => new Promise((done) => {
        if (stream.closed) return done();
        stream.once("close", () => done());
        stream.destroy();
      })
    )
  );
}

export {
  HistoryBusyError,
  readPlainFile,
  replaceOwnFile,
  takeHistoryOwnership,
  registerRenderOutput,
  STUDIO_SIGNATURE_MANIFEST_PATHS,
  affectsProjectSignature,
  listProjectFilesAsync,
  resolveProjectSignature,
  resolveProjectAndSignature,
  createProjectSignature,
  createProjectSignatureAsync,
  fileContentVersion,
  DELETED_VERSION,
  hashVersion,
  hashOfVersion,
  settledFileTag,
  createWriteToken,
  onFileOverwritten,
  recordFileWriteReceipt,
  clearFileWriteReceipt,
  identifyFileWrite,
  consumeFileWriteReceipt,
  serveWhileOpen,
  stopServingAndClose
};
