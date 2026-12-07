import {
  DEFAULT_HISTORY_ROOT,
  GLOBAL_HISTORY_CAP_BYTES,
  GLOBAL_HISTORY_FREE_SHARE,
  HistoryClosedError,
  HistoryIdError,
  HistoryRefusedError,
  KEEP_GONE_PROJECT_HISTORY_MS,
  LOW_DISK_FREE_BYTES,
  MAX_WINDOW_IDLE_MS,
  REFUSAL_REASONS,
  START,
  UNDO_MODES,
  artifactDirectory,
  beginArtifactCapture,
  canNameFiles,
  computeGlobalHistoryCap,
  finishSnapshotRun,
  forgetRecordedArtifacts,
  historyCache,
  isHistoryId,
  isUncopiedMedia,
  listProjectHistories,
  onRestoredInPlace,
  openProjectHistory,
  pruneGoneProjectHistories,
  pruneHistoryToGlobalCap,
  readProjectHistory,
  reclaimUncopiedBlobs,
  recordArtifact,
  recordArtifacts,
  recordRenderSuccess,
  referenceRewriter,
  referenceSyntax,
  retainSnapshotOutput,
  stepPaths
} from "./chunk-RTHRA4KP.js";
import {
  findUnsafeDomPatchValues,
  findUnsafeMutationValues
} from "./chunk-UEEXAVOA.js";
import {
  dedupeClonedCompositionId,
  findTargetElement,
  isHTMLElement,
  nextUniqueId,
  parseSourceDocument,
  patchElementInHtml,
  probeElementInSource,
  probeElementsInSource,
  relinkSplitHalvesInHtml,
  removeElementFromHtml,
  removeElementsFromDocument,
  removeElementsFromHtml,
  serializeSourceDocument,
  splitElementInDocument,
  splitElementInHtml,
  unwrapElementsFromHtml,
  wrapElementsInHtml
} from "./chunk-AYQGQRH3.js";
import {
  PAGE_DESTS,
  PREVIEW_ALLOWED_HOSTS_ENV,
  documentFromAnotherSite,
  fileLoadFromAnotherSite,
  previewAllowedHostsFromEnv,
  proxyWorkFromAnotherSite,
  requestFromAnotherSite,
  requestHost,
  sameOriginPost
} from "./chunk-APJ5L226.js";
import {
  parseEncoderOptions
} from "./chunk-NCLQRSFL.js";
import {
  JobAbandonedError,
  PREVIEW_BUNDLE_OPTIONS,
  PREVIEW_CAPTURE_PARAM,
  PREVIEW_PROXY_PARAM,
  VARIABLES_PAYLOAD_ERROR,
  affectsPreview,
  buildSubCompositionHtml,
  createJobSlots,
  isVariablesPayload,
  previewAffected,
  previewErrorPage,
  registerPreviewRoutes,
  retryAfterSeconds,
  rootHeadContent,
  runOffThread
} from "./chunk-EL43S3DM.js";
import {
  MAX_OPEN_MEDIA_RANGE_BYTES,
  openRangeEnd
} from "./chunk-6HAB346W.js";
import {
  folderGoneOff,
  servesProjectPath
} from "./chunk-2MYU24ZC.js";
import {
  MIME_TYPES,
  getMimeType,
  isAudioFile
} from "./chunk-ZUQWUK4G.js";
import {
  DELETED_VERSION,
  HistoryBusyError,
  STUDIO_SIGNATURE_MANIFEST_PATHS,
  affectsProjectSignature,
  clearFileWriteReceipt,
  consumeFileWriteReceipt,
  createProjectSignature,
  createProjectSignatureAsync,
  createWriteToken,
  fileContentVersion,
  identifyFileWrite,
  recordFileWriteReceipt,
  registerRenderOutput,
  resolveProjectAndSignature,
  resolveProjectSignature,
  settledFileTag
} from "./chunk-WOHZEJ44.js";
import {
  STUDIO_MOTION_PATH,
  createStudioMotionRenderBodyScript
} from "./chunk-ZDHYVMEK.js";
import {
  isCompositionPath,
  stampProjectHfIds,
  stampProjectHfIdsAsync
} from "./chunk-6QV3NSPI.js";
import {
  clearElementScreenshotIsolation,
  getElementScreenshotClip,
  thumbnailSeekReadyInBrowser
} from "./chunk-MOM4KVUE.js";
import {
  DEFAULT_TARGET_LUFS,
  absoluteLoudnessPlan,
  measureAudio,
  requiredFfmpeg,
  resolveLocalAudioPath
} from "./chunk-JWRB7PWR.js";
import {
  decodeWellFormedEscapes,
  requestSubPath,
  requestedProjectPath
} from "./chunk-WOPN4D2N.js";
import "./chunk-QUMLKNBL.js";
import {
  CACHE_DIR_NAME,
  cleanupProxyCache,
  proxyActivityMark
} from "./chunk-QFWB63BJ.js";
import "./chunk-R675MLFC.js";
import {
  probeAudioTrack,
  probeMediaMetadata
} from "./chunk-UJIVQM44.js";
import {
  mediaInputArgs
} from "./chunk-5HYFRU4A.js";
import {
  folderGone,
  isInHiddenOrVendorDir,
  isLinkFreeWithinProject,
  isPrivateProjectFile,
  isPrivateProjectPath,
  isProjectCacheFile,
  isProjectRootMissing,
  isSafePath,
  isWritableProjectFile,
  mkdirOwnedWithinProject,
  mkdirWithinProject,
  pinWithinProject,
  pinWritableWithinProject,
  projectRelativePath,
  protectedEntryWithin,
  readProjectCacheFileAsync,
  realpath,
  resolveWithinProject,
  resolveWritableWithinProject,
  walkDir,
  walkDirAsync
} from "./chunk-R6DRVCJT.js";
import {
  STUDIO_MANUAL_EDITS_PATH,
  createSealedPreviewSeekReapplyScript,
  createStudioManualEditsRenderBodyScript,
  createStudioPositionSeekReapplyScript
} from "./chunk-HEIFGY7I.js";

// src/createStudioApi.ts
import { Hono } from "hono";
import { routePath } from "hono/route";
import { markForAnotherSite } from "@hyperframes/core/compiler/html-document";

// src/routes/projects.ts
var WHOLE_SCAN_LIMIT_MS = 3e4;
var PAGE_IN_PROGRESS_GRACE_MS = 5e3;
async function scan(projectDir, files) {
  const htmlFiles = files.filter(isCompositionPath);
  if (htmlFiles.length === 0) return { files, compositions: [] };
  const job = {
    kind: "compositions",
    projectDir,
    files: htmlFiles,
    keptBackForPageInProgressMs: PAGE_IN_PROGRESS_GRACE_MS
  };
  const deadline = performance.now() + WHOLE_SCAN_LIMIT_MS + PAGE_IN_PROGRESS_GRACE_MS;
  const listing = `[hyperframes] listing ${projectDir}: the compositions are left out of this answer,`;
  try {
    const { compositions, unchecked } = await runOffThread(job, deadline, projectDir);
    if (unchecked === 0) return { files, compositions };
    console.warn(`${listing} ${unchecked} of ${htmlFiles.length} HTML files were not read in time`);
  } catch (error) {
    console.warn(`${listing} the scan did not end:`, error);
  }
  return { files, compositions: void 0 };
}
var scans = /* @__PURE__ */ new Map();
function listingOf(projectDir, files) {
  const now = scans.get(projectDir);
  if (now?.waiting) {
    now.waiting.files = files;
    return now.waiting.answer;
  }
  const start = (seen) => {
    const answer = scan(projectDir, seen).finally(() => {
      if (scans.get(projectDir)?.last === answer) scans.delete(projectDir);
    });
    scans.set(projectDir, { last: answer });
    return answer;
  };
  if (!now) return start(files);
  const waiting = {
    files,
    answer: now.last.then(() => start(waiting.files))
  };
  now.waiting = waiting;
  return waiting.answer;
}
function registerProjectRoutes(api, adapter) {
  api.get("/projects", async (c) => {
    const projects = await adapter.listProjects();
    return c.json({ projects });
  });
  api.get("/resolve-session/:sessionId", async (c) => {
    if (!adapter.resolveSession) {
      return c.json({ error: "not available" }, 404);
    }
    const { sessionId } = c.req.param();
    const result = await adapter.resolveSession(sessionId);
    if (!result) return c.json({ error: "Session not found" }, 404);
    return c.json(result);
  });
  api.get("/projects/:id/signature", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    return c.json({ signature: await resolveProjectSignature(adapter, project.dir) });
  });
  api.get("/projects/:id", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const seen = walkDir(project.dir).filter((file) => !isPrivateProjectPath(file));
    const { files, compositions } = await listingOf(project.dir, seen);
    return c.json({ id: project.id, dir: project.dir, title: project.title, files, compositions });
  });
}

// src/routes/files.ts
import { bodyLimit } from "hono/body-limit";
import {
  closeSync,
  existsSync as existsSync3,
  lstatSync as lstatSync2,
  openSync,
  readFileSync as readFileSync4,
  readlinkSync,
  unlinkSync as unlinkSync2,
  rmSync as rmSync3,
  statSync as statSync3,
  fstatSync,
  renameSync as renameSync2,
  readdirSync as readdirSync3,
  realpathSync
} from "fs";
import { readFile } from "fs/promises";
import { resolve, dirname as dirname2, join as join4 } from "path";

// src/helpers/compositionInputs.ts
import { readFileSync } from "fs";
import { createHash } from "crypto";
import { parseHTML as parseHTML2 } from "@hyperframes/parsers/linkedom";

// src/helpers/compositionInsertion.ts
import { existsSync } from "fs";
import { readProjectFile } from "@hyperframes/parsers/asset-resolution";
import { randomUUID } from "crypto";
import { relative, sep } from "path";
import { parseHTML } from "@hyperframes/parsers/linkedom";
import { ProjectRootMissingError } from "@hyperframes/core";
var CompositionInsertionError = class extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
  status;
};
function descendants(root, selector) {
  const found = Array.from(root.querySelectorAll(selector));
  for (const template of root.querySelectorAll("template")) {
    found.push(...descendants(template, selector));
  }
  return [...new Set(found)];
}
function compositionRoot(source) {
  const document = parseHTML(source).document;
  const root = descendants(document, "[data-composition-id]")[0];
  if (!root) throw new CompositionInsertionError("Composition source has no root", 400);
  return { document, root };
}
function positiveAttribute(root, ...names) {
  for (const name of names) {
    const value = Number.parseFloat(root.getAttribute(name) ?? "");
    if (Number.isFinite(value) && value > 0) return value;
  }
  throw new CompositionInsertionError(`Composition source has no valid ${names[0]}`, 400);
}
function canonicalProjectPath(projectDir, candidate) {
  if (!candidate) {
    if (folderGone(projectDir)) throw new ProjectRootMissingError(projectDir);
    throw new CompositionInsertionError("Composition source escapes the project", 400);
  }
  if (!existsSync(candidate)) {
    throw new CompositionInsertionError("Composition source was not found", 404);
  }
  const canonical = realpath(candidate);
  if (!isSafePath(realpath(projectDir), canonical)) {
    throw new CompositionInsertionError("Composition source escapes the project", 400);
  }
  return canonical;
}
function readCompositionSource(file) {
  const read = readProjectFile(file);
  if (read.kind === "folder") {
    throw new CompositionInsertionError("Composition source is a folder, not an HTML file", 400);
  }
  if (read.kind === "missing") {
    throw new CompositionInsertionError("Composition source was not found", 404);
  }
  return read.text;
}
function validateSourcePath(sourcePath) {
  if (!sourcePath.trim() || sourcePath.includes("\0") || /^[a-z]+:/i.test(sourcePath)) {
    throw new CompositionInsertionError("Invalid composition source path", 400);
  }
}
function canonicalProjectFile(projectDir, sourcePath) {
  validateSourcePath(sourcePath);
  return canonicalProjectPath(projectDir, resolveWithinProject(projectDir, sourcePath));
}
function validateDependencyGraph(projectDir, targetAbs, sourceAbs) {
  const visited = /* @__PURE__ */ new Set();
  const visiting = /* @__PURE__ */ new Set();
  const visit = (file) => {
    if (file === targetAbs) {
      throw new CompositionInsertionError("Composition insertion would create a cycle", 400);
    }
    if (visiting.has(file)) {
      throw new CompositionInsertionError("Composition dependency cycle detected", 400);
    }
    if (visited.has(file)) return;
    visiting.add(file);
    const source = readCompositionSource(file);
    const { document } = compositionRoot(source);
    for (const host of descendants(document, "[data-composition-src]")) {
      const dependency = host.getAttribute("data-composition-src");
      if (dependency) {
        visit(canonicalProjectFile(projectDir, dependency));
      }
    }
    visiting.delete(file);
    visited.add(file);
  };
  visit(sourceAbs);
}
function numberAttribute(element, name, fallback = 0) {
  const value = Number.parseFloat(element.getAttribute(name) ?? "");
  return Number.isFinite(value) ? value : fallback;
}
function rangesOverlap(start, duration, other) {
  const otherStart = numberAttribute(other, "data-start");
  const otherDuration = numberAttribute(other, "data-duration");
  return start < otherStart + otherDuration && otherStart < start + duration;
}
function resolveTrack(root, desiredTrack, start, duration) {
  const clips = descendants(root, "[data-start][data-duration]").filter(
    (element) => element !== root && element.parentElement?.closest("[data-composition-id]") === root
  );
  const tracks = [...new Set(clips.map((clip) => numberAttribute(clip, "data-track-index")))].sort(
    (a, b) => a - b
  );
  const isFree = (track) => !clips.some(
    (clip) => numberAttribute(clip, "data-track-index") === track && rangesOverlap(start, duration, clip)
  );
  if (isFree(desiredTrack)) return desiredTrack;
  const row = tracks.indexOf(desiredTrack);
  for (let index = row - 1; index >= 0; index--) {
    const track = tracks[index];
    if (track !== void 0 && isFree(track)) return track;
  }
  for (let index = Math.max(0, row + 1); index < tracks.length; index++) {
    const track = tracks[index];
    if (track !== void 0 && isFree(track)) return track;
  }
  return Math.max(desiredTrack, ...tracks, -1) + 1;
}
function uniqueHostId(root, base) {
  const ids = /* @__PURE__ */ new Set([
    ...[root, ...descendants(root, "[id]")].map((element) => element.id),
    ...[root, ...descendants(root, "[data-composition-id]")].flatMap((element) => {
      const id = element.getAttribute("data-composition-id");
      return id ? [id] : [];
    })
  ]);
  if (!ids.has(base)) return base;
  let suffix = 2;
  while (ids.has(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}
function rootSourcePath(projectDir, sourceAbs) {
  return relative(realpath(projectDir), sourceAbs).split(sep).join("/");
}
function insertCompositionIntoSource(input) {
  const targetAbs = canonicalProjectFile(input.projectDir, input.targetPath);
  const sourceAbs = canonicalProjectFile(input.projectDir, input.sourcePath);
  validateDependencyGraph(input.projectDir, targetAbs, sourceAbs);
  const source = readCompositionSource(sourceAbs);
  const sourceComposition = compositionRoot(source).root;
  const duration = positiveAttribute(
    sourceComposition,
    "data-composition-duration",
    "data-duration"
  );
  const width = positiveAttribute(sourceComposition, "data-width");
  const height = positiveAttribute(sourceComposition, "data-height");
  const { document, root } = compositionRoot(input.parentSource);
  const parentDuration = positiveAttribute(root, "data-duration", "data-composition-duration");
  const sourceCompositionId = sourceComposition.getAttribute("data-composition-id") ?? "";
  const base = (sourceCompositionId || "composition").replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "composition";
  const hostId = uniqueHostId(root, base);
  const track = resolveTrack(
    root,
    Math.max(0, Math.round(input.desiredTrack)),
    input.start,
    duration
  );
  const zIndex = Math.max(
    0,
    ...descendants(root, "[style]").map((element) => {
      const match = /(?:^|;)\s*z-index\s*:\s*(-?\d+)/i.exec(element.getAttribute("style") ?? "");
      return match?.[1] ? Number.parseInt(match[1], 10) : 0;
    })
  ) + 1;
  const host = document.createElement("div");
  host.id = hostId;
  host.className = "clip";
  host.setAttribute("data-hf-id", `hf-${randomUUID()}`);
  const mountedRootId = sourceCompositionId || hostId;
  host.setAttribute("data-composition-id", mountedRootId);
  host.setAttribute("data-composition-src", rootSourcePath(input.projectDir, sourceAbs));
  host.setAttribute("data-start", String(Math.round(input.start * 100) / 100));
  host.setAttribute("data-duration", String(duration));
  host.setAttribute("data-playback-start", "0");
  host.setAttribute("data-track-index", String(track));
  host.setAttribute("data-width", String(width));
  host.setAttribute("data-height", String(height));
  host.setAttribute(
    "style",
    `position: absolute; left: 0px; top: 0px; width: ${width}px; height: ${height}px; z-index: ${zIndex}`
  );
  root.appendChild(host);
  if (input.start + duration > parentDuration) {
    const name = root.hasAttribute("data-duration") ? "data-duration" : "data-composition-duration";
    root.setAttribute(name, String(Math.round((input.start + duration) * 100) / 100));
  }
  return { html: document.toString(), hostId, track, duration };
}

// src/helpers/compositionInputs.ts
var ROOT_COMPOSITION = "index.html";
var COMPOSITION_SRC = /\bdata-composition-src\s*=\s*(["'])(.*?)\1/g;
function projectReader(projectDir) {
  const sources = /* @__PURE__ */ new Map();
  return (compPath) => {
    if (!sources.has(compPath)) {
      const file = resolveWithinProject(projectDir, compPath);
      let source = null;
      try {
        source = file ? readFileSync(file, "utf-8") : null;
      } catch {
      }
      sources.set(compPath, source);
    }
    return sources.get(compPath) ?? null;
  };
}
function normalizeSource(src) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("//")) return null;
  const path = src.split(/[?#]/)[0]?.replace(/^\.?\//, "") ?? "";
  return path || null;
}
function closureOf(read, compPath) {
  const closure = /* @__PURE__ */ new Set();
  const visit = (path) => {
    if (closure.has(path)) return;
    closure.add(path);
    for (const match of (read(path) ?? "").matchAll(COMPOSITION_SRC)) {
      const mounted = normalizeSource(match[2] ?? "");
      if (mounted) visit(mounted);
    }
  };
  visit(compPath);
  return closure;
}
function lengthIsTimeline(projectDir, compPath) {
  const read = projectReader(projectDir);
  const documents = /* @__PURE__ */ new Map();
  const elements = (path, selector) => {
    let document = documents.get(path);
    if (!document) documents.set(path, document = parseHTML2(read(path) ?? "").document);
    return descendants(document, selector);
  };
  const comp = normalizeSource(compPath) ?? compPath;
  const unsized = (path) => {
    const [root] = elements(path, "[data-composition-id]");
    return Boolean(root && !root.hasAttribute("data-duration"));
  };
  if (unsized(ROOT_COMPOSITION)) return true;
  const hosts = [...closureOf(read, ROOT_COMPOSITION)].flatMap(
    (path) => elements(path, "[data-composition-src]").filter(
      (host) => normalizeSource(host.getAttribute("data-composition-src") ?? "") === comp
    )
  );
  if (comp === ROOT_COMPOSITION || hosts.length === 0) return unsized(comp);
  return hosts.some(
    (host) => !host.hasAttribute("data-duration") && !host.hasAttribute("data-end")
  );
}
var inputSignatures = /* @__PURE__ */ new Map();
var rootMemos = /* @__PURE__ */ new Map();
var sha1 = (text2) => createHash("sha1").update(text2).digest("hex");
function rootHashes(read) {
  const source = read(ROOT_COMPOSITION) ?? "";
  return { root: sha1(source), head: sha1(rootHeadContent(source)) };
}
async function compositionInputSignature(projectDir, compPath, projectSignature) {
  const key = `${projectDir}\0${compPath}`;
  const known = inputSignatures.get(key);
  if (known?.projectSignature === projectSignature) return known.inputSignature;
  const read = projectReader(projectDir);
  const comp = normalizeSource(compPath) ?? compPath;
  const inputs = closureOf(read, comp).add(ROOT_COMPOSITION);
  const excluded = new Set(
    [...closureOf(read, ROOT_COMPOSITION)].filter((path) => !inputs.has(path))
  );
  let inputSignature;
  if (comp === ROOT_COMPOSITION) {
    inputSignature = await createProjectSignatureAsync(projectDir, excluded);
  } else {
    const hashes = rootHashes(read);
    if (!rootMemos.has(projectDir)) rootMemos.set(projectDir, { ...hashes, affected: null });
    const rest = await createProjectSignatureAsync(projectDir, excluded.add(ROOT_COMPOSITION));
    inputSignature = `${rest}:${hashes.head}`;
  }
  inputSignatures.set(key, { projectSignature, inputSignature });
  return inputSignature;
}
function compositionsAffectedBy(projectDir, changedPath) {
  const changed = changedPath.replace(/\\/g, "/");
  const read = projectReader(projectDir);
  if (changed === ROOT_COMPOSITION) {
    const now = rootHashes(read);
    const memo = rootMemos.get(projectDir);
    if (memo?.root === now.root) return memo.affected;
    const affected = memo?.head === now.head ? [ROOT_COMPOSITION] : null;
    rootMemos.set(projectDir, { ...now, affected });
    return affected;
  }
  const mounted = closureOf(read, ROOT_COMPOSITION);
  if (!mounted.has(changed)) return null;
  return [...mounted].filter((path) => closureOf(read, path).has(changed));
}

// src/routes/files.ts
import { createFileAtomically, replaceFileAtomically as replaceFileAtomically2 } from "@hyperframes/core/atomic-file";
import { catchHeldRename, retryWindowsHold } from "@hyperframes/core/rename-retry";

// src/helpers/waveform.ts
import { spawn } from "child_process";
import {
  existsSync as existsSync2,
  writeFileSync,
  mkdirSync,
  lstatSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync
} from "fs";
import { utimes } from "fs/promises";
import { dirname, join } from "path";
import { requireFfBinary } from "@hyperframes/parsers/ff-binaries";
import { createStagingDir } from "@hyperframes/core/atomic-file";
var SAMPLE_RATE = 4e3;
var PEAK_COUNT = 4e3;
var WAVEFORM_CACHE_VERSION = "v2";
var WAVEFORM_CACHE_LIMITS = { entries: 500, bytes: 256 * 1024 * 1024 };
var SAMPLE_BIN_CAPACITY = 1 << 16;
function buildWaveformCacheKey(assetPath, fingerprint) {
  const name = assetPath.replace(/[/\\]/g, "_");
  if (!fingerprint) return `${WAVEFORM_CACHE_VERSION}_${name}.json`;
  const stamp = `${fingerprint.size}-${Math.round(fingerprint.mtimeMs)}`;
  return `${WAVEFORM_CACHE_VERSION}_${name}_${stamp}.json`;
}
function computePeaks(floats, count) {
  const step = floats.length / count;
  const peaks = [];
  for (let i = 0; i < count; i++) {
    const start = Math.floor(i * step);
    const end = Math.min(Math.floor((i + 1) * step), floats.length);
    let max = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(floats[j] ?? 0);
      if (abs > max) max = abs;
    }
    peaks.push(max);
  }
  const maxPeak = Math.max(...peaks, 1e-3);
  return peaks.map((p) => p / maxPeak);
}
function createSampleBins(capacity = SAMPLE_BIN_CAPACITY) {
  return {
    peaks: new Float32Array(capacity),
    length: 0,
    samplesPerBin: 1,
    inBin: 0,
    carry: Buffer.alloc(0)
  };
}
function mergeNeighbouringBins(bins) {
  const half = bins.length / 2;
  for (let i = 0; i < half; i++) {
    bins.peaks[i] = Math.max(bins.peaks[2 * i] ?? 0, bins.peaks[2 * i + 1] ?? 0);
  }
  bins.length = half;
  bins.samplesPerBin *= 2;
}
function addSamples(bins, chunk) {
  const data = bins.carry.length > 0 ? Buffer.concat([bins.carry, chunk]) : chunk;
  const whole = data.length - data.length % 4;
  for (let offset = 0; offset < whole; offset += 4) {
    const abs = Math.abs(data.readFloatLE(offset));
    if (bins.inBin === 0) {
      if (bins.length === bins.peaks.length) mergeNeighbouringBins(bins);
      bins.peaks[bins.length++] = abs;
    } else if (abs > (bins.peaks[bins.length - 1] ?? 0)) {
      bins.peaks[bins.length - 1] = abs;
    }
    bins.inBin = (bins.inBin + 1) % bins.samplesPerBin;
  }
  bins.carry = Buffer.from(data.subarray(whole));
}
async function decodeAudioPeaks(audioPath, signal) {
  const track = await probeAudioTrack(audioPath);
  if (!track) throw new Error("no audio stream");
  signal?.throwIfAborted();
  const ffmpeg = requireFfBinary("ffmpeg");
  return new Promise((resolvePromise, reject) => {
    const proc = spawn(
      ffmpeg,
      [
        ...mediaInputArgs(audioPath),
        "-i",
        audioPath,
        "-map",
        `0:a:${track.stream}`,
        "-af",
        "atrim=start_sample=1152",
        "-f",
        "f32le",
        "-ac",
        "1",
        "-ar",
        String(SAMPLE_RATE),
        "-vn",
        "pipe:1"
      ],
      { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, signal }
    );
    const bins = createSampleBins();
    proc.stdout?.on("data", (chunk) => addSamples(bins, chunk));
    proc.on("close", (code) => {
      if (code !== 0 && bins.length === 0) {
        reject(new Error(`ffmpeg exited with code ${code}`));
        return;
      }
      if (bins.length === 0) {
        reject(new Error("ffmpeg produced no audio samples"));
        return;
      }
      resolvePromise(computePeaks(bins.peaks.subarray(0, bins.length), PEAK_COUNT));
    });
    proc.on("error", reject);
  });
}
async function generateWaveformCache(projectDir, assetPath) {
  const audioPath = join(projectDir, assetPath);
  if (!existsSync2(audioPath)) return;
  const stats = statSync(audioPath);
  const cacheDir = join(projectDir, ".waveform-cache");
  const cachePath = join(cacheDir, buildWaveformCacheKey(assetPath, stats));
  if (isProjectCacheFile(projectDir, cachePath)) return;
  const peaks = await decodeAudioPeaks(audioPath);
  writeWaveformCache(cachePath, peaks);
}
function isWaveformCacheDirectory(cacheDir) {
  return lstatSync(cacheDir, { throwIfNoEntry: false })?.isDirectory() ?? false;
}
function writeWaveformCache(cachePath, peaks, limits = WAVEFORM_CACHE_LIMITS) {
  const cacheDir = dirname(cachePath);
  try {
    mkdirSync(cacheDir, { mode: 448 });
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
  }
  if (!isWaveformCacheDirectory(cacheDir)) {
    throw new Error("Waveform cache must be a directory, not a symlink");
  }
  const stagingDir = createStagingDir(cacheDir, ".waveform-");
  try {
    const stagingPath = join(stagingDir, "peaks.json");
    writeFileSync(stagingPath, JSON.stringify(peaks), { flag: "wx" });
    renameSync(stagingPath, cachePath);
  } finally {
    try {
      rmSync(stagingDir, { recursive: true, force: true });
      dropEntriesPastCacheLimit(cacheDir, limits);
    } catch {
    }
  }
}
var PEAKS_CACHE_MAX_BYTES = 64 * 1024 * 1024;
async function readCachedPeaks(projectDir, cachePath) {
  const bytes = await readProjectCacheFileAsync(projectDir, cachePath, PEAKS_CACHE_MAX_BYTES);
  if (!bytes) return null;
  try {
    const parsed = JSON.parse(bytes.toString("utf-8"));
    if (!Array.isArray(parsed) || !parsed.every((n) => typeof n === "number")) return null;
    await markWaveformCacheUsed(cachePath);
    return parsed;
  } catch {
    return null;
  }
}
async function markWaveformCacheUsed(cachePath) {
  const now = /* @__PURE__ */ new Date();
  await utimes(cachePath, now, now).catch(() => void 0);
}
function dropEntriesPastCacheLimit(cacheDir, limits) {
  const entries = readdirSync(cacheDir, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith(".json")).map((entry) => {
    const path = join(cacheDir, entry.name);
    const stats = lstatSync(path, { throwIfNoEntry: false });
    return { path, mtimeMs: stats?.mtimeMs ?? 0, size: stats?.size ?? 0 };
  }).sort((a, b) => a.mtimeMs - b.mtimeMs);
  let count = entries.length;
  let bytes = entries.reduce((sum, entry) => sum + entry.size, 0);
  for (const entry of entries) {
    if (count <= limits.entries && bytes <= limits.bytes) return;
    rmSync(entry.path, { force: true });
    count--;
    bytes -= entry.size;
  }
}

// src/helpers/mediaValidation.ts
import { spawnSync } from "child_process";
import { mkdtempSync, rmSync as rmSync2, writeFileSync as writeFileSync2 } from "fs";
import { tmpdir } from "os";
import { basename, join as join2 } from "path";
import { FFPROBE_PATH_ENV, findFfBinary } from "@hyperframes/parsers/ff-binaries";
import { decodableAudioStream } from "@hyperframes/parsers/media-streams";
var VIDEO_EXT = /\.(mp4|webm|mov|mkv|avi|m4v|mxf|mts|m2ts|ts)$/i;
var AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|flac)$/i;
var defaultRunner = spawnSync;
var FFPROBE_MISSING = "not checked: ffprobe was not found. Install FFmpeg or set HYPERFRAMES_FFPROBE_PATH.";
function validateUploadedMedia(filePath, runner = defaultRunner) {
  const isVideo = VIDEO_EXT.test(filePath);
  const isAudio = AUDIO_EXT.test(filePath);
  if (!isVideo && !isAudio) {
    return { ok: true };
  }
  const ffprobe = findFfBinary("ffprobe") ?? (runner === defaultRunner ? void 0 : "ffprobe");
  if (!ffprobe) return { ok: true, unchecked: FFPROBE_MISSING };
  const result = runner(
    ffprobe,
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name",
      "-of",
      "json",
      ...mediaInputArgs(filePath),
      "--",
      filePath
    ],
    { windowsHide: true }
  );
  if (result.error && process.env[FFPROBE_PATH_ENV]?.trim()) {
    return {
      ok: false,
      reason: `${FFPROBE_PATH_ENV} names "${ffprobe}", which cannot run: fix it or unset it`
    };
  }
  if (result.error?.code === "ENOENT") {
    return { ok: true, unchecked: FFPROBE_MISSING };
  }
  if (result.status !== 0) {
    return { ok: false, reason: "ffprobe failed to read the media file" };
  }
  return checkStreams(String(result.stdout || "{}"), isVideo, isAudio);
}
function checkStreams(stdout, isVideo, isAudio) {
  try {
    const parsed = JSON.parse(stdout);
    const streams = parsed.streams ?? [];
    const hasVideo = streams.some((stream) => stream.codec_type === "video");
    const hasAudio = decodableAudioStream(streams) !== null;
    if (isVideo && !hasVideo) {
      return { ok: false, reason: "no supported video stream found" };
    }
    if (isAudio && !hasAudio) {
      return { ok: false, reason: "no supported audio stream found" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "ffprobe returned unreadable media metadata" };
  }
}
function validateUploadedMediaBuffer(fileName, buffer, runner = defaultRunner) {
  const tempDir = mkdtempSync(join2(tmpdir(), "hyperframes-upload-"));
  const tempPath = join2(tempDir, basename(fileName));
  try {
    writeFileSync2(tempPath, buffer);
    return validateUploadedMedia(tempPath, runner);
  } finally {
    rmSync2(tempDir, { recursive: true, force: true });
  }
}

// src/helpers/backupJournal.ts
import { readdirSync as readdirSync2, readFileSync as readFileSync2, unlinkSync, writeFileSync as writeFileSync3 } from "fs";
import { Buffer as Buffer2 } from "buffer";
import { createHash as createHash2 } from "crypto";
import { join as join3, relative as relative2 } from "path";
var DEFAULT_KEEP_PER_FILE = 10;
function timestampPrefix() {
  return (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
}
function backupPathForResponse(projectDir, backupPath) {
  if (!backupPath) return null;
  const rel = relative2(projectDir, backupPath);
  if (!rel || rel.startsWith("..")) return null;
  return rel.split("\\").join("/");
}
function snapshotBeforeWrite(projectDir, absPath, options = {}) {
  if (!isSafePath(projectDir, absPath)) return { backupPath: null };
  try {
    const content = readFileSync2(absPath);
    const relativePath = relative2(projectDir, absPath);
    const backupDir = join3(projectDir, ".hyperframes", "backup");
    if (!isLinkFreeWithinProject(projectDir, backupDir)) return { backupPath: null };
    mkdirWithinProject(projectDir, backupDir);
    const pathKey = Buffer2.from(relativePath, "utf-8").toString("base64url");
    const backupKey = pathKey.length <= 200 ? pathKey : `sha256~${createHash2("sha256").update(relativePath).digest("hex")}`;
    const [newest] = backupsNewestFirst(backupDir, [pathKey, backupKey]);
    if (newest && readFileSync2(newest).equals(content)) return { backupPath: newest };
    const backupPath = nextBackupPath(backupDir, backupKey);
    writeFileSync3(backupPath, content, { flag: "wx" });
    pruneBackups(backupDir, [pathKey, backupKey], options.keepPerFile ?? DEFAULT_KEEP_PER_FILE);
    return { backupPath };
  } catch (error) {
    if (isProjectRootMissing(error)) throw error;
    if (error && typeof error === "object" && "code" in error && (error.code === "ENOENT" || error.code === "EISDIR")) {
      return { backupPath: null };
    }
    return {
      backupPath: null,
      error: error instanceof Error ? error.message : String(error),
      cause: error
    };
  }
}
function nextBackupPath(backupDir, backupKey) {
  const base = `${timestampPrefix()}-${backupKey}`;
  let candidate = join3(backupDir, base);
  let counter = 2;
  while (true) {
    try {
      readFileSync2(candidate);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        return candidate;
      }
      throw error;
    }
    candidate = join3(backupDir, `${base}-${counter}`);
    counter += 1;
  }
}
function backupsNewestFirst(backupDir, backupKeys) {
  const suffix = new RegExp(`-(?:${backupKeys.join("|")})(?:-\\d+)?$`);
  return readdirSync2(backupDir).filter((name) => suffix.test(name)).map((name) => join3(backupDir, name)).sort((a, b) => b.localeCompare(a));
}
function pruneBackups(backupDir, backupKeys, keepPerFile) {
  const keep = Math.max(1, Math.floor(keepPerFile));
  for (const file of backupsNewestFirst(backupDir, backupKeys).slice(keep)) {
    try {
      unlinkSync(file);
    } catch {
    }
  }
}

// src/helpers/projectDirMissing.ts
var PROJECT_DIR_MISSING = { error: "not found", why: "project_dir_missing" };
var projectDirMissing = (c) => c.json(PROJECT_DIR_MISSING, 404);
function replaceWithProjectDirMissing(c, hostHeaders) {
  hostHeaders.delete("content-type");
  c.res = void 0;
  c.res = Response.json(PROJECT_DIR_MISSING, { status: 404, headers: hostHeaders });
}

// src/helpers/applyFileMutations.ts
import { readFileSync as readFileSync3, statSync as statSync2 } from "fs";
import { replaceFileAtomically } from "@hyperframes/core/atomic-file";
function applyFileMutations(projectDir, mutations, requestToken, writeFile = (path, content) => replaceFileAtomically(path, content, statSync2(path).mode)) {
  for (const mutation of mutations)
    if (!isSafePath(projectDir, mutation.absPath))
      throw new FileOutsideProjectError(mutation.sourceFile);
  const prepared = mutations.map((mutation) => ({
    ...mutation,
    before: mutation.before ?? readFileSync3(mutation.absPath, "utf-8")
  }));
  const results = [];
  const attempted = [];
  for (const mutation of prepared)
    assertExpectedVersion(mutation, readFileSync3(mutation.absPath, "utf-8"));
  try {
    for (const mutation of prepared) {
      results.push(applyOneMutation(projectDir, mutation, requestToken, writeFile, attempted));
    }
    return results;
  } catch (error) {
    const rollbackErrors = rollBack(attempted, writeFile);
    if (rollbackErrors.length > 0) {
      throw new AggregateError(
        [error, ...rollbackErrors],
        "File mutation failed and rollback did not complete"
      );
    }
    throw error;
  }
}
function rollBack(attempted, writeFile) {
  const errors = [];
  for (const mutation of attempted.reverse()) {
    try {
      const current = readFileSync3(mutation.absPath, "utf-8");
      if (mutation.written ? current === mutation.after : current !== mutation.before)
        writeFile(mutation.absPath, mutation.before, "utf-8");
      clearFileWriteReceipt(mutation.absPath, mutation.version, mutation.writeToken);
    } catch (rollbackError) {
      errors.push(rollbackError);
    }
  }
  return errors;
}
function applyOneMutation(projectDir, mutation, requestToken, writeFile, attempted) {
  const current = readFileSync3(mutation.absPath, "utf-8");
  assertExpectedVersion(mutation, current);
  if (mutation.after === mutation.before) {
    return {
      ...mutation,
      before: current,
      changed: false,
      backupPath: null,
      version: fileContentVersion(mutation.before),
      writeToken: null
    };
  }
  const backup = snapshotBeforeWrite(projectDir, mutation.absPath);
  if (backup.error) throw new Error(`backup failed: ${backup.error}`);
  assertExpectedVersion(mutation, readFileSync3(mutation.absPath, "utf-8"));
  const before = current;
  const version = fileContentVersion(mutation.after);
  const writeToken = createWriteToken(requestToken);
  const attempt = { ...mutation, before, version, writeToken, written: false };
  attempted.push(attempt);
  writeFile(mutation.absPath, mutation.after, "utf-8");
  attempt.written = true;
  recordFileWriteReceipt(mutation.absPath, {
    path: mutation.sourceFile,
    version,
    writeToken,
    overwrote: before
  });
  return {
    ...mutation,
    before,
    changed: true,
    backupPath: backupPathForResponse(projectDir, backup.backupPath),
    version,
    writeToken
  };
}
var FileOutsideProjectError = class extends Error {
  constructor(sourceFile) {
    super("file is outside the project");
    this.sourceFile = sourceFile;
  }
  sourceFile;
};
var FileChangedError = class extends Error {
  constructor(sourceFile) {
    super("file changed since the timeline was read");
    this.sourceFile = sourceFile;
  }
  sourceFile;
};
function assertExpectedVersion(mutation, current) {
  const stale = mutation.expectedVersion === void 0 ? current !== mutation.before : fileContentVersion(current) !== mutation.expectedVersion;
  if (stale) throw new FileChangedError(mutation.sourceFile);
}

// src/routes/files.ts
import { classifyPropertyGroup } from "@hyperframes/parsers/gsap-constants";
import { findTimelineScript, parseGsapScriptAcorn } from "@hyperframes/parsers/gsap-parser-acorn";
import { unrollComputedTimeline } from "@hyperframes/parsers";
import {
  updateAnimationInScript,
  addAnimationToScript,
  removeAnimationFromScript,
  addKeyframeToScript,
  removeKeyframeFromScript,
  moveKeyframeInScript,
  resizeKeyframedTweenInScript,
  updateKeyframeInScript,
  convertToKeyframesFromScript,
  removeAllKeyframesFromScript,
  materializeKeyframesFromScript,
  unrollDynamicAnimations,
  setArcPathInScript,
  updateArcSegmentInScript,
  updateMotionPathPointInScript,
  addMotionPathPointInScript,
  removeMotionPathPointInScript,
  addMotionPathToScript,
  removeArcPathFromScript,
  addAnimationWithKeyframesToScript,
  replaceTweenWithKeyframesInScript,
  splitAnimationsInScript,
  splitIntoPropertyGroupsFromScript,
  retimeClipTweensInScript,
  dedupePositionWritesInScript,
  syncPositionHoldsBeforeKeyframes,
  trimTrailingKeyframeSpans,
  clipQueryRoot
} from "@hyperframes/parsers/gsap-writer-acorn";

// src/helpers/studioFontFace.ts
var FONT_STYLE_RE = /<style\b[^>]*data-hf-studio-fonts=(["'])true\1[^>]*>([\s\S]*?)<\/style>/i;
var ONE_FONT_FACE_RULE = /^@font-face \{(?:[^{}<"'\\]|"(?:[^"\\<\n\r\f]|\\[^<\n\r\f])*"|'(?:[^'\\<\n\r\f]|\\[^<\n\r\f])*')*\}$/;
function isStudioFontFaceCss(css) {
  return typeof css === "string" && ONE_FONT_FACE_RULE.test(css);
}
function ensureStudioFontFaceCss(html, css) {
  if (html.includes(css)) return html;
  const block = FONT_STYLE_RE.exec(html);
  if (block) {
    const next = `${(block[2] ?? "").trim()}
${css}`.trim();
    return html.replace(block[0], () => `<style data-hf-studio-fonts="true">
${next}
</style>`);
  }
  const styleTag = `<style data-hf-studio-fonts="true">
${css}
</style>`;
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, () => `  ${styleTag}
  </head>`);
  return `${styleTag}
${html}`;
}

// src/routes/files.ts
import { parseHTML as parseHTML3 } from "@hyperframes/parsers/linkedom";
import {
  collectExternalCompositionReferences
} from "@hyperframes/parsers/sub-composition-validity";
import { ensureHfIds } from "@hyperframes/parsers/hf-ids";

// src/routes/gsapMutationCapabilities.ts
var differential = (family) => ({
  family,
  acorn: "supported",
  recast: "supported",
  parity: "differential"
});
var behavioral = (family) => ({
  family,
  acorn: "supported",
  recast: "supported",
  parity: "behavioral"
});
var GSAP_MUTATION_CAPABILITIES = {
  "update-property": differential("animation"),
  "update-properties": differential("animation"),
  "update-from-property": differential("animation"),
  "update-meta": differential("animation"),
  add: differential("animation"),
  delete: differential("animation"),
  "add-property": differential("animation"),
  "add-from-property": differential("animation"),
  "remove-property": differential("animation"),
  "remove-from-property": differential("animation"),
  "add-keyframe": differential("keyframe"),
  "remove-keyframe": differential("keyframe"),
  "move-keyframe": behavioral("keyframe"),
  "resize-keyframed-tween": behavioral("keyframe"),
  "update-keyframe": differential("keyframe"),
  "convert-to-keyframes": behavioral("keyframe"),
  "remove-all-keyframes": behavioral("keyframe"),
  "materialize-keyframes": behavioral("keyframe"),
  "set-arc-path": behavioral("motion_path"),
  "update-arc-segment": behavioral("motion_path"),
  "update-motion-path-point": differential("motion_path"),
  "add-motion-path-point": differential("motion_path"),
  "remove-motion-path-point": differential("motion_path"),
  "add-motion-path": differential("motion_path"),
  "remove-arc-path": behavioral("motion_path"),
  "add-with-keyframes": behavioral("keyframe"),
  "replace-with-keyframes": behavioral("keyframe"),
  "split-animations": behavioral("structure"),
  "split-into-property-groups": behavioral("structure"),
  "delete-all-for-selector": behavioral("structure"),
  "consolidate-position-writes": behavioral("structure"),
  "unroll-timeline": behavioral("structure"),
  "shift-positions": behavioral("timing"),
  "shift-positions-batch": behavioral("timing"),
  "scale-positions": behavioral("timing")
};
var GSAP_WRITER_MIGRATION = Object.freeze({
  flag: "HYPERFRAMES_GSAP_WRITER",
  owner: "studio-foundations",
  deadline: "2026-09-30",
  graduationCriteria: "Acorn is the default writer. Recast is retained one watch window as HYPERFRAMES_GSAP_WRITER=recast, then deleted (spec 2026-09-17 \xA75)."
});
function resolveGsapWriter(env) {
  const configured = env.HYPERFRAMES_GSAP_WRITER ?? "acorn";
  if (configured === "recast" || configured === "acorn") return configured;
  throw new Error(`Invalid ${GSAP_WRITER_MIGRATION.flag}=${configured}; expected recast or acorn`);
}

// src/helpers/uploadedFileName.ts
var WINDOWS_DEVICE_NAME = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³]) *(\..*)?$/i;
var ENDS_IN_DOT_OR_SPACE = /[. ]$/;
function uploadedFileName(sentName) {
  const lastComponent = sentName.split("/").pop()?.split("\\").pop() ?? "";
  const climbsOut = lastComponent === "." || lastComponent === "..";
  if (!lastComponent || lastComponent.includes("\0") || climbsOut) return null;
  return lastComponent;
}
function savesUnderItsOwnName(name, platform = process.platform) {
  if (ENDS_IN_DOT_OR_SPACE.test(name) || WINDOWS_DEVICE_NAME.test(name)) return false;
  return platform !== "win32" || !name.includes(":");
}

// src/routes/files.ts
import {
  hasCompositionOutsideTemplates,
  insertBeforeCloseTag
} from "@hyperframes/core/compiler/html-document";

// src/helpers/fetchAgain.ts
var sentAgain = /* @__PURE__ */ new WeakSet();
function fetchAgain(api, request) {
  sentAgain.add(request);
  return api.fetch(request);
}
var isFetchedAgain = (request) => sentAgain.has(request);

// src/routes/files.ts
async function loadGsapParser() {
  return import("@hyperframes/parsers/gsap-parser-recast");
}
function isDanglingSymlinkInProject(projectDir, lexicalPath) {
  if (!isSafePath(projectDir, dirname2(lexicalPath))) return false;
  let stats;
  try {
    stats = lstatSync2(lexicalPath);
  } catch {
    return false;
  }
  if (!stats.isSymbolicLink()) return false;
  const target = resolve(dirname2(lexicalPath), readlinkSync(lexicalPath));
  if (!isSafePath(projectDir, target)) return false;
  try {
    statSync3(lexicalPath);
    return false;
  } catch {
    return true;
  }
}
async function resolveProjectPath(c, adapter, route, opts) {
  const id = c.req.param("id");
  const project = await adapter.resolveProject(id);
  if (!project) {
    return { error: c.json({ error: "not found" }, 404) };
  }
  if (folderGone(project.dir)) {
    return { error: projectDirMissing(c) };
  }
  const filePath = requestSubPath(c.req.url, `projects/:id/${route}`);
  if (filePath === null) return { error: c.json({ error: "not found" }, 404) };
  if (filePath.includes("\0")) {
    return { error: c.json({ error: "forbidden", why: "nul" }, 403) };
  }
  const absPath = (opts?.pin ? pinWithinProject : resolveWithinProject)(project.dir, filePath);
  if (!absPath) {
    if (isDanglingSymlinkInProject(project.dir, resolve(project.dir, filePath))) {
      return { error: c.json({ error: "not found", why: "dangling_symlink" }, 404) };
    }
    return { error: c.json({ error: "forbidden", why: "outside_project" }, 403) };
  }
  if (opts?.write && !writableAs(project.dir, absPath, opts.write)) {
    return { error: c.json({ error: "forbidden", why: "protected_path" }, 403) };
  }
  if (opts?.markup && !isMarkupFile(absPath)) {
    return { error: c.json({ error: "forbidden", why: "not_html" }, 403) };
  }
  if (opts?.mustExist && !existsSync3(absPath)) {
    return { error: c.json({ error: "not found" }, 404) };
  }
  return { project, filePath, absPath };
}
var protectedPath = (c) => c.json({ error: "forbidden", why: "protected_path" }, 403);
var writableAs = (projectDir, absPath, target) => isWritableProjectFile(projectDir, absPath, target === "file" ? "file" : void 0);
var isMarkupFile = (path) => /\.html?$/i.test(path);
var pinMarkupFile = (projectDir, path) => {
  const absPath = pinWritableWithinProject(projectDir, path);
  return absPath && isMarkupFile(absPath) ? absPath : null;
};
function resolveProjectFile(c, adapter, opts) {
  return resolveProjectPath(c, adapter, "files", opts);
}
function resolveFileMutationContext(c, adapter, operation) {
  return resolveProjectPath(c, adapter, `file-mutations/${operation}`, {
    pin: true,
    write: "file",
    markup: true
  });
}
function isOptionalInteger(value) {
  return value === void 0 || Number.isInteger(value);
}
function isAtomicCutTarget(value) {
  if (!value || typeof value !== "object") return false;
  const target = value;
  return !!target.target && typeof target.target === "object" && Number.isFinite(target.splitTime) && Number.isFinite(target.elementStart) && Number.isFinite(target.elementDuration) && Number(target.elementDuration) > 0 && isOptionalInteger(target.track);
}
function isAtomicCutFileRequest(value) {
  if (!value || typeof value !== "object") return false;
  const file = value;
  return typeof file.path === "string" && file.path.length > 0 && typeof file.expectedVersion === "string" && Array.isArray(file.targets) && file.targets.length > 0 && file.targets.every(isAtomicCutTarget);
}
var atomicCutTail = Promise.resolve();
function serializeAtomicCut(task) {
  const next = atomicCutTail.then(task, task);
  atomicCutTail = next.then(
    () => void 0,
    () => void 0
  );
  return next;
}
function isElementPatchRequest(value) {
  if (typeof value !== "object" || value === null) return false;
  if (!("target" in value) || typeof value.target !== "object" || value.target === null) {
    return false;
  }
  return "operations" in value && Array.isArray(value.operations) && value.operations.length > 0;
}
function isElementPatchBatchRequest(value) {
  return typeof value === "object" && value !== null && "sourceFile" in value && typeof value.sourceFile === "string" && value.sourceFile.length > 0 && "patches" in value && Array.isArray(value.patches) && value.patches.length > 0 && value.patches.every(isElementPatchRequest);
}
function findUnsafeElementPatchBatchValues(batches) {
  return batches.flatMap(
    (batch) => batch.patches.flatMap((patch) => findUnsafeDomPatchValues(patch))
  );
}
function foldElementPatches(originalContent, patches) {
  let content = originalContent;
  const matched = [];
  for (const patch of patches) {
    const result = patchElementInHtml(content, patch.target, patch.operations);
    content = result.html;
    matched.push(result.matched);
  }
  return { content, matched };
}
var PATCH_CONFLICT_ATTEMPTS = 3;
var ID_ATTRIBUTE = /[\s"'/]id\s*=\s*(?=(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))/gi;
function projectHtmlIds(projectDir) {
  const ids = /* @__PURE__ */ new Set();
  for (const rel of walkDir(projectDir)) {
    if (!rel.endsWith(".html") || isInHiddenOrVendorDir(rel)) continue;
    let html;
    try {
      html = readFileSync4(join4(projectDir, rel), "utf-8");
    } catch {
      continue;
    }
    for (const m of html.matchAll(ID_ATTRIBUTE)) ids.add(m[1] ?? m[2] ?? m[3] ?? "");
  }
  return ids;
}
function commitElementPatchBatches(projectDir, batches, writeFile = (path, content) => replaceFileAtomically2(path, content, statSync3(path).mode), requestToken) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return foldAndCommitElementPatchBatches(projectDir, batches, writeFile, requestToken);
    } catch (error) {
      if (!(error instanceof FileChangedError)) throw error;
      if (attempt === PATCH_CONFLICT_ATTEMPTS)
        return { error: "conflict", sourceFile: error.sourceFile };
    }
  }
}
function foldAndCommitElementPatchBatches(projectDir, batches, writeFile, requestToken) {
  const resolvedPaths = /* @__PURE__ */ new Set();
  const prepared = [];
  for (const batch of batches) {
    const absPath = pinMarkupFile(projectDir, batch.sourceFile);
    if (!absPath) return { error: "forbidden", sourceFile: batch.sourceFile };
    if (resolvedPaths.has(absPath)) return { error: "duplicate", sourceFile: batch.sourceFile };
    resolvedPaths.add(absPath);
    let before;
    try {
      before = readFileSync4(absPath, "utf-8");
    } catch {
      return { error: "not-found", sourceFile: batch.sourceFile };
    }
    const folded = foldElementPatches(before, batch.patches);
    prepared.push({
      sourceFile: batch.sourceFile,
      absPath,
      before,
      matched: folded.matched,
      after: folded.content
    });
  }
  const durable = prepared.every((file) => file.matched.every(Boolean));
  if (!durable) {
    return {
      durable: false,
      files: prepared.map((file) => ({
        sourceFile: file.sourceFile,
        changed: false,
        matched: file.matched,
        before: file.before,
        after: file.before
      }))
    };
  }
  const applied = applyFileMutations(
    projectDir,
    prepared.map(({ sourceFile, absPath, before, after }) => ({
      sourceFile,
      absPath,
      before,
      after
    })),
    requestToken,
    writeFile
  );
  const files = applied.map((file, index) => ({
    sourceFile: file.sourceFile,
    changed: file.changed,
    matched: prepared[index]?.matched ?? [],
    before: file.before,
    after: file.after,
    backupPath: file.backupPath ?? void 0
  }));
  return { durable: true, files };
}
function commitElementPatchBatchesWithReceipts(c, projectDir, batches) {
  return commitElementPatchBatches(
    projectDir,
    batches,
    void 0,
    c.req.header("X-Hyperframes-Write-Token")
  );
}
function writeFileWithReceipt(c, filePath, absPath, html) {
  const overwrote = readFileSync4(absPath);
  replaceFileAtomically2(absPath, html, statSync3(absPath).mode);
  const version = fileContentVersion(html);
  const writeToken = createWriteToken(c.req.header("X-Hyperframes-Write-Token"));
  recordFileWriteReceipt(absPath, { path: filePath, version, writeToken, overwrote });
  return { version, writeToken };
}
function writeMutationResult(c, projectDir, filePath, absPath, html, original) {
  const backup = snapshotBeforeWrite(projectDir, absPath);
  if (backup.error) {
    return heldFileAnswer(c, backup.cause) ?? c.json({ error: `backup failed: ${backup.error}` }, 500);
  }
  if (readFileSync4(absPath, "utf-8") !== original) {
    return c.json({ error: "file changed", conflict: true, path: filePath }, 409);
  }
  const { version } = writeFileWithReceipt(c, filePath, absPath, html);
  return { backupPath: backupPathForResponse(projectDir, backup.backupPath), version };
}
function writeIfChanged(c, projectDir, filePath, absPath, original, next) {
  if (next === original) {
    return c.json({ ok: true, changed: false, content: original, path: filePath });
  }
  const mutationResult = writeMutationResult(c, projectDir, filePath, absPath, next, original);
  if (mutationResult instanceof Response) return mutationResult;
  const { backupPath } = mutationResult;
  return c.json({
    ok: true,
    changed: true,
    content: next,
    path: filePath,
    backupPath
  });
}
function rejectUnsafeMutationValues(c, unsafeFields) {
  return c.json(
    {
      error: "mutation contains unsafe values",
      fields: unsafeFields.map((field) => field.path),
      unsafeValues: unsafeFields
    },
    400
  );
}
function elementPatchBatchCommitErrorResponse(c, error, sourceFile) {
  if (error === "conflict")
    return c.json({ error: "file changed", conflict: true, sourceFile }, 409);
  if (error === "not-found") return c.json({ error, sourceFile }, 404);
  if (error === "forbidden") return c.json({ error, sourceFile }, 403);
  return c.json({ error: "duplicate source file", sourceFile }, 400);
}
async function parseMutationBody(c) {
  const body = await c.req.json().catch(() => null);
  if (!body?.target) {
    return { error: c.json({ error: "target required" }, 400) };
  }
  return { target: body.target, body };
}
function ensureDir(projectDir, filePath) {
  mkdirWithinProject(projectDir, dirname2(filePath));
}
function forbiddenWriteTarget(c, projectDir, path) {
  return resolveWithinProject(projectDir, path) ? c.json({ error: "forbidden", why: "protected_path" }, 403) : c.json({ error: "forbidden" }, 403);
}
function generateCopyPath(projectDir, originalPath) {
  const ext = originalPath.includes(".") ? "." + originalPath.split(".").pop() : "";
  const base = ext ? originalPath.slice(0, -ext.length) : originalPath;
  const copyMatch = base.match(/ \(copy(?: (\d+))?\)$/);
  const cleanBase = copyMatch ? base.slice(0, -copyMatch[0].length) : base;
  let num = copyMatch ? copyMatch[1] ? parseInt(copyMatch[1]) + 1 : 2 : 1;
  let candidate = num === 1 ? `${cleanBase} (copy)${ext}` : `${cleanBase} (copy ${num})${ext}`;
  while (existsSync3(resolve(projectDir, candidate))) {
    num++;
    candidate = `${cleanBase} (copy ${num})${ext}`;
  }
  return candidate;
}
function walkFiles(dir, filter) {
  const results = [];
  for (const entry of readableEntries(dir)) {
    const full = join4(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".thumbnails" || entry.name === "renders" || entry.name === ".transcode-cache")
        continue;
      results.push(...walkFiles(full, filter));
    } else if (filter(entry.name)) {
      results.push(full);
    }
  }
  return results;
}
var SKIPPED_ENTRY = /* @__PURE__ */ new Set(["EACCES", "EPERM", "ENOENT"]);
function skippable(error) {
  return error instanceof Error && SKIPPED_ENTRY.has(error.code ?? "");
}
function readableEntries(dir) {
  try {
    return readdirSync3(dir, { withFileTypes: true });
  } catch (error) {
    if (skippable(error)) return [];
    throw error;
  }
}
function readableText(file) {
  try {
    return readFileSync4(file, "utf-8");
  } catch (error) {
    if (skippable(error)) return null;
    throw error;
  }
}
function projectPaths(root, dir = root, prefix = "", ancestors = /* @__PURE__ */ new Set()) {
  return readableEntries(dir).flatMap((entry) => {
    const [path, full] = [`${prefix}${entry.name}`, join4(dir, entry.name)];
    const real = entry.name === "node_modules" ? null : directoryReal(entry, full);
    if (real === null || ancestors.has(real) || !isSafePath(root, full)) return [path];
    return [path, ...projectPaths(root, full, `${path}/`, /* @__PURE__ */ new Set([...ancestors, real]))];
  });
}
function directoryReal(entry, full) {
  try {
    return entry.isDirectory() || entry.isSymbolicLink() && statSync3(full).isDirectory() ? realpathSync(full) : null;
  } catch {
    return null;
  }
}
function updateReferences(projectDir, oldPath, newPath, isDirectory) {
  const textFiles = walkFiles(projectDir, canNameFiles);
  const rewrite = referenceRewriter(oldPath, newPath, isDirectory, projectPaths(projectDir));
  let updatedCount = 0;
  const unchanged = [];
  for (const file of textFiles) {
    if (!isSafePath(projectDir, file) || isPrivateProjectFile(projectDir, file)) continue;
    const content = readableText(file);
    if (content === null) continue;
    const updated = rewrite(content, referenceSyntax(file));
    if (updated === content) continue;
    if (!isWritableProjectFile(projectDir, file)) {
      unchanged.push(projectRelativePath(projectDir, file));
      continue;
    }
    replaceFileAtomically2(file, updated, statSync3(file).mode);
    updatedCount++;
  }
  return { updated: updatedCount, unchanged };
}
var escapeScriptEndTags = (code) => code.replace(/<\/(script)/gi, "<\\/$1");
function extractGsapScriptBlock(html) {
  const { document } = parseHTML3(ensureHfIds(html));
  const scripts = [
    ...document.querySelectorAll("script:not([src])"),
    ...Array.from(document.querySelectorAll("template")).flatMap(
      (tmpl) => Array.from(tmpl.querySelectorAll("script:not([src])"))
    )
  ];
  const script = findTimelineScript(scripts);
  if (!script) return null;
  return {
    scriptText: script.textContent || "",
    document,
    root: clipQueryRoot(script),
    replaceScript(newText) {
      script.textContent = escapeScriptEndTags(newText);
      return document.toString();
    }
  };
}
function stripGsapAnimationsForSelector(html, selector) {
  const block = extractGsapScriptBlock(html);
  if (!block) return html;
  const parsed = parseGsapScriptAcorn(block.scriptText);
  const matching = parsed.animations.filter((a) => a.targetSelector === selector);
  if (matching.length === 0) return html;
  let script = block.scriptText;
  for (const anim of [...matching].reverse()) {
    script = removeAnimationFromScript(script, anim.id);
  }
  return block.replaceScript(script);
}
function bakeGroupTransformIntoMembers(html, groupId, members, groupCenter) {
  const block = extractGsapScriptBlock(html);
  if (!block) return html;
  const parsed = parseGsapScriptAcorn(block.scriptText);
  const groupSel = `#${groupId}`;
  const groupSets = parsed.animations.filter(
    (a) => a.targetSelector === groupSel && a.method === "set"
  );
  if (groupSets.length === 0) return html;
  const gt = {};
  for (const s of groupSets) {
    for (const [k, v] of Object.entries(s.properties)) if (typeof v === "number") gt[k] = v;
  }
  const gx = gt.x ?? 0;
  const gy = gt.y ?? 0;
  const gz = gt.z ?? 0;
  const grot = gt.rotation ?? 0;
  const gscale = gt.scale ?? 1;
  const isScaleAxis = (k) => k === "scale" || k === "scaleX" || k === "scaleY";
  const groupIsIdentity = Object.entries(gt).every(
    ([k, v]) => isScaleAxis(k) ? v === 1 : v === 0
  );
  if (groupIsIdentity) return html;
  const rad = grot * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const round32 = (n) => Math.round(n * 1e3) / 1e3;
  let script = block.scriptText;
  for (const m of members) {
    const memberSel = `#${m.id}`;
    const sets = parsed.animations.filter(
      (a) => a.targetSelector === memberSel && a.method === "set"
    );
    const mProps = {};
    for (const s of sets) Object.assign(mProps, s.properties);
    const mx = typeof mProps.x === "number" ? mProps.x : 0;
    const my = typeof mProps.y === "number" ? mProps.y : 0;
    const dx = m.cx + mx - groupCenter.cx;
    const dy = m.cy + my - groupCenter.cy;
    const visX = groupCenter.cx + gscale * (cos * dx - sin * dy) + gx;
    const visY = groupCenter.cy + gscale * (sin * dx + cos * dy) + gy;
    const newProps = {
      ...mProps,
      x: round32(visX - m.cx),
      y: round32(visY - m.cy)
    };
    if (gz !== 0) newProps.z = (typeof mProps.z === "number" ? mProps.z : 0) + gz;
    if (grot !== 0) {
      newProps.rotation = round32(
        (typeof mProps.rotation === "number" ? mProps.rotation : 0) + grot
      );
    }
    if (gscale !== 1) {
      newProps.scale = round32((typeof mProps.scale === "number" ? mProps.scale : 1) * gscale);
    }
    const pivoted = /* @__PURE__ */ new Set(["x", "y", "z", "rotation", "scale"]);
    for (const [k, v] of Object.entries(gt)) {
      if (pivoted.has(k) || typeof v !== "number") continue;
      if (k === "scaleX" || k === "scaleY") {
        if (v !== 1) newProps[k] = round32((typeof mProps[k] === "number" ? mProps[k] : 1) * v);
      } else if (k === "transformPerspective") {
        if (typeof mProps[k] !== "number") newProps[k] = v;
      } else if (v !== 0) {
        newProps[k] = round32((typeof mProps[k] === "number" ? mProps[k] : 0) + v);
      }
    }
    for (const s of [...sets].reverse()) {
      script = removeAnimationFromScript(script, s.id);
    }
    script = addAnimationToScript(script, {
      targetSelector: memberSel,
      method: "set",
      position: 0,
      properties: newProps,
      global: true
    }).script;
  }
  return block.replaceScript(script);
}
function stripStudioEditsFromTarget(document, selector) {
  if (!selector) return 0;
  let stripped = 0;
  try {
    for (const el of document.querySelectorAll(selector)) {
      if (!isHTMLElement(el)) continue;
      const htmlEl = el;
      let touched = false;
      if (el.getAttribute("data-hf-studio-path-offset")) {
        const originalTranslate = el.getAttribute("data-hf-studio-original-inline-translate");
        htmlEl.style.removeProperty("--hf-studio-offset-x");
        htmlEl.style.removeProperty("--hf-studio-offset-y");
        if (originalTranslate) {
          htmlEl.style.setProperty("translate", originalTranslate);
        } else {
          htmlEl.style.removeProperty("translate");
        }
        el.removeAttribute("data-hf-studio-path-offset");
        el.removeAttribute("data-hf-studio-original-translate");
        el.removeAttribute("data-hf-studio-original-inline-translate");
        touched = true;
      }
      if (el.getAttribute("data-hf-studio-rotation")) {
        const originalRotate = el.getAttribute("data-hf-studio-original-inline-rotate");
        const originalOrigin = el.getAttribute("data-hf-studio-original-rotation-transform-origin");
        htmlEl.style.removeProperty("--hf-studio-rotation");
        if (originalRotate) {
          htmlEl.style.setProperty("rotate", originalRotate);
        } else {
          htmlEl.style.removeProperty("rotate");
        }
        if (originalOrigin) {
          htmlEl.style.setProperty("transform-origin", originalOrigin);
        } else {
          htmlEl.style.removeProperty("transform-origin");
        }
        el.removeAttribute("data-hf-studio-rotation");
        el.removeAttribute("data-hf-studio-rotation-draft");
        el.removeAttribute("data-hf-studio-original-rotate");
        el.removeAttribute("data-hf-studio-original-inline-rotate");
        el.removeAttribute("data-hf-studio-original-rotation-transform-origin");
        touched = true;
      }
      if (touched) stripped++;
    }
  } catch {
  }
  return stripped;
}
function keyframesWritePosition(keyframes) {
  return keyframes.some(
    (kf) => Object.keys(kf.properties).some((k) => classifyPropertyGroup(k) === "position")
  );
}
function keyframesWriteRotation(keyframes) {
  return keyframes.some(
    (kf) => Object.keys(kf.properties).some((k) => classifyPropertyGroup(k) === "rotation")
  );
}
function lastKeyframeOpacity(kfs) {
  if (!kfs) return void 0;
  for (let i = kfs.keyframes.length - 1; i >= 0; i--) {
    if ("opacity" in kfs.keyframes[i].properties) return kfs.keyframes[i].properties.opacity;
  }
  return void 0;
}
function resolveFinalOpacity(anim) {
  if (anim.method === "from") return null;
  const raw = anim.keyframes ? lastKeyframeOpacity(anim.keyframes) : anim.properties.opacity;
  if (raw == null) return null;
  if (typeof raw === "string" && /^[+\-*]=/.test(raw)) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num !== 0 ? num : null;
}
function bakeVisibilityOnDelete(document, anim) {
  const opacity = resolveFinalOpacity(anim);
  if (opacity === null) return;
  try {
    for (const el of document.querySelectorAll(anim.targetSelector)) {
      if (isHTMLElement(el)) el.style.setProperty("opacity", String(opacity));
    }
  } catch {
  }
}
function replaceInPlaceUnlessSetOrUnknown(scriptText, body) {
  const edit = { ...body, easeEach: resolveReplacementEaseEach(scriptText, body) };
  const inPlace = replaceTweenWithKeyframesInScript(scriptText, body.animationId, edit);
  if (inPlace !== null) return inPlace;
  const script = removeAnimationFromScript(scriptText, body.animationId);
  return addAnimationWithKeyframesToScript(
    script,
    body.targetSelector,
    body.position,
    body.duration,
    body.keyframes,
    body.ease,
    edit.easeEach
  ).script;
}
function resolveReplacementEaseEach(scriptText, request) {
  if (request.easeEach !== void 0) return request.easeEach;
  const original = parseGsapScriptAcorn(scriptText).animations.find(
    (animation) => animation.id === request.animationId
  );
  if (!original?.arcPath?.enabled) return void 0;
  return original?.keyframes?.easeEach ?? original?.ease;
}
var HOLD_SYNC_MUTATION_TYPES = /* @__PURE__ */ new Set([
  "add-keyframe",
  "update-keyframe",
  "remove-keyframe",
  "move-keyframe",
  "resize-keyframed-tween",
  "remove-all-keyframes",
  "add-with-keyframes",
  "replace-with-keyframes",
  "convert-to-keyframes",
  "materialize-keyframes",
  "update-motion-path-point",
  "add-motion-path-point",
  "remove-motion-path-point",
  // Authors a fresh motionPath tween whose parsed first keyframe is (0,0); if it lands
  // at position > 0 the element snaps home at t=0 without a pre-tween hold-`set`.
  "add-motion-path",
  // Can move a tween's `position` (start) across the t=0 boundary, which flips whether a
  // keyframed position tween needs a hold (started at 0 → moved later, or vice versa).
  "update-meta",
  // Time-shift / time-scale tweens, which can move a keyframed position tween's start
  // across t=0, flipping hold need; stale holds are not repositioned by these ops.
  "shift-positions",
  "shift-positions-batch",
  "scale-positions",
  // Retargets keyframed position tweens to a cloned element's selector; the old hold is
  // keyed to the prior selector, so holds must be rebuilt for the new target.
  "split-animations",
  "delete",
  "delete-all-for-selector"
]);
async function executeGsapMutation(body, block, respond, writer) {
  if (writer === "recast") {
    return executeGsapMutationRecast(body, block, respond);
  }
  return executeGsapMutationAcorn(body, block, respond);
}
function validateGsapMutationRequest(c, body) {
  if (!body || typeof body !== "object" || !("type" in body) || !body.type) {
    return c.json({ error: "mutation type required" }, 400);
  }
  if (containsRawGsapExpression(body)) {
    return c.json({ error: "raw JavaScript expressions are not accepted" }, 400);
  }
  const unsafeFields = findUnsafeMutationValues(body);
  if (unsafeFields.length > 0) return rejectUnsafeMutationValues(c, unsafeFields);
  if (body.type === "shift-positions-batch" && (!("shifts" in body) || !Array.isArray(body.shifts))) {
    return c.json({ error: "shift-positions-batch requires a `shifts` array" }, 400);
  }
  return null;
}
function containsRawGsapExpression(value) {
  if (typeof value === "string") return value.startsWith("__raw:");
  if (Array.isArray(value)) return value.some(containsRawGsapExpression);
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some(containsRawGsapExpression);
}
async function prepareGsapMutationScript(c, res, firstMutation) {
  const beforeHtml = readFileSync4(res.absPath, "utf-8");
  let html = beforeHtml;
  let block = extractGsapScriptBlock(html);
  if (!block && (firstMutation.type === "add" || firstMutation.type === "add-with-keyframes")) {
    const compId = html.match(/data-composition-id="([^"]+)"/)?.[1] ?? "main";
    const { GSAP_CDN } = await import("@hyperframes/core");
    const bootstrap = [
      `<script src="${GSAP_CDN}"></script>`,
      "<script>",
      "window.__timelines = window.__timelines || {};",
      "const tl = gsap.timeline({ paused: true });",
      `window.__timelines["${compId}"] = tl;`,
      "</script>"
    ].join("\n");
    const [first, second] = hasCompositionOutsideTemplates(html) ? ["body", "template"] : ["template", "body"];
    html = insertBeforeCloseTag(html, first, `${bootstrap}
`) ?? insertBeforeCloseTag(html, second, `${bootstrap}
`) ?? `${html}
${bootstrap}`;
    block = extractGsapScriptBlock(html);
  }
  if (!block && (firstMutation.type === "shift-positions" || firstMutation.type === "scale-positions" || firstMutation.type === "shift-positions-batch")) {
    return c.json({
      ok: true,
      changed: false,
      mutated: false,
      parsed: { animations: [], timelineVar: "tl", preamble: "", postamble: "" },
      before: html,
      after: html,
      scriptText: "",
      path: res.filePath,
      backupPath: null
    });
  }
  if (!block) return c.json({ error: "no GSAP script found in file" }, 400);
  return { html, beforeHtml, block };
}
function retimeRuns(mutations) {
  const runs = /* @__PURE__ */ new Map();
  let start = -1;
  mutations.forEach((mutation, index) => {
    const retime = clipRetimeOf(mutation);
    if (!retime) return void (start = -1);
    if (start < 0) runs.set(start = index, []);
    runs.get(start).push(retime);
  });
  return runs;
}
function clipRetimeOf(mutation) {
  if (mutation.type === "shift-positions") {
    const { targetSelector: targetSelector2, delta } = mutation;
    return targetSelector2 && Number.isFinite(delta) && delta !== 0 ? { kind: "shift", targetSelector: targetSelector2, delta } : "no-op";
  }
  if (mutation.type !== "scale-positions") return null;
  const { targetSelector, oldStart, oldDuration, newStart, newDuration } = mutation;
  const finite = [oldStart, oldDuration, newStart, newDuration].every(Number.isFinite);
  if (!targetSelector || !finite || oldDuration <= 0 || newDuration <= 0) return "no-op";
  if (oldStart === newStart && oldDuration === newDuration) return "no-op";
  return { kind: "scale", targetSelector, oldStart, oldDuration, newStart, newDuration };
}
function retimeRun(script, run, root) {
  const live = run.filter((slot) => slot !== "no-op");
  const retimed = retimeClipTweensInScript(script, live, root);
  const synced = syncPositionHoldsBeforeKeyframes(retimed.script, script);
  let next = 0;
  const changed = run.map((slot) => slot !== "no-op" && retimed.changed[next++]);
  if (synced !== retimed.script) changed[changed.length - 1] = true;
  return { script: synced, changed: synced === script ? changed.map(() => false) : changed };
}
async function applyGsapMutations(c, res, mutations) {
  const firstMutation = mutations[0];
  if (!firstMutation) return c.json({ error: "mutations array required" }, 400);
  const prepared = await prepareGsapMutationScript(c, res, firstMutation);
  if (prepared instanceof Response) return prepared;
  const { html, beforeHtml, block } = prepared;
  let lengthIsAuthored;
  const initialScript = block.scriptText;
  const skippedSelectors = /* @__PURE__ */ new Set();
  const respond = (data, status) => status ? c.json(data, status) : c.json(data);
  let writer;
  try {
    writer = resolveGsapWriter({
      HYPERFRAMES_GSAP_WRITER: process.env["HYPERFRAMES_GSAP_WRITER"]
    });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
  const mutationChanges = [];
  const retimes = writer === "acorn" ? retimeRuns(mutations) : /* @__PURE__ */ new Map();
  for (let index = 0; index < mutations.length; index++) {
    const run = retimes.get(index);
    if (run) {
      const retimed = retimeRun(block.scriptText, run, block.root);
      mutationChanges.push(...retimed.changed);
      block.scriptText = retimed.script;
      index += run.length - 1;
      continue;
    }
    const mutation = mutations[index];
    const previousScript = block.scriptText;
    const result = await executeGsapMutation(mutation, block, respond, writer);
    if (result instanceof Response) return result;
    let newScript = typeof result === "string" ? result : result.script;
    if (typeof result !== "string") {
      for (const selector of result.skippedSelectors) skippedSelectors.add(selector);
    }
    if (HOLD_SYNC_MUTATION_TYPES.has(mutation.type)) {
      lengthIsAuthored ??= !lengthIsTimeline(res.project.dir, res.filePath);
      if (lengthIsAuthored) newScript = trimTrailingKeyframeSpans(previousScript, newScript);
      newScript = writer === "acorn" ? syncPositionHoldsBeforeKeyframes(newScript, previousScript) : (await loadGsapParser()).syncPositionHoldsBeforeKeyframes(newScript, previousScript);
    }
    mutationChanges.push(newScript !== previousScript);
    block.scriptText = newScript;
  }
  const changed = block.scriptText !== initialScript;
  const newHtml = changed ? block.replaceScript(block.scriptText) : html;
  let backupPath = null;
  if (readFileSync4(res.absPath, "utf-8") !== beforeHtml) {
    return c.json({ error: "file changed during GSAP mutation", conflict: true }, 409);
  }
  if (changed) {
    const mutationResult = writeMutationResult(
      c,
      res.project.dir,
      res.filePath,
      res.absPath,
      newHtml,
      beforeHtml
    );
    if (mutationResult instanceof Response) return mutationResult;
    backupPath = mutationResult.backupPath;
  }
  const responsePayload = {
    ok: true,
    changed,
    mutated: changed,
    mutationChanges,
    parsed: parseGsapScriptAcorn(block.scriptText),
    before: beforeHtml,
    after: newHtml,
    scriptText: block.scriptText,
    path: res.filePath,
    version: fileContentVersion(newHtml),
    backupPath
  };
  if (skippedSelectors.size > 0) responsePayload.skippedSelectors = [...skippedSelectors];
  c.header("ETag", responsePayload.version);
  return c.json(responsePayload);
}
function executeGsapMutationAcorn(body, block, respond) {
  function requireAnimation(scriptText, animationId) {
    const parsed = parseGsapScriptAcorn(scriptText);
    const anim = parsed.animations.find((a) => a.id === animationId);
    if (!anim) return { err: respond({ error: "animation not found" }, 404) };
    return { anim };
  }
  function requireFromToAnimation(scriptText, animationId) {
    const result = requireAnimation(scriptText, animationId);
    if ("err" in result) return result;
    if (result.anim.method !== "fromTo")
      return { err: respond({ error: "animation is not a fromTo" }, 400) };
    return result;
  }
  switch (body.type) {
    case "update-property":
    case "add-property": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const val = body.type === "update-property" ? body.value : body.defaultValue;
      return updateAnimationInScript(block.scriptText, body.animationId, {
        properties: { ...r.anim.properties, [body.property]: val }
      });
    }
    case "update-properties": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      return updateAnimationInScript(block.scriptText, body.animationId, {
        properties: { ...r.anim.properties, ...body.properties }
      });
    }
    case "update-from-property":
    case "add-from-property": {
      const r = requireFromToAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const val = body.type === "update-from-property" ? body.value : body.defaultValue;
      return updateAnimationInScript(block.scriptText, body.animationId, {
        fromProperties: { ...r.anim.fromProperties ?? {}, [body.property]: val }
      });
    }
    case "update-meta": {
      return updateAnimationInScript(block.scriptText, body.animationId, body.updates);
    }
    case "add": {
      if (body.fromProperties && body.method !== "fromTo") {
        return respond({ error: "fromProperties is only valid for method=fromTo" }, 400);
      }
      if (Object.keys(body.properties).some((key) => {
        const group = classifyPropertyGroup(key);
        return group === "position" || group === "rotation";
      })) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      const result = addAnimationToScript(block.scriptText, {
        targetSelector: body.targetSelector,
        method: body.method,
        position: body.position,
        duration: body.duration,
        ease: body.ease,
        properties: body.properties,
        fromProperties: body.fromProperties,
        ...body.global ? { global: true } : {}
      });
      return result.script;
    }
    case "delete": {
      const delTarget = requireAnimation(block.scriptText, body.animationId);
      if (!("err" in delTarget) && body.stripStudioEdits) {
        stripStudioEditsFromTarget(block.document, delTarget.anim.targetSelector);
        bakeVisibilityOnDelete(block.document, delTarget.anim);
      }
      return removeAnimationFromScript(block.scriptText, body.animationId);
    }
    case "delete-all-for-selector": {
      const parsed = parseGsapScriptAcorn(block.scriptText);
      const matching = parsed.animations.filter((a) => a.targetSelector === body.targetSelector);
      if (matching.length === 0) return block.scriptText;
      stripStudioEditsFromTarget(block.document, body.targetSelector);
      let script = block.scriptText;
      for (const anim of matching.reverse()) {
        script = removeAnimationFromScript(script, anim.id);
      }
      return script;
    }
    case "consolidate-position-writes": {
      if (!body.targetSelector) return block.scriptText;
      return dedupePositionWritesInScript(
        block.scriptText,
        body.targetSelector,
        body.keepAnimationId
      );
    }
    case "remove-property": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const filtered = { ...r.anim.properties };
      delete filtered[body.property];
      return updateAnimationInScript(block.scriptText, body.animationId, {
        properties: filtered
      });
    }
    case "remove-from-property": {
      const r = requireFromToAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const filtered = { ...r.anim.fromProperties ?? {} };
      delete filtered[body.property];
      return updateAnimationInScript(block.scriptText, body.animationId, {
        fromProperties: filtered
      });
    }
    case "add-keyframe": {
      return addKeyframeToScript(
        block.scriptText,
        body.animationId,
        body.percentage,
        body.properties,
        body.ease,
        body.backfillDefaults
      );
    }
    case "remove-keyframe": {
      return removeKeyframeFromScript(block.scriptText, body.animationId, body.percentage);
    }
    case "move-keyframe": {
      return moveKeyframeInScript(
        block.scriptText,
        body.animationId,
        body.fromPercentage,
        body.toPercentage
      );
    }
    case "resize-keyframed-tween": {
      return resizeKeyframedTweenInScript(
        block.scriptText,
        body.animationId,
        body.position,
        body.duration,
        body.pctRemap
      );
    }
    case "update-keyframe": {
      return updateKeyframeInScript(
        block.scriptText,
        body.animationId,
        body.percentage,
        body.properties,
        body.ease
      );
    }
    case "convert-to-keyframes": {
      return convertToKeyframesFromScript(
        block.scriptText,
        body.animationId,
        body.resolvedFromValues,
        body.duration
      );
    }
    case "remove-all-keyframes": {
      const preCollapse = requireAnimation(block.scriptText, body.animationId);
      if (!("err" in preCollapse)) {
        bakeVisibilityOnDelete(block.document, preCollapse.anim);
      }
      return removeAllKeyframesFromScript(block.scriptText, body.animationId);
    }
    case "materialize-keyframes": {
      if (body.allElements && body.allElements.length > 0) {
        return unrollDynamicAnimations(block.scriptText, body.animationId, body.allElements);
      }
      return materializeKeyframesFromScript(
        block.scriptText,
        body.animationId,
        body.keyframes,
        body.easeEach,
        body.resolvedSelector
      );
    }
    case "set-arc-path": {
      return setArcPathInScript(block.scriptText, body.animationId, {
        enabled: body.enabled,
        autoRotate: body.autoRotate ?? false,
        segments: body.segments ?? []
      });
    }
    case "update-arc-segment": {
      return updateArcSegmentInScript(block.scriptText, body.animationId, body.segmentIndex, {
        ...body.curviness !== void 0 ? { curviness: body.curviness } : {},
        ...body.cp1 ? { cp1: body.cp1 } : {},
        ...body.cp2 ? { cp2: body.cp2 } : {}
      });
    }
    case "update-motion-path-point": {
      return updateMotionPathPointInScript(block.scriptText, body.animationId, body.pointIndex, {
        x: body.x,
        y: body.y
      });
    }
    case "add-motion-path-point": {
      return addMotionPathPointInScript(block.scriptText, body.animationId, body.index, {
        x: body.x,
        y: body.y
      });
    }
    case "remove-motion-path-point": {
      return removeMotionPathPointInScript(block.scriptText, body.animationId, body.index);
    }
    case "add-motion-path": {
      return addMotionPathToScript(
        block.scriptText,
        body.targetSelector,
        body.position,
        body.duration,
        { x: body.x, y: body.y },
        body.ease
      ).script;
    }
    case "remove-arc-path": {
      return removeArcPathFromScript(block.scriptText, body.animationId);
    }
    case "add-with-keyframes": {
      if (keyframesWritePosition(body.keyframes) || keyframesWriteRotation(body.keyframes)) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      const result = addAnimationWithKeyframesToScript(
        block.scriptText,
        body.targetSelector,
        body.position,
        body.duration,
        body.keyframes,
        body.ease,
        body.easeEach
      );
      return result.script;
    }
    case "replace-with-keyframes": {
      if (keyframesWritePosition(body.keyframes) || keyframesWriteRotation(body.keyframes)) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      return replaceInPlaceUnlessSetOrUnknown(block.scriptText, body);
    }
    case "split-animations": {
      if (typeof body.originalId !== "string" || !body.originalId || typeof body.newId !== "string" || !body.newId || typeof body.splitTime !== "number" || !Number.isFinite(body.splitTime) || typeof body.elementStart !== "number" || !Number.isFinite(body.elementStart) || typeof body.elementDuration !== "number" || !Number.isFinite(body.elementDuration) || body.elementDuration <= 0) {
        return respond(
          {
            error: "split-animations requires originalId, newId (non-empty strings), splitTime, elementStart (finite numbers), and elementDuration (positive number)"
          },
          400
        );
      }
      return splitAnimationsInScript(block.scriptText, {
        originalId: body.originalId,
        newId: body.newId,
        splitTime: body.splitTime,
        elementStart: body.elementStart,
        elementDuration: body.elementDuration
      });
    }
    case "split-into-property-groups": {
      const result = splitIntoPropertyGroupsFromScript(block.scriptText, body.animationId);
      return result.script;
    }
    case "unroll-timeline": {
      return unrollComputedTimeline(block.scriptText);
    }
    case "shift-positions-batch": {
      const shifts = body.shifts.filter((s) => s.targetSelector && Number.isFinite(s.delta) && s.delta !== 0).map((s) => ({ kind: "shift", targetSelector: s.targetSelector, delta: s.delta }));
      return retimeClipTweensInScript(block.scriptText, shifts, block.root).script;
    }
    case "shift-positions":
    case "scale-positions": {
      const retime = clipRetimeOf(body);
      return retime && retime !== "no-op" ? retimeClipTweensInScript(block.scriptText, [retime], block.root).script : block.scriptText;
    }
    default:
      return respond({ error: `unknown mutation type: ${body.type}` }, 400);
  }
}
async function executeGsapMutationRecast(body, block, respond) {
  const parser = await loadGsapParser();
  const {
    updateAnimationInScript: updateAnimationInScript2,
    addAnimationToScript: addAnimationToScript2,
    removeAnimationFromScript: removeAnimationFromScript2,
    addKeyframeToScript: addKeyframeToScript2,
    removeKeyframeFromScript: removeKeyframeFromScript2,
    moveKeyframeInScript: moveKeyframeInScript2,
    resizeKeyframedTweenInScript: resizeKeyframedTweenInScript2,
    updateKeyframeInScript: updateKeyframeInScript2,
    convertToKeyframesInScript,
    removeAllKeyframesFromScript: removeAllKeyframesFromScript2,
    materializeKeyframesInScript,
    unrollDynamicAnimations: unrollDynamicAnimations2,
    setArcPathInScript: setArcPathInScript2,
    updateArcSegmentInScript: updateArcSegmentInScript2,
    updateMotionPathPointInScript: updateMotionPathPointInScript2,
    addMotionPathPointInScript: addMotionPathPointInScript2,
    removeMotionPathPointInScript: removeMotionPathPointInScript2,
    addMotionPathToScript: addMotionPathToScript2,
    removeArcPathFromScript: removeArcPathFromScript2,
    addAnimationWithKeyframesToScript: addAnimationWithKeyframesToScript2,
    splitAnimationsInScript: splitAnimationsInScript2,
    splitIntoPropertyGroups,
    dedupePositionWritesInScript: dedupePositionWritesInScript2
  } = parser;
  function requireAnimation(scriptText, animationId) {
    const parsed = parseGsapScriptAcorn(scriptText);
    const anim = parsed.animations.find((a) => a.id === animationId);
    if (!anim) return { err: respond({ error: "animation not found" }, 404) };
    return { anim };
  }
  function requireFromToAnimation(scriptText, animationId) {
    const result = requireAnimation(scriptText, animationId);
    if ("err" in result) return result;
    if (result.anim.method !== "fromTo")
      return { err: respond({ error: "animation is not a fromTo" }, 400) };
    return result;
  }
  switch (body.type) {
    case "update-property":
    case "add-property": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const val = body.type === "update-property" ? body.value : body.defaultValue;
      return updateAnimationInScript2(block.scriptText, body.animationId, {
        properties: { ...r.anim.properties, [body.property]: val }
      });
    }
    case "update-properties": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      return updateAnimationInScript2(block.scriptText, body.animationId, {
        properties: { ...r.anim.properties, ...body.properties }
      });
    }
    case "update-from-property":
    case "add-from-property": {
      const r = requireFromToAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const val = body.type === "update-from-property" ? body.value : body.defaultValue;
      return updateAnimationInScript2(block.scriptText, body.animationId, {
        fromProperties: { ...r.anim.fromProperties ?? {}, [body.property]: val }
      });
    }
    case "update-meta": {
      return updateAnimationInScript2(block.scriptText, body.animationId, body.updates);
    }
    case "add": {
      if (body.fromProperties && body.method !== "fromTo") {
        return respond({ error: "fromProperties is only valid for method=fromTo" }, 400);
      }
      if (Object.keys(body.properties).some((k) => {
        const group = classifyPropertyGroup(k);
        return group === "position" || group === "rotation";
      })) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      const result = addAnimationToScript2(block.scriptText, {
        targetSelector: body.targetSelector,
        method: body.method,
        position: body.position,
        duration: body.duration,
        ease: body.ease,
        properties: body.properties,
        fromProperties: body.fromProperties,
        ...body.global ? { global: true } : {}
      });
      return result.script;
    }
    case "delete": {
      const delTarget = requireAnimation(block.scriptText, body.animationId);
      if (!("err" in delTarget) && body.stripStudioEdits) {
        stripStudioEditsFromTarget(block.document, delTarget.anim.targetSelector);
        bakeVisibilityOnDelete(block.document, delTarget.anim);
      }
      return removeAnimationFromScript2(block.scriptText, body.animationId);
    }
    case "delete-all-for-selector": {
      const parsed = parseGsapScriptAcorn(block.scriptText);
      const matching = parsed.animations.filter((a) => a.targetSelector === body.targetSelector);
      if (matching.length === 0) return block.scriptText;
      stripStudioEditsFromTarget(block.document, body.targetSelector);
      let script = block.scriptText;
      for (const anim of matching.reverse()) {
        script = removeAnimationFromScript2(script, anim.id);
      }
      return script;
    }
    case "consolidate-position-writes": {
      if (!body.targetSelector) return block.scriptText;
      return dedupePositionWritesInScript2(
        block.scriptText,
        body.targetSelector,
        body.keepAnimationId
      );
    }
    case "remove-property": {
      const r = requireAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const filtered = { ...r.anim.properties };
      delete filtered[body.property];
      return updateAnimationInScript2(block.scriptText, body.animationId, {
        properties: filtered
      });
    }
    case "remove-from-property": {
      const r = requireFromToAnimation(block.scriptText, body.animationId);
      if ("err" in r) return r.err;
      const filtered = { ...r.anim.fromProperties ?? {} };
      delete filtered[body.property];
      return updateAnimationInScript2(block.scriptText, body.animationId, {
        fromProperties: filtered
      });
    }
    case "add-keyframe": {
      return addKeyframeToScript2(
        block.scriptText,
        body.animationId,
        body.percentage,
        body.properties,
        body.ease,
        body.backfillDefaults
      );
    }
    case "remove-keyframe": {
      return removeKeyframeFromScript2(block.scriptText, body.animationId, body.percentage);
    }
    case "move-keyframe": {
      return moveKeyframeInScript2(
        block.scriptText,
        body.animationId,
        body.fromPercentage,
        body.toPercentage
      );
    }
    case "resize-keyframed-tween": {
      return resizeKeyframedTweenInScript2(
        block.scriptText,
        body.animationId,
        body.position,
        body.duration,
        body.pctRemap
      );
    }
    case "update-keyframe": {
      return updateKeyframeInScript2(
        block.scriptText,
        body.animationId,
        body.percentage,
        body.properties,
        body.ease
      );
    }
    case "convert-to-keyframes": {
      return convertToKeyframesInScript(
        block.scriptText,
        body.animationId,
        body.resolvedFromValues,
        body.duration
      );
    }
    case "remove-all-keyframes": {
      const preCollapse = requireAnimation(block.scriptText, body.animationId);
      if (!("err" in preCollapse)) {
        bakeVisibilityOnDelete(block.document, preCollapse.anim);
      }
      return removeAllKeyframesFromScript2(block.scriptText, body.animationId);
    }
    case "materialize-keyframes": {
      if (body.allElements && body.allElements.length > 0) {
        return unrollDynamicAnimations2(block.scriptText, body.animationId, body.allElements);
      }
      return materializeKeyframesInScript(
        block.scriptText,
        body.animationId,
        body.keyframes,
        body.easeEach,
        body.resolvedSelector
      );
    }
    case "set-arc-path": {
      return setArcPathInScript2(block.scriptText, body.animationId, {
        enabled: body.enabled,
        autoRotate: body.autoRotate ?? false,
        segments: body.segments ?? []
      });
    }
    case "update-arc-segment": {
      return updateArcSegmentInScript2(block.scriptText, body.animationId, body.segmentIndex, {
        ...body.curviness !== void 0 ? { curviness: body.curviness } : {},
        ...body.cp1 ? { cp1: body.cp1 } : {},
        ...body.cp2 ? { cp2: body.cp2 } : {}
      });
    }
    case "update-motion-path-point": {
      return updateMotionPathPointInScript2(block.scriptText, body.animationId, body.pointIndex, {
        x: body.x,
        y: body.y
      });
    }
    case "add-motion-path-point": {
      return addMotionPathPointInScript2(block.scriptText, body.animationId, body.index, {
        x: body.x,
        y: body.y
      });
    }
    case "remove-motion-path-point": {
      return removeMotionPathPointInScript2(block.scriptText, body.animationId, body.index);
    }
    case "add-motion-path": {
      const result = addMotionPathToScript2(
        block.scriptText,
        body.targetSelector,
        body.position,
        body.duration,
        { x: body.x, y: body.y },
        body.ease
      );
      return result.script;
    }
    case "remove-arc-path": {
      return removeArcPathFromScript2(block.scriptText, body.animationId);
    }
    case "add-with-keyframes": {
      if (keyframesWritePosition(body.keyframes) || keyframesWriteRotation(body.keyframes)) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      const result = addAnimationWithKeyframesToScript2(
        block.scriptText,
        body.targetSelector,
        body.position,
        body.duration,
        body.keyframes,
        body.ease,
        body.easeEach
      );
      return result.script;
    }
    case "replace-with-keyframes": {
      if (keyframesWritePosition(body.keyframes) || keyframesWriteRotation(body.keyframes)) {
        stripStudioEditsFromTarget(block.document, body.targetSelector);
      }
      return replaceInPlaceUnlessSetOrUnknown(block.scriptText, body);
    }
    case "split-animations": {
      if (typeof body.originalId !== "string" || !body.originalId || typeof body.newId !== "string" || !body.newId || typeof body.splitTime !== "number" || !Number.isFinite(body.splitTime) || typeof body.elementStart !== "number" || !Number.isFinite(body.elementStart) || typeof body.elementDuration !== "number" || !Number.isFinite(body.elementDuration) || body.elementDuration <= 0) {
        return respond(
          {
            error: "split-animations requires originalId, newId (non-empty strings), splitTime, elementStart (finite numbers), and elementDuration (positive number)"
          },
          400
        );
      }
      return splitAnimationsInScript2(block.scriptText, {
        originalId: body.originalId,
        newId: body.newId,
        splitTime: body.splitTime,
        elementStart: body.elementStart,
        elementDuration: body.elementDuration
      });
    }
    case "split-into-property-groups": {
      const result = splitIntoPropertyGroups(block.scriptText, body.animationId);
      return result.script;
    }
    case "unroll-timeline": {
      return unrollComputedTimeline(block.scriptText);
    }
    case "shift-positions": {
      const { targetSelector, delta } = body;
      if (!targetSelector || !Number.isFinite(delta) || delta === 0) return block.scriptText;
      const { shiftPositionsInScript } = parser;
      return shiftPositionsInScript(block.scriptText, targetSelector, delta, block.root);
    }
    case "shift-positions-batch": {
      const { shiftPositionsInScript } = parser;
      let script = block.scriptText;
      for (const s of body.shifts) {
        if (!s.targetSelector || !Number.isFinite(s.delta) || s.delta === 0) continue;
        script = shiftPositionsInScript(script, s.targetSelector, s.delta, block.root);
      }
      return script;
    }
    case "scale-positions": {
      const { targetSelector, oldStart, oldDuration, newStart, newDuration } = body;
      if (!targetSelector || !Number.isFinite(oldStart) || !Number.isFinite(oldDuration) || !Number.isFinite(newStart) || !Number.isFinite(newDuration) || oldDuration <= 0 || newDuration <= 0)
        return block.scriptText;
      if (oldStart === newStart && oldDuration === newDuration) return block.scriptText;
      const { scalePositionsInScript } = parser;
      return scalePositionsInScript(
        block.scriptText,
        targetSelector,
        oldStart,
        oldDuration,
        newStart,
        newDuration,
        block.root
      );
    }
    default:
      return respond({ error: `unknown mutation type: ${body.type}` }, 400);
  }
}
var CUT_REFUSALS = {
  "target-not-found": "Cut target was not found",
  "reference-without-range": "Cut target starts after another clip and the cut sent no range for it",
  "no-duration": "Cut target has no duration",
  "outside-clip": "Cut point was outside the clip's start and end"
};
async function foldAtomicCutFile(c, file, absPath, before, writer) {
  let after = before;
  let splitCount = 0;
  const skippedSelectors = /* @__PURE__ */ new Set();
  const rightHalfIds = [];
  const respond = (data, status) => status ? c.json(data, status) : c.json(data);
  const orderedTargets = file.targets.map((cut, index) => ({ cut, index })).sort((left, right) => {
    const locatorKey = (entry) => !entry.target.id && !entry.target.hfId && entry.target.selector ? entry.target.selector : null;
    const leftKey = locatorKey(left.cut);
    const rightKey = locatorKey(right.cut);
    if (leftKey && rightKey) {
      return leftKey.localeCompare(rightKey) || (right.cut.target.selectorIndex ?? 0) - (left.cut.target.selectorIndex ?? 0);
    }
    if (leftKey) return -1;
    if (rightKey) return 1;
    return left.index - right.index;
  }).map(({ cut }) => cut);
  for (const cut of orderedTargets) {
    const split = splitElementInHtml(after, cut.target, cut.splitTime, null, {
      start: cut.elementStart,
      duration: cut.elementDuration,
      playbackStart: cut.playbackStart,
      playbackRate: cut.playbackRate,
      track: cut.track
    });
    if (!split.matched || !split.newId) {
      return c.json(
        { error: `${CUT_REFUSALS[split.refusal ?? "target-not-found"]} in ${file.path}` },
        400
      );
    }
    after = split.html;
    splitCount++;
    rightHalfIds.push(split.newId);
    if (!split.originalId) continue;
    const block = extractGsapScriptBlock(after);
    if (!block) continue;
    const result = await executeGsapMutation(
      {
        type: "split-animations",
        originalId: split.originalId,
        newId: split.newId,
        splitTime: cut.splitTime,
        elementStart: cut.elementStart,
        elementDuration: cut.elementDuration
      },
      block,
      respond,
      writer
    );
    if (result instanceof Response) return result;
    let script = typeof result === "string" ? result : result.script;
    if (typeof result !== "string") {
      for (const selector of result.skippedSelectors) skippedSelectors.add(selector);
    }
    if (script !== block.scriptText) {
      script = writer === "acorn" ? syncPositionHoldsBeforeKeyframes(script, block.scriptText) : (await loadGsapParser()).syncPositionHoldsBeforeKeyframes(script, block.scriptText);
      after = block.replaceScript(script);
    }
  }
  after = relinkSplitHalvesInHtml(after, rightHalfIds);
  return {
    path: file.path,
    absPath,
    before,
    after,
    splitCount,
    skippedSelectors: [...skippedSelectors]
  };
}
var MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
async function processUploadedFiles(formData, targetDir, projectDir) {
  const uploaded = [];
  const skipped = [];
  const invalid = [];
  const unchecked = [];
  const entries = formData.entries();
  const subDir = targetDir === projectDir ? "" : targetDir.slice(projectDir.length + 1);
  for (const [, value] of entries) {
    if (typeof value === "string") continue;
    const name = uploadedFileName(value.name);
    if (!name) continue;
    if (!savesUnderItsOwnName(name)) {
      skipped.push(name);
      continue;
    }
    if (value.size > MAX_UPLOAD_BYTES) {
      skipped.push(name);
      continue;
    }
    const destPath = resolve(targetDir, name);
    if (!isSafePath(projectDir, destPath)) continue;
    let finalPath = destPath;
    let finalName = name;
    const dotIdx = name.indexOf(".", name.startsWith(".") ? 1 : 0);
    const ext = dotIdx > 0 ? name.slice(dotIdx) : "";
    const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
    const MAX_COPY_INDEX = 1e4;
    let n = 1;
    if (existsSync3(finalPath)) {
      n = 2;
      while (n < MAX_COPY_INDEX && existsSync3(resolve(targetDir, `${base} (${n})${ext}`))) n++;
      if (n >= MAX_COPY_INDEX) {
        skipped.push(name);
        continue;
      }
      finalName = `${base} (${n})${ext}`;
      finalPath = resolve(targetDir, finalName);
    }
    if (!isSafePath(projectDir, finalPath) || !isWritableProjectFile(projectDir, finalPath)) {
      skipped.push(name);
      continue;
    }
    const buffer = Buffer.from(await value.arrayBuffer());
    const validation = validateUploadedMediaBuffer(finalName, buffer);
    if (!validation.ok) {
      invalid.push({ name: finalName, reason: validation.reason });
      continue;
    }
    let written = false;
    while (n < MAX_COPY_INDEX && isSafePath(projectDir, finalPath)) {
      try {
        createFileAtomically(finalPath, buffer);
        written = true;
        break;
      } catch (error) {
        if (!(error instanceof Error) || !("code" in error) || error.code !== "EEXIST") {
          throw error;
        }
        n++;
        finalName = `${base} (${n})${ext}`;
        finalPath = resolve(targetDir, finalName);
      }
    }
    if (!written) {
      if (n >= MAX_COPY_INDEX) skipped.push(name);
      continue;
    }
    const relativePath = subDir ? join4(subDir, finalName) : finalName;
    uploaded.push(relativePath);
    if (validation.unchecked) unchecked.push({ name: finalName, reason: validation.unchecked });
    if (isAudioFile(finalName)) {
      generateWaveformCache(projectDir, relativePath).catch(() => {
      });
    }
  }
  return { uploaded, skipped, invalid, unchecked };
}
var MAX_TEXT_READ_BYTES = 32 * 1024 * 1024;
var GIT_BINARY_SNIFF_BYTES = 8e3;
var HELD_EDIT_WAITS = [10, 20, 40, 80, 160, 320, 640, 1280, 2560];
var EDIT_ROUTE = /\/projects\/[^/]+\/(files|file-mutations|gsap-mutations(-batch)?|gsap-mutation-rollback)\//;
var REPLAYED = "x-hyperframes-held-replay";
var HELD = "x-hyperframes-held";
function isEdit(request) {
  return ["POST", "PUT"].includes(request.method) && EDIT_ROUTE.test(new URL(request.url).pathname) && !(request.headers.get("content-type") ?? "").startsWith("multipart/");
}
function keptForReplay(request) {
  const kept = request.clone();
  return () => {
    const again = new Request(kept.clone(), { headers: new Headers(kept.headers) });
    again.headers.set(REPLAYED, "1");
    return again;
  };
}
async function sendAgainOnceFree(api, replay) {
  for (const ms of HELD_EDIT_WAITS) {
    await new Promise((resolve5) => setTimeout(resolve5, ms));
    const again = await fetchAgain(api, replay());
    if (!again.headers.has(HELD)) return again;
  }
  return null;
}
var heldToTheEnd = /* @__PURE__ */ new WeakSet();
function heldFileAnswer(c, error, more = {}) {
  const code = error?.code;
  if (code === "EBUSY" || heldToTheEnd.has(error))
    return c.json({ error: "file in use", why: "busy", ...more }, 423);
  if (code === "EPERM" || code === "EACCES") {
    return c.json({ error: "permission denied", why: "permission", ...more }, 403);
  }
  return null;
}
function registerFileRoutes(api, adapter) {
  api.use("/projects/:id/*", async (c, next) => {
    await next();
    const refusedWrite = c.error ? heldFileAnswer(c, c.error) : null;
    if (refusedWrite) c.res = refusedWrite;
  });
  const heldEdits = /* @__PURE__ */ new Map();
  api.use("/projects/:id/*", async (c, next) => {
    if (!isEdit(c.req.raw)) return next();
    const project = c.req.param("id") ?? "";
    const replayed = c.req.raw.headers.has(REPLAYED);
    while (!replayed && heldEdits.has(project)) await heldEdits.get(project);
    const replay = replayed ? null : keptForReplay(c.req.raw);
    const held = await catchHeldRename(next);
    if (held === null || c.finalized && c.res.ok) return;
    if (!replay) {
      c.res = new Response(null, { status: 423, headers: { [HELD]: "1" } });
      return;
    }
    const waiting = sendAgainOnceFree(api, replay);
    heldEdits.set(project, waiting);
    const again = await waiting.finally(() => {
      if (heldEdits.get(project) === waiting) heldEdits.delete(project);
    });
    if (!again) {
      if (held instanceof Object) heldToTheEnd.add(held);
      throw held;
    }
    c.res = again;
  });
  api.get("/projects/:id/files/*", async (c) => {
    const res = await resolveProjectFile(c, adapter);
    if ("error" in res) return res.error;
    let fd;
    try {
      fd = await retryWindowsHold(() => openSync(res.absPath, "r"));
    } catch (error) {
      const held = heldFileAnswer(c, error);
      if (held) return held;
      if (c.req.query("optional") === "1") {
        return c.json({ filename: res.filePath, content: "", missing: true });
      }
      return c.json({ error: "not found" }, 404);
    }
    try {
      const stat5 = fstatSync(fd);
      if (!stat5.isFile()) {
        return c.json({ error: "not found", why: "not_a_file" }, 404);
      }
      if (stat5.size > MAX_TEXT_READ_BYTES) {
        return c.json({ error: "too large to read as text", why: "too_large" }, 413);
      }
      const content = readFileSync4(fd);
      const version = fileContentVersion(content);
      c.header("ETag", version);
      if (content.subarray(0, GIT_BINARY_SNIFF_BYTES).includes(0)) {
        return c.json({ error: "not a text file", why: "binary", version }, 415);
      }
      return c.json({
        filename: res.filePath,
        content: content.toString("utf-8"),
        version,
        missing: false
      });
    } finally {
      closeSync(fd);
    }
  });
  api.put("/projects/:id/files/*", async (c) => {
    const res = await resolveProjectFile(c, adapter, { pin: true, write: "file" });
    if ("error" in res) return res.error;
    const body = Buffer.from(await c.req.arrayBuffer());
    if (!writableAs(res.project.dir, res.absPath, "file")) return protectedPath(c);
    const expectedVersion = c.req.header("If-Match")?.trim() ?? null;
    const createOnly = c.req.header("If-None-Match")?.trim() === "*";
    if (expectedVersion === null && !createOnly) {
      let currentContent = null;
      try {
        currentContent = readFileSync4(res.absPath);
      } catch (error) {
        if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") {
          throw error;
        }
      }
      return c.json(
        {
          error: "precondition required",
          path: res.filePath,
          currentVersion: currentContent === null ? null : fileContentVersion(currentContent),
          currentContent: currentContent?.toString("utf-8") ?? null
        },
        428
      );
    }
    let backup = { backupPath: null };
    let overwrote;
    if (createOnly) {
      ensureDir(res.project.dir, res.absPath);
      try {
        createFileAtomically(res.absPath, body);
      } catch (error) {
        if (!error || typeof error !== "object" || !("code" in error) || error.code !== "EEXIST") {
          throw error;
        }
        const currentContent = readFileSync4(res.absPath);
        return c.json(
          {
            error: "file conflict",
            path: res.filePath,
            currentVersion: fileContentVersion(currentContent),
            currentContent: currentContent.toString("utf-8")
          },
          409
        );
      }
    } else {
      let fd;
      try {
        fd = await retryWindowsHold(() => openSync(res.absPath, "r+"));
      } catch (error) {
        const held = heldFileAnswer(c, error);
        if (held) return held;
        if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") {
          throw error;
        }
        return c.json(
          {
            error: "file conflict",
            path: res.filePath,
            currentVersion: null,
            currentContent: null
          },
          409
        );
      }
      try {
        const currentContent = readFileSync4(fd);
        overwrote = currentContent;
        const currentVersion = fileContentVersion(currentContent);
        if (expectedVersion !== currentVersion) {
          return c.json(
            {
              error: "file conflict",
              path: res.filePath,
              currentVersion,
              currentContent: currentContent.toString("utf-8")
            },
            409
          );
        }
        backup = snapshotBeforeWrite(res.project.dir, res.absPath);
        if (backup.error) {
          return heldFileAnswer(c, backup.cause) ?? c.json({ error: `backup failed: ${backup.error}` }, 500);
        }
        const mode = fstatSync(fd).mode;
        closeSync(fd);
        fd = null;
        replaceFileAtomically2(res.absPath, body, mode);
      } finally {
        if (fd !== null) closeSync(fd);
      }
    }
    const version = fileContentVersion(body);
    const writeToken = createWriteToken(c.req.header("X-Hyperframes-Write-Token"));
    recordFileWriteReceipt(res.absPath, { path: res.filePath, version, writeToken, overwrote });
    c.header("ETag", version);
    return c.json({
      ok: true,
      path: res.filePath,
      version,
      writeToken,
      backupPath: backupPathForResponse(res.project.dir, backup.backupPath)
    });
  });
  api.post("/projects/:id/files/*", async (c) => {
    const res = await resolveProjectFile(c, adapter, { write: "file" });
    if ("error" in res) return res.error;
    const body = Buffer.from(await c.req.arrayBuffer());
    if (!writableAs(res.project.dir, res.absPath, "file")) return protectedPath(c);
    ensureDir(res.project.dir, res.absPath);
    try {
      createFileAtomically(res.absPath, body);
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "EEXIST") {
        throw error;
      }
      return c.json({ error: "already exists" }, 409);
    }
    return c.json({ ok: true, path: res.filePath }, 201);
  });
  api.delete("/projects/:id/files/*", async (c) => {
    const res = await resolveProjectFile(c, adapter, { mustExist: true, write: "file-or-folder" });
    if ("error" in res) return res.error;
    const stat5 = statSync3(res.absPath);
    if (stat5.isDirectory() && protectedEntryWithin(res.project.dir, res.absPath)) {
      return c.json({ error: "forbidden", why: "protected_path" }, 403);
    }
    const backup = snapshotBeforeWrite(res.project.dir, res.absPath);
    if (backup.error) {
      return heldFileAnswer(c, backup.cause) ?? c.json({ error: `backup failed: ${backup.error}` }, 500);
    }
    if (stat5.isDirectory()) {
      rmSync3(res.absPath, { recursive: true });
    } else {
      unlinkSync2(res.absPath);
    }
    return c.json({
      ok: true,
      backupPath: backupPathForResponse(res.project.dir, backup.backupPath)
    });
  });
  api.post("/projects/:id/file-mutations/insert-composition/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "insert-composition");
    if ("error" in ctx) return ctx.error;
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body.sourcePath !== "string" || typeof body.start !== "number" || !Number.isFinite(body.start) || body.start < 0 || typeof body.track !== "number" || !Number.isFinite(body.track) || typeof body.expectedVersion !== "string") {
      return c.json({ error: "sourcePath, finite placement, and expectedVersion required" }, 400);
    }
    let before;
    try {
      before = readFileSync4(ctx.absPath, "utf-8");
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") {
        throw error;
      }
      return c.json({ error: "not found" }, 404);
    }
    const currentVersion = fileContentVersion(before);
    if (body.expectedVersion !== currentVersion) {
      return c.json({ error: "file conflict", currentVersion, currentContent: before }, 409);
    }
    let insertion;
    try {
      insertion = insertCompositionIntoSource({
        projectDir: ctx.project.dir,
        targetPath: ctx.filePath,
        sourcePath: body.sourcePath,
        parentSource: before,
        start: body.start,
        desiredTrack: body.track
      });
    } catch (error) {
      if (error instanceof CompositionInsertionError) {
        return c.json({ error: error.message }, error.status);
      }
      throw error;
    }
    const backup = snapshotBeforeWrite(ctx.project.dir, ctx.absPath);
    if (backup.error) {
      return heldFileAnswer(c, backup.cause) ?? c.json({ error: `backup failed: ${backup.error}` }, 500);
    }
    const current = readFileSync4(ctx.absPath, "utf-8");
    if (current !== before) {
      const currentVersion2 = fileContentVersion(current);
      return c.json({ error: "file conflict", currentVersion: currentVersion2, currentContent: current }, 409);
    }
    const { version, writeToken } = writeFileWithReceipt(
      c,
      ctx.filePath,
      ctx.absPath,
      insertion.html
    );
    c.header("ETag", version);
    return c.json({
      ok: true,
      path: ctx.filePath,
      hostId: insertion.hostId,
      track: insertion.track,
      duration: insertion.duration,
      before,
      after: insertion.html,
      version,
      writeToken,
      backupPath: backupPathForResponse(ctx.project.dir, backup.backupPath)
    });
  });
  async function readExternalCompositionReferences(projectDir, targetFilePath) {
    const siblings = /* @__PURE__ */ new Map();
    const files = await walkDirAsync(projectDir);
    for (const rel of files) {
      if (!/\.html?$/i.test(rel)) continue;
      try {
        siblings.set(rel, await readFile(join4(projectDir, rel), "utf-8"));
      } catch {
      }
    }
    return collectExternalCompositionReferences(
      targetFilePath,
      siblings,
      (html) => parseHTML3(html).document
    );
  }
  api.post("/projects/:id/file-mutations/remove-element/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "remove-element");
    if ("error" in ctx) return ctx.error;
    if (!existsSync3(ctx.absPath)) {
      return c.json({ error: "not found" }, 404);
    }
    const parsed = await parseMutationBody(c);
    if ("error" in parsed) return parsed.error;
    const originalContent = readFileSync4(ctx.absPath, "utf-8");
    const externalRefs = await readExternalCompositionReferences(ctx.project.dir, ctx.filePath);
    return writeIfChanged(
      c,
      ctx.project.dir,
      ctx.filePath,
      ctx.absPath,
      originalContent,
      removeElementFromHtml(originalContent, parsed.target, externalRefs)
    );
  });
  api.post("/projects/:id/file-mutations/remove-elements/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "remove-elements");
    if ("error" in ctx) return ctx.error;
    if (!existsSync3(ctx.absPath)) {
      return c.json({ error: "not found" }, 404);
    }
    const body = await c.req.json().catch(() => null);
    const targets = body?.targets;
    if (!Array.isArray(targets) || targets.length === 0) {
      return c.json({ error: "targets required" }, 400);
    }
    const originalContent = readFileSync4(ctx.absPath, "utf-8");
    const externalRefs = await readExternalCompositionReferences(ctx.project.dir, ctx.filePath);
    return writeIfChanged(
      c,
      ctx.project.dir,
      ctx.filePath,
      ctx.absPath,
      originalContent,
      removeElementsFromHtml(originalContent, targets, externalRefs)
    );
  });
  api.post("/projects/:id/file-mutations/split-batch", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!Array.isArray(body?.files) || body.files.length === 0 || !body.files.every(isAtomicCutFileRequest)) {
      return c.json({ error: "files with path, expectedVersion, and cut targets required" }, 400);
    }
    const files = body.files;
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    let writer;
    try {
      writer = resolveGsapWriter({
        HYPERFRAMES_GSAP_WRITER: process.env["HYPERFRAMES_GSAP_WRITER"]
      });
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
    return serializeAtomicCut(async () => {
      const seen = /* @__PURE__ */ new Set();
      const prepared = [];
      for (const file of files) {
        const absPath = pinMarkupFile(project.dir, file.path);
        if (!absPath) return c.json({ error: `forbidden path: ${file.path}` }, 403);
        if (seen.has(absPath)) return c.json({ error: `duplicate path: ${file.path}` }, 400);
        seen.add(absPath);
        let before;
        try {
          before = readFileSync4(absPath, "utf-8");
        } catch (error) {
          return heldFileAnswer(c, error, { path: file.path }) ?? c.json({ error: `not found: ${file.path}` }, 404);
        }
        const currentVersion = fileContentVersion(before);
        if (currentVersion !== file.expectedVersion) {
          return c.json(
            {
              error: `file conflict: ${file.path}`,
              path: file.path,
              currentVersion,
              currentContent: before
            },
            409
          );
        }
        let folded;
        try {
          folded = await foldAtomicCutFile(c, file, absPath, before, writer);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Cut transform failed";
          return c.json({ error: message }, 400);
        }
        if (folded instanceof Response) return folded;
        prepared.push(folded);
      }
      for (const file of prepared) {
        const current = readFileSync4(file.absPath, "utf-8");
        if (current !== file.before) {
          return c.json(
            {
              error: `file conflict: ${file.path}`,
              path: file.path,
              currentVersion: fileContentVersion(current),
              currentContent: current
            },
            409
          );
        }
      }
      const backups = /* @__PURE__ */ new Map();
      for (const file of prepared) {
        const backup = snapshotBeforeWrite(project.dir, file.absPath);
        if (backup.error) {
          return heldFileAnswer(c, backup.cause, { path: file.path }) ?? c.json({ error: `Failed to create backup for ${file.path}: ${backup.error}` }, 500);
        }
        backups.set(file.path, backupPathForResponse(project.dir, backup.backupPath));
      }
      const writeToken = createWriteToken(
        typeof body.transactionToken === "string" ? body.transactionToken : c.req.header("X-Hyperframes-Write-Token")
      );
      const written = [];
      try {
        for (const file of prepared) {
          replaceFileAtomically2(file.absPath, file.after, statSync3(file.absPath).mode);
          written.push(file);
          recordFileWriteReceipt(file.absPath, {
            path: file.path,
            version: fileContentVersion(file.after),
            writeToken,
            overwrote: file.before
          });
        }
      } catch (error) {
        const failed = prepared[written.length];
        const conflicts = [];
        for (const file of written.reverse()) {
          try {
            const current = readFileSync4(file.absPath, "utf-8");
            if (current !== file.after) {
              conflicts.push(file.path);
              continue;
            }
            replaceFileAtomically2(file.absPath, file.before, statSync3(file.absPath).mode);
            recordFileWriteReceipt(file.absPath, {
              path: file.path,
              version: fileContentVersion(file.before),
              writeToken
            });
          } catch {
            conflicts.push(file.path);
          }
        }
        const outcome = conflicts.length ? "aborted-with-conflicts" : "aborted-restored";
        const refused = conflicts.length ? null : heldFileAnswer(c, error, { outcome, conflicts, path: failed?.path });
        if (refused) return refused;
        return c.json(
          {
            error: error instanceof Error ? error.message : "Cut write failed",
            outcome,
            conflicts
          },
          conflicts.length ? 409 : 500
        );
      }
      const result = prepared.map((file) => ({
        path: file.path,
        before: file.before,
        after: file.after,
        version: fileContentVersion(file.after),
        writeToken,
        backupPath: backups.get(file.path) ?? null,
        splitCount: file.splitCount,
        skippedSelectors: file.skippedSelectors
      }));
      return c.json({ ok: true, outcome: "committed", files: result });
    });
  });
  api.post("/projects/:id/file-mutations/split-element/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "split-element");
    if ("error" in ctx) return ctx.error;
    const parsed = await parseMutationBody(c);
    if ("error" in parsed) return parsed.error;
    if (typeof parsed.body.splitTime !== "number" || !parsed.body.newId) {
      return c.json({ error: "target, splitTime, and newId required" }, 400);
    }
    const fallbackTiming = typeof parsed.body.elementStart === "number" && typeof parsed.body.elementDuration === "number" ? { start: parsed.body.elementStart, duration: parsed.body.elementDuration } : void 0;
    let originalContent;
    try {
      originalContent = readFileSync4(ctx.absPath, "utf-8");
    } catch (error) {
      return heldFileAnswer(c, error) ?? c.json({ error: "not found" }, 404);
    }
    const result = splitElementInHtml(
      originalContent,
      parsed.target,
      parsed.body.splitTime,
      parsed.body.newId,
      fallbackTiming
    );
    if (!result.matched) {
      const version2 = fileContentVersion(originalContent);
      c.header("ETag", version2);
      return c.json({
        ok: false,
        changed: false,
        content: originalContent,
        path: ctx.filePath,
        version: version2
      });
    }
    const mutationResult = writeMutationResult(
      c,
      ctx.project.dir,
      ctx.filePath,
      ctx.absPath,
      result.html,
      originalContent
    );
    if (mutationResult instanceof Response) return mutationResult;
    const { version, backupPath } = mutationResult;
    c.header("ETag", version);
    return c.json({
      ok: true,
      changed: true,
      content: result.html,
      newId: result.newId,
      path: ctx.filePath,
      version,
      backupPath
    });
  });
  api.post("/projects/:id/file-mutations/patch-element/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "patch-element");
    if ("error" in ctx) return ctx.error;
    const parsed = await parseMutationBody(c);
    if ("error" in parsed) return parsed.error;
    if (!Array.isArray(parsed.body.operations) || parsed.body.operations.length === 0) {
      return c.json({ error: "target and operations required" }, 400);
    }
    const { fontFaceCss } = parsed.body;
    if (fontFaceCss !== void 0 && !isStudioFontFaceCss(fontFaceCss)) {
      return c.json({ error: "fontFaceCss must be one @font-face rule" }, 400);
    }
    const unsafeFields = findUnsafeDomPatchValues(parsed.body);
    if (unsafeFields.length > 0) {
      return rejectUnsafeMutationValues(c, unsafeFields);
    }
    for (let attempt = 1; ; attempt += 1) {
      let originalContent;
      try {
        originalContent = readFileSync4(ctx.absPath, "utf-8");
      } catch {
        return c.json({ error: "not found" }, 404);
      }
      const takenIds = parsed.body.operations.some((op) => op.type === "ensure-id") ? projectHtmlIds(ctx.project.dir) : void 0;
      const element = patchElementInHtml(
        originalContent,
        parsed.target,
        parsed.body.operations,
        takenIds
      );
      const { matched } = element;
      const patched = matched && isStudioFontFaceCss(fontFaceCss) ? ensureStudioFontFaceCss(element.html, fontFaceCss) : element.html;
      if (patched === originalContent) {
        const version2 = fileContentVersion(originalContent);
        c.header("ETag", version2);
        return c.json({
          ok: true,
          changed: false,
          matched,
          elementId: element.elementId,
          content: originalContent,
          path: ctx.filePath,
          version: version2
        });
      }
      const mutationResult = writeMutationResult(
        c,
        ctx.project.dir,
        ctx.filePath,
        ctx.absPath,
        patched,
        originalContent
      );
      if (mutationResult instanceof Response) {
        if (mutationResult.status === 409 && attempt < PATCH_CONFLICT_ATTEMPTS) continue;
        return mutationResult;
      }
      const { backupPath, version } = mutationResult;
      c.header("ETag", version);
      return c.json({
        ok: true,
        changed: true,
        matched,
        elementId: element.elementId,
        content: patched,
        path: ctx.filePath,
        version,
        backupPath
      });
    }
  });
  api.post("/projects/:id/file-mutations/patch-element-batches", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const body = await c.req.json().catch(() => null);
    if (typeof body !== "object" || body === null || !("batches" in body) || !Array.isArray(body.batches) || body.batches.length === 0 || !body.batches.every(isElementPatchBatchRequest)) {
      return c.json({ error: "batches with sourceFile and patches required" }, 400);
    }
    const unsafeFields = findUnsafeElementPatchBatchValues(body.batches);
    if (unsafeFields.length > 0) return rejectUnsafeMutationValues(c, unsafeFields);
    const result = commitElementPatchBatchesWithReceipts(c, project.dir, body.batches);
    if ("error" in result) {
      return elementPatchBatchCommitErrorResponse(c, result.error, result.sourceFile);
    }
    return c.json(result);
  });
  api.post("/projects/:id/file-mutations/patch-elements-batch/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "patch-elements-batch");
    if ("error" in ctx) return ctx.error;
    const body = await c.req.json().catch(() => null);
    if (!body || !Array.isArray(body.patches) || body.patches.length === 0 || !body.patches.every(isElementPatchRequest)) {
      return c.json({ error: "patches with target and operations required" }, 400);
    }
    const batch = { sourceFile: ctx.filePath, patches: body.patches };
    const unsafeFields = findUnsafeElementPatchBatchValues([batch]);
    if (unsafeFields.length > 0) {
      return rejectUnsafeMutationValues(c, unsafeFields);
    }
    const result = commitElementPatchBatchesWithReceipts(c, ctx.project.dir, [batch]);
    if ("error" in result) {
      return elementPatchBatchCommitErrorResponse(c, result.error, result.sourceFile);
    }
    const file = result.files[0];
    if (!file) return c.json({ error: "empty element patch result" }, 500);
    return c.json({
      ok: true,
      changed: file.changed,
      matched: file.matched,
      content: file.after,
      path: file.sourceFile,
      backupPath: file.backupPath
    });
  });
  api.post("/projects/:id/file-mutations/wrap-elements/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "wrap-elements");
    if ("error" in ctx) return ctx.error;
    const body = await c.req.json().catch(() => null);
    if (!Array.isArray(body?.targets) || body.targets.length === 0 || !body.groupId) {
      return c.json({ error: "targets and groupId required" }, 400);
    }
    const bbox = body.bbox ?? {};
    const bboxNums = [bbox.left, bbox.top, bbox.width, bbox.height];
    const rebases = body.rebases ?? [];
    const allNumeric = bboxNums.every((n) => typeof n === "number" && Number.isFinite(n)) && rebases.every(
      (r) => typeof r?.left === "number" && Number.isFinite(r.left) && typeof r?.top === "number" && Number.isFinite(r.top) && isOptionalInteger(r?.track)
    );
    if (!allNumeric) {
      return c.json({ error: "bbox and rebase coordinates must be finite numbers" }, 400);
    }
    let originalContent;
    try {
      originalContent = readFileSync4(ctx.absPath, "utf-8");
    } catch (error) {
      return heldFileAnswer(c, error) ?? c.json({ error: "not found" }, 404);
    }
    const result = wrapElementsInHtml(
      originalContent,
      body.targets,
      body.groupId,
      { left: bbox.left, top: bbox.top, width: bbox.width, height: bbox.height },
      rebases
    );
    if (!result.matched) {
      return c.json(
        {
          ok: false,
          changed: false,
          content: originalContent,
          path: ctx.filePath,
          error: result.error
        },
        result.error === "grouped elements must share a single parent" ? 422 : 400
      );
    }
    const mutationResult = writeMutationResult(
      c,
      ctx.project.dir,
      ctx.filePath,
      ctx.absPath,
      result.html,
      originalContent
    );
    if (mutationResult instanceof Response) return mutationResult;
    const { backupPath } = mutationResult;
    return c.json({
      ok: true,
      changed: true,
      groupId: result.groupId,
      content: result.html,
      path: ctx.filePath,
      backupPath
    });
  });
  api.post("/projects/:id/file-mutations/unwrap-elements/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "unwrap-elements");
    if ("error" in ctx) return ctx.error;
    const parsed = await parseMutationBody(c);
    if ("error" in parsed) return parsed.error;
    const rawChildTracks = parsed.body.childTracks ?? [];
    if (!rawChildTracks.every((entry) => isOptionalInteger(entry?.track))) {
      return c.json({ error: "childTracks track must be a finite integer" }, 400);
    }
    const childTracks = rawChildTracks.filter(
      (entry) => Boolean(entry?.target)
    ).map((entry) => ({ target: entry.target, track: entry.track }));
    let originalContent;
    try {
      originalContent = readFileSync4(ctx.absPath, "utf-8");
    } catch (error) {
      return heldFileAnswer(c, error) ?? c.json({ error: "not found" }, 404);
    }
    const result = unwrapElementsFromHtml(originalContent, parsed.target, childTracks);
    if (!result.unwrapped) {
      return c.json({ ok: false, changed: false, content: originalContent, path: ctx.filePath });
    }
    let cleaned = result.html;
    if (result.unwrappedGroupId && result.members && result.groupCenter) {
      cleaned = bakeGroupTransformIntoMembers(
        cleaned,
        result.unwrappedGroupId,
        result.members,
        result.groupCenter
      );
    }
    if (result.unwrappedGroupId) {
      cleaned = stripGsapAnimationsForSelector(cleaned, `#${result.unwrappedGroupId}`);
    }
    return writeIfChanged(c, ctx.project.dir, ctx.filePath, ctx.absPath, originalContent, cleaned);
  });
  api.post("/projects/:id/file-mutations/probe-element/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "probe-element");
    if ("error" in ctx) return ctx.error;
    const parsed = await parseMutationBody(c);
    if ("error" in parsed) return parsed.error;
    let content;
    try {
      content = readFileSync4(ctx.absPath, "utf-8");
    } catch {
      return c.json({ exists: false });
    }
    const exists = probeElementInSource(content, parsed.target);
    return c.json({ exists });
  });
  api.post("/projects/:id/file-mutations/probe-elements/*", async (c) => {
    const ctx = await resolveFileMutationContext(c, adapter, "probe-elements");
    if ("error" in ctx) return ctx.error;
    const body = await c.req.json().catch(() => null);
    if (!Array.isArray(body?.targets)) return c.json({ error: "targets required" }, 400);
    let content;
    try {
      content = readFileSync4(ctx.absPath, "utf-8");
    } catch {
      return c.json({ exists: body.targets.map(() => false) });
    }
    return c.json({ exists: probeElementsInSource(content, body.targets) });
  });
  api.patch("/projects/:id/files/*", async (c) => {
    const res = await resolveProjectFile(c, adapter, { mustExist: true, write: "file-or-folder" });
    if ("error" in res) return res.error;
    const body = await c.req.json();
    const newPath = body !== null && typeof body === "object" && "newPath" in body ? body.newPath : void 0;
    if (typeof newPath !== "string" || !newPath || newPath.includes("\0") || /[\uD800-\uDFFF]/u.test(newPath)) {
      return c.json({ error: "newPath required" }, 400);
    }
    const isDirectory = statSync3(res.absPath, { throwIfNoEntry: false })?.isDirectory() ?? false;
    const newAbs = resolveWritableWithinProject(
      res.project.dir,
      newPath,
      isDirectory ? "folder" : "file"
    );
    if (!newAbs) return forbiddenWriteTarget(c, res.project.dir, newPath);
    if (existsSync3(newAbs)) {
      return c.json({ error: "already exists" }, 409);
    }
    if (isDirectory && protectedEntryWithin(res.project.dir, res.absPath, newAbs)) {
      return c.json({ error: "forbidden", why: "protected_path" }, 403);
    }
    ensureDir(res.project.dir, newAbs);
    renameSync2(res.absPath, newAbs);
    const references = updateReferences(res.project.dir, res.filePath, newPath, isDirectory);
    return c.json({
      ok: true,
      path: newPath,
      updatedReferences: references.updated,
      unchangedReferences: references.unchanged
    });
  });
  api.post("/projects/:id/duplicate-file", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const body = await c.req.json();
    if (!body.path || body.path.includes("\0")) {
      return c.json({ error: "path required" }, 400);
    }
    const srcAbs = resolveWithinProject(project.dir, body.path);
    if (!srcAbs || !existsSync3(srcAbs)) {
      return c.json({ error: "not found" }, 404);
    }
    const copyPath = generateCopyPath(project.dir, body.path);
    const destAbs = resolveWritableWithinProject(project.dir, copyPath);
    if (!destAbs) return forbiddenWriteTarget(c, project.dir, copyPath);
    ensureDir(project.dir, destAbs);
    try {
      createFileAtomically(destAbs, readFileSync4(srcAbs));
    } catch (error) {
      if (!error || typeof error !== "object" || !("code" in error) || error.code !== "EEXIST") {
        throw error;
      }
      return c.json({ error: "already exists" }, 409);
    }
    return c.json({ ok: true, path: copyPath }, 201);
  });
  api.post(
    "/projects/:id/upload",
    bodyLimit({
      maxSize: MAX_UPLOAD_BYTES,
      onError: (c) => c.json({ error: "payload too large" }, 413)
    }),
    async (c) => {
      const project = await adapter.resolveProject(c.req.param("id"));
      if (!project) return c.json({ error: "not found" }, 404);
      if (folderGone(project.dir)) return projectDirMissing(c);
      const subDir = c.req.query("dir") ?? "";
      const targetDir = subDir ? resolveWritableWithinProject(project.dir, subDir, "folder") : project.dir;
      if (!targetDir) return c.json({ error: "forbidden" }, 403);
      const formData = await c.req.formData();
      mkdirWithinProject(project.dir, targetDir);
      const result = await processUploadedFiles(formData, targetDir, project.dir);
      if (folderGone(project.dir)) return projectDirMissing(c);
      return c.json(
        {
          ok: true,
          files: result.uploaded,
          skipped: result.skipped,
          invalid: result.invalid,
          unchecked: result.unchecked
        },
        201
      );
    }
  );
  api.get("/projects/:id/gsap-animations/*", async (c) => {
    const res = await resolveProjectPath(c, adapter, "gsap-animations", {
      mustExist: true
    });
    if ("error" in res) return res.error;
    const html = readFileSync4(res.absPath, "utf-8");
    const etag = `${fileContentVersion(html).slice(0, -1)}:gsap-animations:v1"`;
    const headers = { ETag: etag, "Cache-Control": "no-cache" };
    if (c.req.header("If-None-Match") === etag) return new Response(null, { status: 304, headers });
    const block = extractGsapScriptBlock(html);
    if (!block) {
      return c.json(
        { animations: [], timelineVar: "tl", preamble: "", postamble: "" },
        200,
        headers
      );
    }
    return c.json(parseGsapScriptAcorn(block.scriptText), 200, headers);
  });
  api.get("/projects/:id/gsap-mutation-capabilities", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    return c.json({ atomicOwnershipPairs: true });
  });
  api.post("/projects/:id/gsap-mutations/*", async (c) => {
    const res = await resolveProjectPath(c, adapter, "gsap-mutations", {
      mustExist: true,
      pin: true,
      write: "file",
      markup: true
    });
    if ("error" in res) return res.error;
    const body = await c.req.json().catch(() => null);
    if (!body) return c.json({ error: "mutation type required" }, 400);
    const error = validateGsapMutationRequest(c, body);
    if (error) return error;
    return applyGsapMutations(c, res, [body]);
  });
  api.post("/projects/:id/gsap-mutations-batch/*", async (c) => {
    const res = await resolveProjectPath(c, adapter, "gsap-mutations-batch", {
      mustExist: true,
      pin: true,
      write: "file",
      markup: true
    });
    if ("error" in res) return res.error;
    const body = await c.req.json().catch(() => null);
    if (!body || !Array.isArray(body.mutations) || body.mutations.length === 0) {
      return c.json({ error: "mutations array required" }, 400);
    }
    for (const mutation of body.mutations) {
      const error = validateGsapMutationRequest(c, mutation);
      if (error) return error;
    }
    return applyGsapMutations(c, res, body.mutations);
  });
  api.post("/projects/:id/gsap-mutation-rollback/*", async (c) => {
    const res = await resolveProjectPath(c, adapter, "gsap-mutation-rollback", {
      mustExist: true,
      pin: true,
      write: "file",
      markup: true
    });
    if ("error" in res) return res.error;
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body.expected !== "string" || typeof body.restore !== "string") {
      return c.json({ error: "expected and restore contents required" }, 400);
    }
    const current = readFileSync4(res.absPath, "utf-8");
    if (current !== body.expected) {
      return c.json({ ok: true, restored: false, conflict: true });
    }
    replaceFileAtomically2(res.absPath, body.restore, statSync3(res.absPath).mode);
    return c.json({ ok: true, restored: true, conflict: false });
  });
}

// src/routes/lint.ts
import { readFileSync as readFileSync5 } from "fs";
import { join as join5 } from "path";

// src/routes/thumbnailGenerationCoordinator.ts
var ThumbnailGenerationCoordinator = class {
  constructor(concurrency = 1) {
    this.concurrency = concurrency;
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new RangeError("Thumbnail concurrency must be a positive integer");
    }
  }
  concurrency;
  entries = /* @__PURE__ */ new Map();
  queue = [];
  activeEntries = /* @__PURE__ */ new Set();
  active = 0;
  acquire(key, signal, work) {
    if (signal.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    let entry = this.entries.get(key);
    if (!entry) {
      let resolve5;
      let reject;
      const promise = new Promise((resolvePromise, rejectPromise) => {
        resolve5 = resolvePromise;
        reject = rejectPromise;
      });
      entry = {
        key,
        controller: new AbortController(),
        leases: 0,
        state: "queued",
        work,
        promise,
        resolve: resolve5,
        reject
      };
      this.entries.set(key, entry);
      this.queue.push(entry);
    }
    entry.leases++;
    this.pump();
    return this.lease(entry, signal);
  }
  protectedKeys() {
    return /* @__PURE__ */ new Set([...this.entries.keys(), ...[...this.activeEntries].map((entry) => entry.key)]);
  }
  lease(entry, signal) {
    return new Promise((resolve5, reject) => {
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        signal.removeEventListener("abort", onAbort);
        entry.leases--;
        if (entry.leases > 0 || !this.entries.has(entry.key)) return;
        entry.controller.abort();
        if (this.entries.get(entry.key) === entry) this.entries.delete(entry.key);
        if (entry.state === "queued") {
          const index = this.queue.indexOf(entry);
          if (index >= 0) this.queue.splice(index, 1);
          entry.reject(new DOMException("Aborted", "AbortError"));
        }
      };
      const onAbort = () => {
        release();
        reject(new DOMException("Aborted", "AbortError"));
      };
      signal.addEventListener("abort", onAbort, { once: true });
      entry.promise.then(
        (value) => {
          release();
          resolve5(value);
        },
        (reason) => {
          release();
          reject(reason);
        }
      );
    });
  }
  pump() {
    while (this.active < this.concurrency) {
      const entry = this.queue.shift();
      if (!entry) return;
      if (entry.leases === 0) continue;
      entry.state = "active";
      this.activeEntries.add(entry);
      this.active++;
      void this.run(entry);
    }
  }
  async run(entry) {
    try {
      entry.resolve(await entry.work(entry.controller.signal));
    } catch (error) {
      entry.reject(error);
    } finally {
      this.active--;
      this.activeEntries.delete(entry);
      if (this.entries.get(entry.key) === entry) this.entries.delete(entry.key);
      this.pump();
    }
  }
};
var thumbnailGenerationCoordinator = new ThumbnailGenerationCoordinator(1);

// src/routes/lint.ts
async function collectProjectFindings(adapter, projectDir, signal) {
  const findings = [];
  const coveredFiles = /* @__PURE__ */ new Set();
  if (!adapter.lintProject) return { findings, coveredFiles };
  const result = await adapter.lintProject(projectDir, signal);
  for (const entry of result.results) {
    coveredFiles.add(entry.file);
    for (const finding of entry.result.findings) {
      findings.push({ ...finding, file: entry.file });
    }
  }
  return { findings, coveredFiles };
}
async function lintUncoveredHtml(adapter, projectDir, htmlFiles, coveredFiles) {
  const findings = [];
  for (const file of htmlFiles) {
    if (coveredFiles.has(file)) continue;
    const content = readFileSync5(join5(projectDir, file), "utf-8");
    const result = await adapter.lint(content, {
      filePath: file,
      isSubComposition: true,
      compSrcPath: file
    });
    for (const finding of result?.findings ?? []) {
      findings.push({ ...finding, file });
    }
  }
  return findings;
}
async function lintProjectDir(adapter, projectDir, signal) {
  const htmlFiles = walkDir(projectDir).filter(
    (f) => f.endsWith(".html") && !isInHiddenOrVendorDir(f)
  );
  const projectLint = await collectProjectFindings(adapter, projectDir, signal);
  const extraFindings = await lintUncoveredHtml(
    adapter,
    projectDir,
    htmlFiles,
    projectLint.coveredFiles
  );
  return [...projectLint.findings, ...extraFindings];
}
var MAX_CONCURRENT_LINT_RUNS = 2;
function registerLintRoutes(api, adapter) {
  const runs = new ThumbnailGenerationCoordinator(MAX_CONCURRENT_LINT_RUNS);
  api.get("/projects/:id/lint", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    try {
      const signature = await resolveProjectSignature(adapter, project.dir);
      const key = JSON.stringify([project.dir, signature]);
      const findings = await runs.acquire(
        key,
        c.req.raw.signal,
        (signal) => lintProjectDir(adapter, project.dir, signal)
      );
      return c.json({ findings });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return c.json({ error: `Lint failed: ${msg}` }, 500);
    }
  });
}

// src/routes/render.ts
import { streamSSE } from "hono/streaming";
import {
  createReadStream,
  existsSync as existsSync4,
  lstatSync as lstatSync3,
  readFileSync as readFileSync6,
  unlinkSync as unlinkSync3,
  readdirSync as readdirSync4,
  statSync as statSync4
} from "fs";
import { dirname as dirname3, join as join6 } from "path";
import { Readable } from "stream";
import { VALID_CANVAS_RESOLUTIONS } from "@hyperframes/parsers";
import { formatRenderOutputTimestamp, parseFps, fpsToNumber } from "@hyperframes/core";
import { replaceFileAtomically as replaceFileAtomically3 } from "@hyperframes/core/atomic-file";
import { RENDER_VARIABLES_FILE } from "@hyperframes/core/project-folders";

// src/helpers/renderRange.ts
var isSeconds = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
function parseRenderRange(body) {
  if (body.start === void 0 && body.end === void 0) return { ok: true };
  if (body.start !== void 0 && !isSeconds(body.start)) {
    return { ok: false, error: "start must be a number of seconds, 0 or more" };
  }
  if (body.end !== void 0 && !isSeconds(body.end)) {
    return { ok: false, error: "end must be a number of seconds, 0 or more" };
  }
  const startSeconds = body.start ?? 0;
  if (body.end !== void 0 && body.end <= startSeconds) {
    return { ok: false, error: "end must be after start" };
  }
  return {
    ok: true,
    range: { startSeconds, ...body.end === void 0 ? {} : { endSeconds: body.end } }
  };
}

// src/helpers/finishedJobs.ts
var firstSeenFinishedAt = /* @__PURE__ */ new WeakMap();
function forgetJobsFinishedLongerThan(ttlMs, jobs, isFinished, now = Date.now()) {
  for (const [id, job] of jobs) {
    if (!isFinished(job)) continue;
    const finishedAt = firstSeenFinishedAt.get(job) ?? now;
    firstSeenFinishedAt.set(job, finishedAt);
    if (now - finishedAt > ttlMs) jobs.delete(id);
  }
}

// src/routes/render.ts
var VALID_RESOLUTIONS = new Set(VALID_CANVAS_RESOLUTIONS);
var RENDER_MIME = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".gif": "image/gif"
};
var RENDER_EXTENSIONS = Object.keys(RENDER_MIME);
var RENDER_ARTIFACT_EXTENSIONS = [...RENDER_EXTENSIONS, ".meta.json"];
function resolveRenderArtifacts(directories, jobId) {
  const artifacts = [...new Set(directories)].filter(existsSync4).flatMap(
    (directory) => RENDER_ARTIFACT_EXTENSIONS.map(
      (extension) => resolveWithinProject(directory, `${jobId}${extension}`)
    )
  );
  return artifacts.every((path) => path !== null) ? artifacts : null;
}
function contentDispositionHeader(disposition, filename) {
  const fallback = filename.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(filename).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
function registerRenderRoutes(api, adapter) {
  const renderJobs = /* @__PURE__ */ new Map();
  const CANCEL_SETTLE_MS = 45e3;
  const nextFreeRenderJobId = (baseId, ext, rendersDir) => {
    let jobId = baseId;
    for (let n = 2; renderJobs.has(jobId) || existsSync4(join6(rendersDir, `${jobId}${ext}`)); n++) {
      jobId = `${baseId}-${n}`;
    }
    return jobId;
  };
  const TTL_MS = 3e5;
  const CLEANUP_INTERVAL_MS = 6e4;
  let cleanupTimer = null;
  const cleanupEnabled = () => typeof process !== "undefined" && process.env.NODE_ENV !== "production" && !process.argv.includes("build");
  const cleanupFinishedJobs = () => {
    forgetJobsFinishedLongerThan(TTL_MS, renderJobs, (job) => job.status !== "rendering");
    if (renderJobs.size === 0 && cleanupTimer) {
      clearInterval(cleanupTimer);
      cleanupTimer = null;
    }
  };
  const ensureCleanupTimer = () => {
    if (cleanupTimer || !cleanupEnabled()) return;
    cleanupTimer = setInterval(cleanupFinishedJobs, CLEANUP_INTERVAL_MS);
    if (typeof cleanupTimer === "object" && "unref" in cleanupTimer) {
      cleanupTimer.unref();
    }
  };
  ensureCleanupTimer();
  api.post("/projects/:id/render", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const body = await c.req.json().catch(() => ({}));
    const VALID_FORMATS = ["mp4", "webm", "mov", "gif"];
    const FORMAT_EXT = {
      mp4: ".mp4",
      webm: ".webm",
      mov: ".mov",
      gif: ".gif"
    };
    const format = VALID_FORMATS.find((value) => value === body.format) ?? "mp4";
    const fpsParse = body.fps === void 0 ? null : parseFps(body.fps);
    const requestedFps = fpsParse && fpsParse.ok ? fpsParse.value : { num: 30, den: 1 };
    const fps = format === "gif" && fpsToNumber(requestedFps) > 30 ? { num: 30, den: 1 } : requestedFps;
    const quality = ["draft", "standard", "high"].includes(body.quality ?? "") ? body.quality : "standard";
    const outputResolution = VALID_RESOLUTIONS.has(body.resolution ?? "") ? body.resolution : void 0;
    let composition;
    if (typeof body.composition === "string" && body.composition.length > 0) {
      if (!resolveWithinProject(project.dir, body.composition)) {
        if (folderGone(project.dir)) return projectDirMissing(c);
        return c.json({ error: "composition path must be within the project directory" }, 400);
      }
      composition = body.composition;
    }
    let variables;
    if (body.variables !== void 0) {
      if (!isVariablesPayload(body.variables)) {
        return c.json({ error: VARIABLES_PAYLOAD_ERROR }, 400);
      }
      variables = body.variables;
    }
    const encoder = parseEncoderOptions(body, format);
    if (!encoder.ok) return c.json({ error: encoder.error }, 400);
    const range = parseRenderRange(body);
    if (!range.ok) return c.json({ error: range.error }, 400);
    const requestedPageMotionBlur = body.pageMotionBlur;
    if (requestedPageMotionBlur !== void 0 && requestedPageMotionBlur !== "off") {
      return c.json({ error: "pageMotionBlur must be off when supplied" }, 400);
    }
    const pageMotionBlur = requestedPageMotionBlur === void 0 && body.previewMotionBlur === false ? "off" : requestedPageMotionBlur;
    const rendersDir = adapter.rendersDir(project);
    mkdirWithinProject(project.dir, rendersDir);
    const ext = FORMAT_EXT[format] ?? ".mp4";
    const jobId = nextFreeRenderJobId(
      `${project.id}_${formatRenderOutputTimestamp(/* @__PURE__ */ new Date())}`,
      ext,
      rendersDir
    );
    const outputPath = join6(rendersDir, `${jobId}${ext}`);
    const jobState = adapter.startRender({
      project,
      outputPath,
      format,
      fps,
      quality,
      jobId,
      outputResolution,
      composition,
      variables,
      ...encoder.options,
      useGpu: body.gpu === true && format === "mp4",
      distinctId: typeof body.telemetryDistinctId === "string" ? body.telemetryDistinctId : void 0,
      telemetryOptOut: body.telemetryOptOut === true,
      ...pageMotionBlur === void 0 ? {} : { pageMotionBlur },
      ...range.range ? { range: range.range } : {}
    });
    renderJobs.set(jobId, jobState);
    ensureCleanupTimer();
    return c.json({ jobId, status: "rendering" });
  });
  api.put("/projects/:id/render-variables", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const values = await c.req.json().catch(() => void 0);
    if (!isVariablesPayload(values)) return c.json({ error: VARIABLES_PAYLOAD_ERROR }, 400);
    if (folderGone(project.dir)) return projectDirMissing(c);
    const path = join6(project.dir, RENDER_VARIABLES_FILE);
    if (!isLinkFreeWithinProject(project.dir, dirname3(path))) {
      return c.json({ error: "forbidden", why: "link" }, 403);
    }
    mkdirWithinProject(project.dir, dirname3(path));
    replaceFileAtomically3(path, JSON.stringify(values, null, 2) + "\n", 420);
    return c.json({ path: RENDER_VARIABLES_FILE });
  });
  api.get("/render/:jobId/progress", (c) => {
    const { jobId } = c.req.param();
    const job = renderJobs.get(jobId);
    if (!job) return c.json({ error: "not found" }, 404);
    return streamSSE(c, async (stream) => {
      while (true) {
        const current = renderJobs.get(jobId);
        if (!current) break;
        await stream.writeSSE({
          event: "progress",
          data: JSON.stringify({
            progress: current.progress,
            status: current.status,
            stage: current.stage,
            error: current.error,
            ...current.status === "complete" && current.audioLoweredDb !== void 0 ? { audioLoweredDb: current.audioLoweredDb } : {}
          })
        });
        if (current.status !== "rendering") break;
        await stream.sleep(500);
      }
    });
  });
  api.post("/render/:jobId/cancel", async (c) => {
    const { jobId } = c.req.param();
    const job = renderJobs.get(jobId);
    if (!job) return c.json({ error: "not found" }, 404);
    if (job.status === "rendering") {
      job.status = "cancelled";
      let giveUp;
      const late = new Promise((done) => giveUp = setTimeout(done, CANCEL_SETTLE_MS));
      try {
        await Promise.race([job.cancel?.(), late]);
      } finally {
        clearTimeout(giveUp);
      }
    }
    return c.json({ status: job.status });
  });
  const isPlainFile = (path) => {
    try {
      return lstatSync3(path).isFile();
    } catch {
      return false;
    }
  };
  function renderContentType(filePath) {
    const ext = RENDER_EXTENSIONS.find((e) => filePath.endsWith(e));
    return (ext && RENDER_MIME[ext]) ?? "video/mp4";
  }
  function renderFileResponse(filePath, disposition, filename, method) {
    const headers = {
      "Content-Type": renderContentType(filePath),
      "Content-Disposition": contentDispositionHeader(disposition, filename),
      ...disposition === "inline" ? { "Accept-Ranges": "bytes" } : {},
      "Content-Length": String(statSync4(filePath).size)
    };
    if (method === "HEAD") return new Response(null, { headers });
    const body = Readable.toWeb(createReadStream(filePath));
    return new Response(body, { headers });
  }
  api.get("/render/:jobId/view", (c) => {
    const { jobId } = c.req.param();
    const job = renderJobs.get(jobId);
    if (!job?.outputPath || !isPlainFile(job.outputPath)) {
      return c.json({ error: "not found" }, 404);
    }
    const filename = job.outputPath.split("/").pop() ?? `render.mp4`;
    return renderFileResponse(job.outputPath, "inline", filename, c.req.method);
  });
  api.get("/render/:jobId/download", (c) => {
    const { jobId } = c.req.param();
    const job = renderJobs.get(jobId);
    if (!job?.outputPath || !isPlainFile(job.outputPath)) {
      return c.json({ error: "not found" }, 404);
    }
    const filename = job.outputPath.split("/").pop() ?? `render.mp4`;
    return renderFileResponse(job.outputPath, "attachment", filename, c.req.method);
  });
  async function renderDirectories(jobId) {
    const outputPath = renderJobs.get(jobId)?.outputPath;
    if (outputPath) return [dirname3(outputPath)];
    const projects = await adapter.listProjects();
    return projects.map((project) => adapter.rendersDir(project));
  }
  api.delete("/render/:jobId", async (c) => {
    const { jobId } = c.req.param();
    if (jobId.includes("/") || jobId.includes("\\") || jobId.includes("\0")) {
      return c.json({ error: "forbidden" }, 403);
    }
    const directories = await renderDirectories(jobId);
    const artifacts = resolveRenderArtifacts(directories, jobId);
    if (!artifacts) return c.json({ error: "forbidden" }, 403);
    for (const path of artifacts) {
      if (existsSync4(path)) unlinkSync3(path);
    }
    renderJobs.delete(jobId);
    return c.json({ deleted: true });
  });
  api.get("/projects/:id/renders/file/*", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const filename = c.req.path.split("/renders/file/")[1];
    if (!filename) return c.json({ error: "missing filename" }, 400);
    const rendersDir = adapter.rendersDir(project);
    const fp = resolveWithinProject(rendersDir, filename);
    if (!fp || isPrivateProjectFile(project.dir, fp)) return c.json({ error: "forbidden" }, 403);
    if (!existsSync4(fp)) return c.json({ error: "not found" }, 404);
    return renderFileResponse(fp, "inline", filename, c.req.method);
  });
  api.get("/projects/:id/renders", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const rendersDir = adapter.rendersDir(project);
    if (!existsSync4(rendersDir)) return c.json({ renders: [] });
    const files = readdirSync4(rendersDir).filter((f) => RENDER_EXTENSIONS.some((extension) => f.endsWith(extension))).flatMap((f) => {
      const fp = resolveWithinProject(rendersDir, f);
      return fp && !isPrivateProjectFile(project.dir, fp) ? [{ f, fp }] : [];
    }).map(({ f, fp }) => {
      const stat5 = statSync4(fp);
      const rid = f.replace(/\.(mp4|webm|mov|gif)$/, "");
      const metaPath = join6(rendersDir, `${rid}.meta.json`);
      let status = "complete";
      let durationMs;
      let audioLoweredDb;
      if (existsSync4(metaPath)) {
        try {
          const meta = JSON.parse(readFileSync6(metaPath, "utf-8"));
          if (meta.status === "failed" && !existsSync4(fp)) status = "failed";
          if (meta.durationMs) durationMs = meta.durationMs;
          if (typeof meta.audioLoweredDb === "number") audioLoweredDb = meta.audioLoweredDb;
        } catch {
        }
      }
      return {
        id: rid,
        filename: f,
        path: fp,
        size: stat5.size,
        createdAt: stat5.mtimeMs,
        status,
        durationMs,
        ...audioLoweredDb !== void 0 ? { audioLoweredDb } : {}
      };
    }).sort((a, b) => b.createdAt - a.createdAt);
    for (const file of files) {
      if (!renderJobs.has(file.id)) {
        renderJobs.set(file.id, {
          id: file.id,
          status: file.status,
          progress: 100,
          outputPath: file.path
        });
      }
    }
    return c.json({ renders: files.map(({ path: _path, ...render }) => render) });
  });
}

// src/routes/imageThumbnail.ts
import { HTTPException } from "hono/http-exception";
import { open, stat } from "fs/promises";
import { createHash as createHash3 } from "crypto";
var MAX_SOURCE_BYTES = 64 * 1024 * 1024;
var MAX_CACHE_BYTES = 8 * 1024 * 1024;
function retryingSharpLoader(adapter) {
  let loaded;
  let warned = false;
  const load = () => adapter.loadSharp?.() ?? import("sharp").then((module) => module.default);
  return () => loaded ??= load().catch((error) => {
    loaded = void 0;
    if (!warned) console.warn("[Studio] JPEG thumbnails are off: sharp could not load:", error);
    warned = true;
    throw error;
  });
}
async function generateThumbnail(loadSharp, path, signal) {
  const sharp = await loadSharp();
  const file = await open(path, "r");
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > MAX_SOURCE_BYTES) throw new Error("Unsupported image");
    const source = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < source.length) {
      signal.throwIfAborted();
      const { bytesRead } = await file.read(source, offset, source.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (source[0] !== 255 || source[1] !== 216) throw new Error("Unsupported image");
    const image = sharp(source.subarray(0, offset), { limitInputPixels: 4e7 });
    if ((await image.metadata()).format !== "jpeg") throw new Error("Unsupported image");
    signal.throwIfAborted();
    const result = await image.rotate().resize(240, 135, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    signal.throwIfAborted();
    return result;
  } finally {
    await file.close();
  }
}
async function resolveSource(adapter, id, url) {
  const project = await adapter.resolveProject(id);
  if (!project) throw new HTTPException(404);
  const relative6 = requestSubPath(url, "projects/:id/image-thumbnail");
  if (relative6 === null) throw new HTTPException(404);
  if (!/\.jpe?g$/i.test(relative6)) throw new HTTPException(415);
  const path = pinWithinProject(project.dir, relative6);
  if (!path) throw new HTTPException(404);
  const info = await stat(path).catch(() => {
    throw new HTTPException(404);
  });
  if (!info.isFile()) throw new HTTPException(404);
  if (info.size > MAX_SOURCE_BYTES) throw new HTTPException(413);
  return { path, info };
}
function registerImageThumbnailRoutes(api, adapter) {
  const coordinator = new ThumbnailGenerationCoordinator(2);
  const loadSharp = retryingSharpLoader(adapter);
  const cache = /* @__PURE__ */ new Map();
  let cacheBytes = 0;
  const remember = (key, image) => {
    cacheBytes -= cache.get(key)?.byteLength ?? 0;
    cache.delete(key);
    cache.set(key, image);
    cacheBytes += image.byteLength;
    while (cacheBytes > MAX_CACHE_BYTES || cache.size > 128) {
      const oldest = cache.keys().next().value;
      if (oldest === void 0) break;
      cacheBytes -= cache.get(oldest)?.byteLength ?? 0;
      cache.delete(oldest);
    }
  };
  api.get("/projects/:id/image-thumbnail/*", async (c) => {
    try {
      const { path, info } = await resolveSource(adapter, c.req.param("id"), c.req.url);
      const key = createHash3("sha256").update(JSON.stringify([path, info.dev, info.ino, info.size, info.mtimeMs, info.ctimeMs])).digest("hex");
      const etag = `"${key}"`;
      c.header("ETag", etag);
      c.header("Cache-Control", "private, no-cache");
      c.header("X-Content-Type-Options", "nosniff");
      if (c.req.header("If-None-Match") === etag) return c.body(null, 304);
      let result = cache.get(key);
      if (result) remember(key, result);
      else {
        if (coordinator.protectedKeys().size >= 32) return c.text("thumbnail queue full", 429);
        result = await coordinator.acquire(key, c.req.raw.signal, async (signal) => {
          const image = await generateThumbnail(loadSharp, path, signal);
          remember(key, image);
          return image;
        }) ?? void 0;
      }
      if (!result) return c.text("image unavailable", 422);
      c.header("Content-Type", "image/jpeg");
      return c.body(new Uint8Array(result));
    } catch (error) {
      if (error instanceof HTTPException) return error.getResponse();
      return c.text("image unavailable", 422);
    }
  });
}

// src/routes/thumbnail.ts
import {
  closeSync as closeSync2,
  fstatSync as fstatSync2,
  openSync as openSync2,
  readFileSync as readFileSync7,
  readdirSync as readdirSync5,
  renameSync as renameSync3,
  rmSync as rmSync4,
  statSync as statSync5,
  unlinkSync as unlinkSync4,
  writeFileSync as writeFileSync4
} from "fs";
import { dirname as dirname4, join as join7 } from "path";
import { createHash as createHash4, randomUUID as randomUUID2 } from "crypto";

// src/helpers/serverOrigin.ts
import { isIP } from "net";
function originForListeningAddress(address, protocol = "http", bindHost) {
  if (!address || typeof address === "string") return void 0;
  const bindName = bindHost?.trim() ?? "";
  if (bindName !== "" && bindName !== "*" && isIP(bindName) === 0) {
    return `${protocol}://${bindName}:${address.port}`;
  }
  const unspecified = address.address === "0.0.0.0" || address.address === "::";
  const host = unspecified ? "127.0.0.1" : address.address;
  return `${protocol}://${host.includes(":") ? `[${host}]` : host}:${address.port}`;
}
var LOOPBACK_HOST_HEADER = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d{1,5})?$/i;
var IN_PROCESS_ORIGIN = "http://localhost";
function thumbnailPreviewOrigin(serverOrigin, hostHeader) {
  if (serverOrigin) return serverOrigin;
  if (hostHeader === void 0) return IN_PROCESS_ORIGIN;
  return LOOPBACK_HOST_HEADER.test(hostHeader) ? `http://${hostHeader}` : null;
}

// src/routes/thumbnail.ts
var THUMBNAIL_CACHE_VERSION = "v5";
var THUMBNAIL_MAX_OUTPUT_WIDTH = 240;
var THUMBNAIL_MAX_OUTPUT_HEIGHT = 135;
var THUMBNAIL_CACHE_MAX_BYTES = 512 * 1024 * 1024;
var THUMBNAIL_CACHE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1e3;
var prunedCacheDirs = /* @__PURE__ */ new Set();
function pruneThumbnailCache(cacheDir, protectedPaths, now = Date.now()) {
  if (!isLinkFreeWithinProject(dirname4(cacheDir), cacheDir)) return;
  let entries;
  try {
    entries = readdirSync5(cacheDir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }
  const files = entries.flatMap((entry) => {
    if (!entry.isFile()) return [];
    const path = join7(cacheDir, entry.name);
    try {
      const stats = statSync5(path);
      return [{ path, bytes: stats.size, mtimeMs: stats.mtimeMs }];
    } catch {
      return [];
    }
  });
  const retained = [];
  for (const file of files) {
    if (!protectedPaths.has(file.path) && now - file.mtimeMs > THUMBNAIL_CACHE_MAX_AGE_MS) {
      rmSync4(file.path, { force: true });
    } else {
      retained.push(file);
    }
  }
  let bytes = retained.reduce((total, file) => total + file.bytes, 0);
  for (const file of retained.sort((left, right) => left.mtimeMs - right.mtimeMs)) {
    if (bytes <= THUMBNAIL_CACHE_MAX_BYTES) break;
    if (protectedPaths.has(file.path)) continue;
    try {
      unlinkSync4(file.path);
      bytes -= file.bytes;
    } catch {
    }
  }
}
function writeThumbnailAtomically(path, buffer) {
  const temporaryPath = `${path}.${process.pid}.${randomUUID2()}.tmp`;
  try {
    writeFileSync4(temporaryPath, buffer, { flag: "wx" });
    renameSync3(temporaryPath, path);
  } finally {
    rmSync4(temporaryPath, { force: true });
  }
}
function readFileOnce(file) {
  let fd;
  try {
    fd = openSync2(file, "r");
  } catch (err) {
    const code = err.code;
    if (code === "ENOENT") return "missing";
    if (code === "ENOTDIR") return "not-a-file";
    throw err;
  }
  try {
    const stat5 = fstatSync2(fd);
    if (!stat5.isFile()) return "not-a-file";
    return { data: readFileSync7(fd), mtimeMs: stat5.mtimeMs };
  } finally {
    closeSync2(fd);
  }
}
function manifestKey(file) {
  const manifest = readFileOnce(file);
  if (typeof manifest === "string") return { key: "", mtimeMs: -Infinity };
  const hash = createHash4("sha1").update(manifest.data).digest("hex").slice(0, 16);
  return { key: `_${hash}`, mtimeMs: Math.round(manifest.mtimeMs) };
}
function registerThumbnailRoutes(api, adapter, frameTokenForCapture) {
  api.get("/projects/:id/thumbnail/*", async (c) => {
    if (!adapter.generateThumbnail) {
      return c.json({ error: "Thumbnails not available" }, 501);
    }
    const resolved = await resolveProjectAndSignature(adapter, c.req.param("id"));
    if (!resolved) return c.json({ error: "not found" }, 404);
    const { project, signature: projectSignature } = resolved;
    let compPath = requestSubPath(c.req.url, "projects/:id/thumbnail");
    if (compPath === null) return c.json({ error: "not found" }, 404);
    if (compPath && !compPath.includes(".")) compPath += ".html";
    const htmlFile = resolveWithinProject(project.dir, compPath);
    const source = htmlFile ? readFileOnce(htmlFile) : "not-a-file";
    if (!htmlFile || source === "not-a-file") return c.json({ error: "not found" }, 404);
    compPath = projectRelativePath(project.dir, htmlFile);
    const inputSignature = await compositionInputSignature(project.dir, compPath, projectSignature);
    const url = new URL(c.req.url, `http://${c.req.header("host") || "localhost"}`);
    const rawSeekTime = url.searchParams.get("t");
    const parsedSeekTime = rawSeekTime == null ? Number.NaN : parseFloat(rawSeekTime);
    const seekTime = Number.isFinite(parsedSeekTime) ? parsedSeekTime : 0.5;
    const vpWidth = parseInt(url.searchParams.get("w") || "0") || 0;
    const vpHeight = parseInt(url.searchParams.get("h") || "0") || 0;
    const selector = url.searchParams.get("selector") || void 0;
    const format = url.searchParams.get("format") === "png" ? "png" : "jpeg";
    const contentType = format === "png" ? "image/png" : "image/jpeg";
    const requestedOutput = url.searchParams.get("output");
    const outputMode = requestedOutput === "source" || requestedOutput !== "preview" && format === "png" ? "source" : "preview";
    const rawSelectorIndex = Number.parseInt(url.searchParams.get("selectorIndex") || "0", 10);
    const selectorIndex = Number.isFinite(rawSelectorIndex) && rawSelectorIndex > 0 ? rawSelectorIndex : void 0;
    const urlVersion = url.searchParams.get("v") || "";
    let compW = vpWidth || 1920;
    let compH = vpHeight || 1080;
    let sourceMtime = 0;
    let sourceKey = "";
    if (source !== "missing") {
      const html = source.data.toString("utf-8");
      sourceKey = `_${createHash4("sha1").update(html).digest("hex").slice(0, 16)}`;
      sourceMtime = Math.round(source.mtimeMs);
      if (!vpWidth) {
        const wMatch = html.match(/data-width=["'](\d+)["']/);
        const hMatch = html.match(/data-height=["'](\d+)["']/);
        if (wMatch?.[1]) compW = parseInt(wMatch[1]);
        if (hMatch?.[1]) compH = parseInt(hMatch[1]);
      }
    }
    const manualEdits = manifestKey(join7(project.dir, STUDIO_MANUAL_EDITS_PATH));
    const motion = manifestKey(join7(project.dir, STUDIO_MOTION_PATH));
    sourceMtime = Math.max(sourceMtime, manualEdits.mtimeMs, motion.mtimeMs);
    const origin = thumbnailPreviewOrigin(adapter.serverOrigin?.(), c.req.header("host"));
    if (!origin) return c.json({ error: "thumbnail needs a loopback Host" }, 400);
    const projectUrl = `${origin}/api/projects/${encodeURIComponent(project.id)}`;
    const preview = frameTokenForCapture ? `preview/~${frameTokenForCapture(project.id)}` : "preview";
    const previewPath = compPath === "index.html" ? `${projectUrl}/${preview}` : `${projectUrl}/${preview}/comp/${compPath.split("/").map(encodeURIComponent).join("/")}`;
    const previewUrl = `${previewPath}?${PREVIEW_CAPTURE_PARAM}=1`;
    const cacheDir = join7(project.dir, ".thumbnails");
    const selectorKey = selector ? `_${createHash4("sha1").update(selector).digest("hex").slice(0, 16)}_${selectorIndex ?? 0}` : "";
    const urlVersionKey = urlVersion ? `_${urlVersion.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 32)}` : "";
    const inputSignatureKey = `_${createHash4("sha1").update(inputSignature).digest("hex").slice(0, 16)}`;
    const outputScale = outputMode === "source" ? 1 : Math.min(1, THUMBNAIL_MAX_OUTPUT_WIDTH / compW, THUMBNAIL_MAX_OUTPUT_HEIGHT / compH);
    const outputWidth = Math.max(1, Math.round(compW * outputScale));
    const outputHeight = Math.max(1, Math.round(compH * outputScale));
    const cacheKey = `${THUMBNAIL_CACHE_VERSION}${urlVersionKey}${inputSignatureKey}${manualEdits.key}${motion.key}${sourceKey}_${format}_${outputMode}_${compPath.replace(/\//g, "_")}_${compW}x${compH}_${outputWidth}x${outputHeight}_${sourceMtime}_${seekTime.toFixed(2)}${selectorKey}.${format === "png" ? "png" : "jpg"}`;
    const cachePath = join7(cacheDir, cacheKey);
    if (!prunedCacheDirs.has(cacheDir)) {
      prunedCacheDirs.add(cacheDir);
      pruneThumbnailCache(
        cacheDir,
        /* @__PURE__ */ new Set([...thumbnailGenerationCoordinator.protectedKeys(), cachePath])
      );
    }
    const cached = await readProjectCacheFileAsync(
      project.dir,
      cachePath,
      THUMBNAIL_CACHE_MAX_BYTES
    );
    if (cached) {
      return new Response(new Uint8Array(cached), {
        headers: { "Content-Type": contentType, "Cache-Control": "no-cache" }
      });
    }
    if (url.searchParams.get("cached") === "1")
      return c.body(null, 204, { "Cache-Control": "no-cache" });
    try {
      const buffer = await thumbnailGenerationCoordinator.acquire(
        cachePath,
        c.req.raw.signal,
        async (signal) => {
          const previewCopiesAtStart = await proxyActivityMark(project.dir);
          const generated = await adapter.generateThumbnail({
            project,
            compPath,
            seekTime,
            width: compW,
            height: compH,
            outputWidth,
            outputHeight,
            previewUrl,
            selector,
            format,
            selectorIndex,
            signal
          });
          if (!generated) return null;
          const previewCopiesAtEnd = await proxyActivityMark(project.dir);
          const afterGeneration = await resolveProjectAndSignature(adapter, project.id);
          const inputsUnchanged = async (signature) => await compositionInputSignature(project.dir, compPath, signature) === inputSignature;
          if (previewCopiesAtStart === null || previewCopiesAtEnd !== previewCopiesAtStart || afterGeneration?.project.dir !== project.dir || !await inputsUnchanged(afterGeneration.signature) || !await inputsUnchanged(await createProjectSignatureAsync(project.dir))) {
            return generated;
          }
          if (!isLinkFreeWithinProject(project.dir, cacheDir)) return generated;
          mkdirWithinProject(project.dir, cacheDir);
          writeThumbnailAtomically(cachePath, generated);
          return generated;
        }
      );
      if (!buffer) {
        return c.json(
          { error: "Thumbnail generation failed. Chrome browser may not be available" },
          500
        );
      }
      pruneThumbnailCache(cacheDir, thumbnailGenerationCoordinator.protectedKeys());
      return new Response(new Uint8Array(buffer), {
        headers: { "Content-Type": contentType, "Cache-Control": "no-cache" }
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return new Response(null, { status: 499 });
      }
      if (isProjectRootMissing(err)) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      return c.json({ error: `Thumbnail generation failed: ${msg}` }, 500);
    }
  });
}

// src/routes/waveform.ts
import { stat as stat3 } from "fs/promises";
import { join as join8, relative as relative3, resolve as resolve3 } from "path";

// src/helpers/audioDecodes.ts
var AUDIO_DECODE_LIMIT = 4;
var AUDIO_DECODE_TIMEOUT_MS = 10 * 6e4;
var AudioDecodeTimeoutError = class extends Error {
  constructor() {
    super("audio decode took too long");
    this.name = "AudioDecodeTimeoutError";
  }
};
var runDecode = createJobSlots(AUDIO_DECODE_LIMIT);
var inAudioDecodeSlot = (run, signal) => runDecode(run, signal);
var inFlight = /* @__PURE__ */ new Map();
function decodeWithTimeout(mediaPath, decode, stop) {
  const timedOut = new AbortController();
  const timer = setTimeout(
    () => timedOut.abort(new AudioDecodeTimeoutError()),
    AUDIO_DECODE_TIMEOUT_MS
  );
  return decode(mediaPath, AbortSignal.any([stop, timedOut.signal])).finally(
    () => clearTimeout(timer)
  );
}
function startDecode(key, mediaPath, decode) {
  const stop = new AbortController();
  const result = runDecode(
    () => decodeWithTimeout(mediaPath, decode, stop.signal),
    stop.signal
  ).finally(() => {
    if (inFlight.get(key) === shared) inFlight.delete(key);
  });
  result.catch(() => void 0);
  const shared = { result, waiting: 0, stop };
  inFlight.set(key, shared);
  return shared;
}
function decodeShared(key, mediaPath, decode, signal) {
  const shared = inFlight.get(key) ?? startDecode(key, mediaPath, decode);
  shared.waiting++;
  return new Promise((resolve5, reject) => {
    const leave = () => {
      shared.waiting--;
      if (shared.waiting === 0) {
        if (inFlight.get(key) === shared) inFlight.delete(key);
        shared.stop.abort();
      }
      reject(new JobAbandonedError());
    };
    if (signal?.aborted) return leave();
    signal?.addEventListener("abort", leave, { once: true });
    shared.result.then(
      (peaks) => {
        signal?.removeEventListener("abort", leave);
        resolve5(peaks);
      },
      (error) => {
        signal?.removeEventListener("abort", leave);
        reject(error);
      }
    );
  });
}

// src/routes/pcm.ts
import { spawn as spawn2 } from "child_process";
import { stat as stat2 } from "fs/promises";
import { resolve as resolve2 } from "path";
import { PassThrough, Readable as Readable2 } from "stream";
import { requireFfBinary as requireFfBinary2 } from "@hyperframes/parsers/ff-binaries";
var RATES = /* @__PURE__ */ new Set([48e3, 24e3]);
async function projectFile(adapter, dir, sub) {
  if (sub === null) return null;
  const path = resolve2(dir, sub);
  if (!await servesProjectPath(adapter, dir, path)) return null;
  return await stat2(path).catch(() => null) ? path : null;
}
function endsWithFfmpeg(proc, stdout) {
  const body = new PassThrough();
  stdout.pipe(body, { end: false });
  proc.once(
    "close",
    (code) => code === 0 ? body.end() : body.destroy(new Error(`ffmpeg exited ${code}`))
  );
  proc.once("error", (error) => body.destroy(error));
  return body;
}
function registerPcmRoutes(api, adapter) {
  api.get("/projects/:id/pcm/*", async (c) => {
    const rate = Number(c.req.query("rate"));
    const all = c.req.query("channels") === "all";
    if (!RATES.has(rate)) return c.json({ error: "rate must be 48000 or 24000" }, 400);
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const audioPath = await projectFile(
      adapter,
      project.dir,
      requestSubPath(c.req.url, "projects/:id/pcm")
    );
    if (!audioPath) return c.json({ error: "file not found" }, 404);
    const track = await probeAudioTrack(audioPath);
    if (!track) return c.json({ error: "no audio stream" }, 422);
    const args = [...mediaInputArgs(audioPath), "-i", audioPath, "-map", `0:a:${track.stream}`];
    const out = [...all ? [] : ["-af", "pan=mono|c0=c0"], "-ar", String(rate), "-f", "f32le"];
    const proc = await new Promise((started, gone) => {
      inAudioDecodeSlot(() => {
        const ffmpeg = spawn2(requireFfBinary2("ffmpeg"), [...args, ...out, "-vn", "pipe:1"], {
          stdio: ["ignore", "pipe", "ignore"],
          windowsHide: true,
          signal: c.req.raw.signal
        });
        started(ffmpeg);
        return new Promise((ended) => ffmpeg.once("close", ended));
      }, c.req.raw.signal).catch(gone);
    }).catch(() => null);
    if (!proc?.stdout) return new Response(null, { status: 499 });
    return new Response(
      Readable2.toWeb(endsWithFfmpeg(proc, proc.stdout)),
      {
        headers: {
          "content-type": "application/octet-stream",
          "x-sample-rate": String(rate),
          "x-channels": String(all ? track.channels : 1)
        }
      }
    );
  });
}

// src/routes/waveform.ts
function registerWaveformRoutes(api, adapter) {
  registerPcmRoutes(api, adapter);
  api.get("/projects/:id/waveform/*", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const assetPath = requestSubPath(c.req.url, "projects/:id/waveform");
    if (assetPath === null) return c.json({ error: "file not found" }, 404);
    const audioPath = resolve3(project.dir, assetPath);
    if (!await servesProjectPath(adapter, project.dir, audioPath)) {
      return c.json({ error: "file not found" }, 404);
    }
    const stats = await stat3(audioPath).catch(() => void 0);
    if (!stats) return c.json({ error: "file not found" }, 404);
    const cacheDir = join8(project.dir, ".waveform-cache");
    const cachePath = join8(
      cacheDir,
      buildWaveformCacheKey(relative3(project.dir, audioPath), stats)
    );
    const cached = await readCachedPeaks(project.dir, cachePath);
    if (cached) return c.json({ peaks: cached });
    let peaks;
    try {
      peaks = await decodeShared(cachePath, audioPath, decodeAudioPeaks, c.req.raw.signal);
    } catch {
      return c.json({ error: "failed to decode audio" }, 500);
    }
    try {
      writeWaveformCache(cachePath, peaks);
    } catch {
    }
    return c.json({ peaks });
  });
}

// src/routes/freezeFrame.ts
import { execFile } from "child_process";
import { readFileSync as readFileSync8, rmSync as rmSync5, statSync as statSync6 } from "fs";
import { basename as basename2, dirname as dirname5, join as join9, relative as relative4, sep as sep2 } from "path";
import { findFfBinary as findFfBinary2 } from "@hyperframes/parsers/ff-binaries";
import {
  atomicTempPath,
  createFileAtomically as createFileAtomically2,
  replaceFileAtomically as replaceFileAtomically4
} from "@hyperframes/core/atomic-file";

// src/helpers/freezeFrame.ts
import { createHash as createHash5, randomBytes } from "crypto";
import { ensureHfIds as ensureHfIds2 } from "@hyperframes/parsers/hf-ids";
import { readMediaOffsetSeconds } from "@hyperframes/parsers/media-duration";
import { resolveRateSpec, sourceTimeAt } from "@hyperframes/core/speed-ramp";
import { MEDIA_LINK_ATTR as LINK_ATTR, relinkSplitHalves } from "@hyperframes/core/media-link";
var FREEZE_HOLD_SECONDS = 2;
var EPSILON = 1e-3;
var round3 = (value) => Math.round(value * 1e3) / 1e3;
function numberAttr(el, name) {
  const raw = el.getAttribute(name);
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
function trackOf(el) {
  return numberAttr(el, "data-track-index") ?? numberAttr(el, "data-layer") ?? 0;
}
function freezeFrameMediaTime(input) {
  const rate = resolveRateSpec(input.automation, input.playbackRate);
  return input.mediaStart + sourceTimeAt(rate, Math.max(0, input.playhead - input.clipStart));
}
function freezeExtractArgs(src, mediaTime, output) {
  return [
    "-y",
    "-ss",
    String(round3(mediaTime)),
    ...mediaInputArgs(src),
    "-i",
    src,
    "-frames:v",
    "1",
    "-c:v",
    "png",
    "-f",
    "image2",
    "-update",
    "1",
    output
  ];
}
var randomStillToken = () => randomBytes(4).toString("hex");
function freezeStillFileName(clipId, playhead, token = randomStillToken()) {
  const stem = clipId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 48) || "clip";
  const idHash = createHash5("sha256").update(clipId).digest("hex").slice(0, 10);
  return `${stem}-${idHash}-${Math.round(playhead * 1e3)}-${token}.png`;
}
function readFreezeSource(html, target, playhead) {
  const { document } = parseSourceDocument(html);
  const el = findTargetElement(document, target);
  if (!el || el.tagName.toLowerCase() !== "video") return null;
  const src = el.getAttribute("src");
  const start = numberAttr(el, "data-start");
  const duration = numberAttr(el, "data-duration");
  if (!src || start === null || duration === null) return null;
  if (playhead <= start + EPSILON || playhead >= start + duration - EPSILON) return null;
  return {
    id: el.getAttribute("id") || "clip",
    src,
    mediaTime: freezeFrameMediaTime({
      clipStart: start,
      playhead,
      mediaStart: readMediaOffsetSeconds((name) => el.getAttribute(name)),
      playbackRate: numberAttr(el, "data-playback-rate") ?? 1,
      automation: el.getAttribute("data-automation")
    })
  };
}
function targetOf(el) {
  const hfId = el.getAttribute("data-hf-id");
  return { ...hfId ? { hfId } : {}, id: el.getAttribute("id") };
}
function spans(el, time) {
  const start = numberAttr(el, "data-start");
  const duration = numberAttr(el, "data-duration");
  if (start === null || duration === null) return false;
  return time > start + EPSILON && time < start + duration - EPSILON;
}
function shiftTracks(document, tracks, from, by) {
  for (const el of document.querySelectorAll("[data-start]")) {
    if (el.hasAttribute("data-composition-id") || !tracks.has(trackOf(el))) continue;
    const start = numberAttr(el, "data-start");
    if (start === null || start < from - EPSILON) continue;
    el.setAttribute("data-start", String(round3(start + by)));
  }
}
function growRootToFit(document) {
  const root = document.querySelector("[data-composition-id]");
  const rootDuration = root ? numberAttr(root, "data-duration") : null;
  if (!root || rootDuration === null) return;
  let end = rootDuration;
  for (const el of root.querySelectorAll("[data-start][data-duration]")) {
    const start = numberAttr(el, "data-start");
    const duration = numberAttr(el, "data-duration");
    if (start !== null && duration !== null) end = Math.max(end, start + duration);
  }
  if (end > rootDuration + EPSILON) root.setAttribute("data-duration", String(round3(end)));
}
var COPIED_PICTURE_ATTRS = ["class", "style", "data-color-grading", "data-color-group"];
function buildStill(document, video, input) {
  const img = document.createElement("img");
  img.setAttribute("id", input.id);
  for (const name of COPIED_PICTURE_ATTRS) {
    const value = video.getAttribute(name);
    if (value !== null) img.setAttribute(name, value);
  }
  if (!img.classList.contains("clip")) img.classList.add("clip");
  img.setAttribute("src", input.imageSrc);
  img.setAttribute("alt", "");
  img.setAttribute("data-start", String(round3(input.playhead)));
  img.setAttribute("data-duration", String(input.holdSeconds));
  img.setAttribute("data-track-index", String(trackOf(video)));
  img.setAttribute("data-timeline-label", "Freeze");
  return img;
}
function linkedPartners(document, video) {
  const link = video.getAttribute(LINK_ATTR);
  if (!link) return [];
  return Array.from(document.querySelectorAll(`[${LINK_ATTR}]`)).filter(
    (el) => el !== video && el.getAttribute(LINK_ATTR) === link
  );
}
function splitAll(html, elements, time) {
  const rightHalfIds = [];
  let next = html;
  for (const el of elements) {
    const split = splitElementInHtml(
      next,
      targetOf(el),
      time,
      `${el.getAttribute("id") || "clip"}-split`,
      {
        start: numberAttr(el, "data-start") ?? 0,
        duration: numberAttr(el, "data-duration") ?? 0,
        track: trackOf(el)
      }
    );
    if (!split.matched || !split.newId) return null;
    next = split.html;
    rightHalfIds.push(split.newId);
  }
  return { html: next, rightHalfIds };
}
function applyFreezeFrameToHtml(html, input) {
  const hold = input.holdSeconds ?? FREEZE_HOLD_SECONDS;
  const { document: before } = parseSourceDocument(html);
  const video = findTargetElement(before, input.target);
  if (!video || !isHTMLElement(video) || !spans(video, input.playhead)) return null;
  const partners = linkedPartners(before, video);
  const tracks = /* @__PURE__ */ new Set([trackOf(video), ...partners.map(trackOf)]);
  const cut = splitAll(
    html,
    [video, ...partners.filter((el) => spans(el, input.playhead))],
    input.playhead
  );
  if (!cut) return null;
  const { document, wrappedFragment } = parseSourceDocument(cut.html);
  relinkSplitHalves(document, cut.rightHalfIds);
  shiftTracks(document, tracks, input.playhead, hold);
  const leftHalf = findTargetElement(document, input.target);
  if (!leftHalf?.parentElement) return null;
  const freezeId = nextUniqueId(document, `${video.getAttribute("id") || "clip"}-freeze`);
  const still = buildStill(document, leftHalf, {
    id: freezeId,
    imageSrc: input.imageSrc,
    playhead: input.playhead,
    holdSeconds: hold
  });
  leftHalf.parentElement.insertBefore(still, leftHalf.nextSibling);
  growRootToFit(document);
  return {
    html: ensureHfIds2(wrappedFragment ? document.body.innerHTML || "" : document.toString()),
    freezeId
  };
}

// src/routes/freezeFrame.ts
var EXTRACT_TIMEOUT_MS = 3e4;
var ffmpegExtractor = (args) => {
  const ffmpeg = findFfBinary2("ffmpeg", { configuredMustExist: true });
  if (!ffmpeg) return Promise.resolve({ ok: false, error: "ffmpeg not found" });
  return new Promise((resolvePromise) => {
    execFile(
      ffmpeg,
      args,
      { timeout: EXTRACT_TIMEOUT_MS, windowsHide: true },
      (error, _o, stderr) => resolvePromise(
        error ? { ok: false, error: String(stderr || error.message) } : { ok: true }
      )
    );
  });
};
function isFreezeFrameRequest(value) {
  if (typeof value !== "object" || value === null) return false;
  const body = value;
  return typeof body.path === "string" && body.path.length > 0 && typeof body.expectedVersion === "string" && typeof body.target === "object" && body.target !== null && typeof body.playhead === "number" && Number.isFinite(body.playhead);
}
var FREEZE_DIR = ["assets", "freeze"];
function readExpected(absPath, expectedVersion) {
  let content;
  try {
    content = readFileSync8(absPath, "utf-8");
  } catch {
    return { error: "not found", status: 404 };
  }
  return fileContentVersion(content) === expectedVersion ? { content } : { error: "file conflict", status: 409 };
}
function readFrame(path) {
  try {
    return readFileSync8(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
function publishStill(path, frame) {
  try {
    createFileAtomically2(path, frame);
    return true;
  } catch (error) {
    if (error.code === "EEXIST") return false;
    throw error;
  }
}
async function extractThenPublishWhole(extract, mediaPath, mediaTime, imagePath) {
  const unseenByHistory = atomicTempPath(imagePath);
  try {
    const extracted = await extract(freezeExtractArgs(mediaPath, mediaTime, unseenByHistory));
    const frame = extracted.ok ? readFrame(unseenByHistory) : null;
    if (!frame?.length) {
      const reason = extracted.ok ? "no frame at this time" : extracted.error ?? "ffmpeg failed";
      return { error: `Could not extract the frame: ${reason}`, status: 500 };
    }
    if (publishStill(imagePath, frame)) return null;
    return { error: `freeze still already exists: ${basename2(imagePath)}`, status: 409 };
  } finally {
    rmSync5(unseenByHistory, { force: true });
  }
}
async function extractStill(projectDir, absPath, source, playhead, tools) {
  const fileDir = dirname5(absPath);
  const mediaPath = pinWithinProject(projectDir, relative4(projectDir, join9(fileDir, source.src)));
  if (!mediaPath) return { error: `forbidden media path: ${source.src}`, status: 403 };
  const freezeDir = join9(projectDir, ...FREEZE_DIR);
  const fileName = freezeStillFileName(source.id, playhead, tools.stillToken());
  mkdirWithinProject(projectDir, freezeDir);
  const imagePath = pinWithinProject(projectDir, join9(...FREEZE_DIR, fileName));
  if (!imagePath || dirname5(imagePath) !== freezeDir) {
    return { error: `forbidden freeze path: ${fileName}`, status: 403 };
  }
  const failed = await extractThenPublishWhole(
    tools.extract,
    mediaPath,
    source.mediaTime,
    imagePath
  );
  if (failed) return failed;
  const depth = relative4(projectDir, fileDir).split(sep2).filter(Boolean).length;
  const stillPath = `${FREEZE_DIR.join("/")}/${fileName}`;
  return { imageSrc: `${"../".repeat(depth)}${stillPath}`, stillPath, imagePath };
}
function writeFolded(projectDir, absPath, path, before, after, options) {
  if (readFileSync8(absPath, "utf-8") !== before) {
    return { error: `file conflict: ${path}`, status: 409 };
  }
  const backup = snapshotBeforeWrite(projectDir, absPath);
  if (backup.error) return { error: `Failed to create backup: ${backup.error}`, status: 500 };
  const writeToken = createWriteToken(options.token);
  replaceFileAtomically4(absPath, after, statSync6(absPath).mode);
  const version = fileContentVersion(after);
  recordFileWriteReceipt(absPath, { path, version, writeToken, overwrote: before });
  return { version, writeToken, backupPath: backupPathForResponse(projectDir, backup.backupPath) };
}
function registerFreezeFrameRoutes(api, adapter, extract = ffmpegExtractor, stillToken = randomStillToken) {
  api.post("/projects/:id/file-mutations/freeze-frame", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!isFreezeFrameRequest(body)) {
      return c.json({ error: "path, expectedVersion, target and playhead required" }, 400);
    }
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const absPath = pinWritableWithinProject(project.dir, body.path);
    if (!absPath) return c.json({ error: `forbidden path: ${body.path}` }, 403);
    const read = readExpected(absPath, body.expectedVersion);
    if ("error" in read) return c.json({ error: `${read.error}: ${body.path}` }, read.status);
    const before = read.content;
    const source = readFreezeSource(before, body.target, body.playhead);
    if (!source) return c.json({ error: "Move the playhead inside a video clip to freeze" }, 400);
    const still = await extractStill(project.dir, absPath, source, body.playhead, {
      extract,
      stillToken
    });
    if ("error" in still) return c.json({ error: still.error }, still.status);
    const { imageSrc, stillPath, imagePath } = still;
    const folded = applyFreezeFrameToHtml(before, {
      target: body.target,
      playhead: body.playhead,
      imageSrc
    });
    const failAndRemoveStill = (error, status) => {
      rmSync5(imagePath, { force: true });
      return c.json({ error }, status);
    };
    if (!folded) return failAndRemoveStill("Freeze target was not found in the file", 400);
    let written;
    try {
      written = writeFolded(project.dir, absPath, body.path, before, folded.html, {
        token: body.transactionToken ?? c.req.header("X-Hyperframes-Write-Token")
      });
    } catch (error) {
      rmSync5(imagePath, { force: true });
      throw error;
    }
    if ("error" in written) return failAndRemoveStill(written.error, written.status);
    const { version, writeToken, backupPath } = written;
    return c.json({
      ok: true,
      path: body.path,
      before,
      after: folded.html,
      version,
      writeToken,
      backupPath,
      freezeId: folded.freezeId,
      imageSrc,
      stillPath
    });
  });
}

// src/routes/loudness.ts
import { existsSync as existsSync5 } from "fs";
var defaultMeasure = (file, window) => measureAudio(requiredFfmpeg(), file, window);
var InvalidField = class extends Error {
};
function numberField(body, name, fallback, valid) {
  const raw = body[name];
  if (raw === void 0 || raw === null) return fallback;
  if (typeof raw === "number" && Number.isFinite(raw) && valid(raw)) return raw;
  throw new InvalidField(`${name} is out of range`);
}
function readNormalizeRequest(body) {
  const src = typeof body.src === "string" ? body.src.trim() : "";
  if (!src) throw new InvalidField("src is required");
  const duration = numberField(body, "duration", 0, (v) => v > 0);
  return {
    id: typeof body.id === "string" && body.id ? body.id : src,
    src,
    window: {
      mediaStart: numberField(body, "mediaStart", 0, (v) => v >= 0),
      duration: duration > 0 ? duration : null,
      playbackRate: numberField(body, "playbackRate", 1, (v) => v > 0)
    },
    volume: numberField(body, "volume", 1, (v) => v >= 0),
    targetLufs: numberField(body, "targetLufs", DEFAULT_TARGET_LUFS, (v) => v < 0)
  };
}
function parseNormalizeRequest(body) {
  try {
    return readNormalizeRequest(body);
  } catch (error) {
    if (error instanceof InvalidField) return error.message;
    throw error;
  }
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function registerLoudnessRoutes(api, adapter, measure = defaultMeasure) {
  api.post("/projects/:id/loudness/normalize", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const body = await c.req.json().catch(() => null);
    if (!isRecord(body)) return c.json({ error: "invalid body" }, 400);
    const request = parseNormalizeRequest(body);
    if (typeof request === "string") return c.json({ error: request }, 400);
    let file;
    try {
      file = resolveLocalAudioPath(project.dir, request.src);
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400);
    }
    if (!existsSync5(file)) return c.json({ error: "file not found" }, 404);
    try {
      const measurement = await measure(file, request.window);
      const plan = absoluteLoudnessPlan(
        { id: request.id, volume: request.volume, ...measurement },
        request.targetLufs
      );
      return c.json({ plan });
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 422);
    }
  });
}

// src/routes/peaks.ts
import { stat as stat4 } from "fs/promises";
import { join as join10, relative as relative5, resolve as resolve4 } from "path";

// src/helpers/peakMap.ts
import { spawn as spawn3 } from "child_process";
import { requireFfBinary as requireFfBinary3 } from "@hyperframes/parsers/ff-binaries";
var PEAK_BIN_SECONDS = 0.05;
var PEAK_SAMPLE_RATE = 48e3;
var PEAK_MAP_CACHE_VERSION = "peaks-v2";
function createPeakAccumulator(sampleRate = PEAK_SAMPLE_RATE, binSeconds = PEAK_BIN_SECONDS, channels = 2) {
  return {
    bins: [],
    frame: 0,
    carry: Buffer.alloc(0),
    framesPerBin: Math.max(1, Math.round(sampleRate * binSeconds)),
    channels: Math.max(1, channels)
  };
}
function framePeak(data, offset, channels) {
  let peak = 0;
  for (let ch = 0; ch < channels; ch++) {
    peak = Math.max(peak, Math.abs(data.readFloatLE(offset + ch * 4)));
  }
  return peak;
}
function accumulatePeaks(acc, chunk) {
  const data = acc.carry.length > 0 ? Buffer.concat([acc.carry, chunk]) : chunk;
  const frameBytes = 4 * acc.channels;
  const whole = data.length - data.length % frameBytes;
  for (let offset = 0; offset < whole; offset += frameBytes) {
    const peak = framePeak(data, offset, acc.channels);
    const bin = Math.floor(acc.frame / acc.framesPerBin);
    if (acc.bins.length <= bin) acc.bins.push(0);
    if (peak > (acc.bins[bin] ?? 0)) acc.bins[bin] = peak;
    acc.frame += 1;
  }
  acc.carry = Buffer.from(data.subarray(whole));
}
function finishPeaks(acc) {
  return acc.bins.map((peak) => Number(peak.toFixed(4)));
}
async function decodePeakMap(mediaPath, signal) {
  const track = await probeAudioTrack(mediaPath);
  if (!track || track.channels < 1) throw new Error("no audio stream");
  signal?.throwIfAborted();
  const { stream, channels } = track;
  const ffmpeg = requireFfBinary3("ffmpeg");
  return new Promise((resolvePromise, reject) => {
    const proc = spawn3(
      ffmpeg,
      [
        "-v",
        "error",
        ...mediaInputArgs(mediaPath),
        "-i",
        mediaPath,
        "-map",
        `0:a:${stream}`,
        "-vn",
        "-ar",
        String(PEAK_SAMPLE_RATE),
        "-f",
        "f32le",
        "pipe:1"
      ],
      { stdio: ["ignore", "pipe", "ignore"], windowsHide: true, signal }
    );
    const acc = createPeakAccumulator(PEAK_SAMPLE_RATE, PEAK_BIN_SECONDS, channels);
    proc.stdout?.on("data", (chunk) => accumulatePeaks(acc, chunk));
    proc.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffmpeg failed decoding audio (exit ${code})`));
        return;
      }
      if (acc.frame === 0) {
        reject(new Error("ffmpeg produced no audio samples"));
        return;
      }
      resolvePromise(finishPeaks(acc));
    });
    proc.on("error", reject);
  });
}
function buildPeakMapCacheKey(assetPath, fingerprint) {
  const name = assetPath.replace(/[/\\]/g, "_");
  return `${PEAK_MAP_CACHE_VERSION}_${name}_${fingerprint.size}-${Math.round(fingerprint.mtimeMs)}.json`;
}

// src/routes/peaks.ts
function registerPeakRoutes(api, adapter, decode = decodePeakMap) {
  api.get("/projects/:id/peaks/*", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const assetPath = requestSubPath(c.req.url, "projects/:id/peaks");
    if (assetPath === null) return c.json({ error: "file not found" }, 404);
    const mediaPath = resolve4(project.dir, assetPath);
    if (!await servesProjectPath(adapter, project.dir, mediaPath))
      return c.json({ error: "file not found" }, 404);
    const stats = await stat4(mediaPath).catch(() => void 0);
    if (!stats?.isFile()) return c.json({ error: "file not found" }, 404);
    const cacheDir = join10(project.dir, ".waveform-cache");
    const cachePath = join10(cacheDir, buildPeakMapCacheKey(relative5(project.dir, mediaPath), stats));
    const cached = await readCachedPeaks(project.dir, cachePath);
    if (cached) return c.json({ binSeconds: PEAK_BIN_SECONDS, bins: cached });
    let bins;
    try {
      bins = await decodeShared(cachePath, mediaPath, decode, c.req.raw.signal);
    } catch {
      return c.json({ error: "failed to decode audio" }, 500);
    }
    try {
      writeWaveformCache(cachePath, bins);
    } catch {
    }
    return c.json({ binSeconds: PEAK_BIN_SECONDS, bins });
  });
}

// src/routes/fonts.ts
import { closeSync as closeSync3, constants, fstatSync as fstatSync3, openSync as openSync3, readSync } from "fs";
import {
  collectFontFileEntries,
  fontDirectories,
  locateSystemFont,
  SYSTEM_FONT_SIZE_LIMIT
} from "@hyperframes/core/fonts/system-locator";
var MAX_FONT_RESULTS = 2e3;
var GOOGLE_FONTS_METADATA_URL = "https://fonts.google.com/metadata/fonts";
var GOOGLE_FONTS_FETCH_TIMEOUT_MS = 3e3;
var cachedFonts = null;
var cachedGoogleFonts = null;
var GOOGLE_FONT_FALLBACKS = [
  "Inter",
  "Roboto",
  "Open Sans",
  "Montserrat",
  "Poppins",
  "Lato",
  "Oswald",
  "Raleway",
  "Nunito",
  "Playfair Display",
  "Merriweather",
  "Source Sans 3",
  "Source Serif 4",
  "Source Code Pro",
  "DM Sans",
  "Space Grotesk",
  "Space Mono",
  "Bebas Neue",
  "Outfit",
  "JetBrains Mono"
];
function isRecord2(value) {
  return typeof value === "object" && value !== null;
}
function collectFontsFromDir(dir) {
  return collectFontFileEntries(dir).map((e) => e.family);
}
function listInstalledFontFamilies() {
  if (cachedFonts) return cachedFonts;
  const families = /* @__PURE__ */ new Set();
  for (const dir of fontDirectories()) {
    for (const family of collectFontsFromDir(dir)) {
      families.add(family);
      if (families.size >= MAX_FONT_RESULTS) break;
    }
    if (families.size >= MAX_FONT_RESULTS) break;
  }
  cachedFonts = Array.from(families).sort((a, b) => a.localeCompare(b));
  return cachedFonts;
}
function parseGoogleFontMetadata(value) {
  if (!isRecord2(value) || !Array.isArray(value.familyMetadataList)) return [];
  const families = [];
  for (const entry of value.familyMetadataList) {
    if (!isRecord2(entry) || typeof entry.family !== "string") continue;
    families.push(entry.family);
  }
  return families;
}
function stripGoogleJsonGuard(raw) {
  const prefix = ")]}'";
  if (!raw.startsWith(prefix)) return raw;
  let index = prefix.length;
  while (index < raw.length && (raw[index] === " " || raw[index] === "\n" || raw[index] === "\r" || raw[index] === "	" || raw[index] === "\f")) {
    index += 1;
  }
  return raw.slice(index);
}
async function listGoogleFontFamilies() {
  if (cachedGoogleFonts) return cachedGoogleFonts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOOGLE_FONTS_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(GOOGLE_FONTS_METADATA_URL, { signal: controller.signal });
    if (!response.ok) {
      cachedGoogleFonts = GOOGLE_FONT_FALLBACKS;
      return cachedGoogleFonts;
    }
    const raw = await response.text();
    const jsonText = stripGoogleJsonGuard(raw);
    const families = parseGoogleFontMetadata(JSON.parse(jsonText));
    cachedGoogleFonts = families.length > 0 ? families : GOOGLE_FONT_FALLBACKS;
  } catch {
    cachedGoogleFonts = GOOGLE_FONT_FALLBACKS;
  } finally {
    clearTimeout(timer);
  }
  return cachedGoogleFonts;
}
function registerFontRoutes(api) {
  api.get("/fonts", (c) => c.json({ fonts: listInstalledFontFamilies() }));
  api.get("/fonts/google", async (c) => c.json({ fonts: await listGoogleFontFamilies() }));
  api.get("/fonts/file", (c) => {
    const family = c.req.query("family");
    if (!family) return c.json({ error: "family parameter required" }, 400);
    const located = locateSystemFont(family);
    if (!located) return c.json({ error: "font not found" }, 404);
    let fd;
    try {
      fd = openSync3(located.path, constants.O_RDONLY | constants.O_NOFOLLOW);
    } catch {
      return c.json({ error: "font file not accessible" }, 404);
    }
    try {
      const stat5 = fstatSync3(fd);
      if (stat5.size > SYSTEM_FONT_SIZE_LIMIT) {
        return c.json({ error: "font file too large" }, 413);
      }
      const buffer = Buffer.alloc(stat5.size);
      readSync(fd, buffer, 0, stat5.size, 0);
      const mimeType = located.format === "otf" ? "font/otf" : located.format === "woff2" ? "font/woff2" : located.format === "woff" ? "font/woff" : located.format === "ttc" ? "font/collection" : "font/ttf";
      const fileName = `${family.replace(/[^a-zA-Z0-9 -]/g, "")}.${located.format}`;
      return new Response(buffer, {
        headers: {
          "Content-Type": mimeType,
          "Content-Disposition": `attachment; filename="${fileName}"`
        }
      });
    } catch {
      return c.json({ error: "failed to read font file" }, 500);
    } finally {
      closeSync3(fd);
    }
  });
}

// src/routes/registry.ts
function registerRegistryRoutes(api, adapter) {
  api.get("/registry/blocks", async (c) => {
    if (!adapter.listRegistryCatalog) {
      return c.json({ error: "Registry not available" }, 501);
    }
    const items = await adapter.listRegistryCatalog();
    return c.json(items);
  });
  api.post("/projects/:id/registry/install", async (c) => {
    if (!adapter.installRegistryBlock) {
      return c.json({ error: "Installing catalog items needs hyperframes preview" }, 501);
    }
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "Project not found" }, 404);
    if (folderGone(project.dir)) return projectDirMissing(c);
    const body = await c.req.json().catch(() => null);
    if (!body?.blockName) {
      return c.json({ error: "blockName is required" }, 400);
    }
    try {
      const result = await adapter.installRegistryBlock({ project, blockName: body.blockName });
      return c.json(result);
    } catch (err) {
      if (isProjectRootMissing(err) || folderGone(project.dir)) return projectDirMissing(c);
      const message = err instanceof Error ? err.message : "Install failed";
      return c.json({ error: message }, 500);
    }
  });
}

// src/routes/selection.ts
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function isStringRecord(value) {
  return isRecord3(value) && Object.values(value).every((v) => typeof v === "string");
}
function hasString(value, key) {
  return typeof value[key] === "string";
}
function hasRequiredStrings(value, keys) {
  return keys.every((key) => hasString(value, key));
}
function hasOptionalString(value, key) {
  return value[key] === void 0 || typeof value[key] === "string";
}
function hasOptionalNullableString(value, key) {
  return value[key] == null || typeof value[key] === "string";
}
function hasOptionalNumber(value, key) {
  return value[key] === void 0 || isFiniteNumber(value[key]);
}
function isBoundingBox(value) {
  return isRecord3(value) && ["x", "y", "width", "height"].every((key) => isFiniteNumber(value[key]));
}
function isTarget(value) {
  if (!isRecord3(value)) return false;
  return hasOptionalNullableString(value, "id") && hasOptionalString(value, "hfId") && hasOptionalString(value, "selector") && hasOptionalNumber(value, "selectorIndex");
}
function isTextField(value) {
  return isRecord3(value) && hasRequiredStrings(value, ["key", "label", "value", "tagName"]) && ["self", "child", "text-node"].includes(value.source);
}
function isTextFields(value) {
  return Array.isArray(value) && value.every(isTextField);
}
function isSelectionSnapshot(value) {
  if (!isRecord3(value)) return false;
  const checks = [
    value.schemaVersion === 1 && hasRequiredStrings(value, [
      "projectId",
      "compositionPath",
      "sourceFile",
      "label",
      "tagName",
      "thumbnailUrl"
    ]),
    isFiniteNumber(value.currentTime),
    isTarget(value.target),
    isBoundingBox(value.boundingBox),
    value.textContent === null || typeof value.textContent === "string",
    isStringRecord(value.dataAttributes),
    isStringRecord(value.inlineStyles),
    isStringRecord(value.computedStyles),
    isTextFields(value.textFields),
    isRecord3(value.capabilities)
  ];
  return checks.every(Boolean);
}
function registerSelectionRoutes(api, adapter) {
  const selections = /* @__PURE__ */ new Map();
  api.get("/projects/:id/selection", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const stored = selections.get(project.id);
    return c.json({
      selection: stored?.selection ?? null,
      updatedAt: stored?.updatedAt ?? null
    });
  });
  api.put("/projects/:id/selection", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    let body;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "invalid json" }, 400);
    }
    if (!isRecord3(body) || !("selection" in body)) {
      return c.json({ error: "missing selection" }, 400);
    }
    if (body.selection === null) {
      selections.delete(project.id);
      return c.json({ ok: true, selection: null, updatedAt: null });
    }
    if (!isSelectionSnapshot(body.selection)) {
      return c.json({ error: "invalid selection" }, 400);
    }
    const selection = { ...body.selection, projectId: project.id };
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    selections.set(project.id, { selection, updatedAt });
    return c.json({ ok: true, selection, updatedAt });
  });
}

// src/routes/recoveryDrafts.ts
import { createHash as createHash6 } from "crypto";
import { closeSync as closeSync4, constants as constants2, fstatSync as fstatSync4, openSync as openSync4, readFileSync as readFileSync9, rmSync as rmSync6 } from "fs";
import { join as join11 } from "path";
import { replaceFileAtomically as replaceFileAtomically5 } from "@hyperframes/core/atomic-file";
var ROUTE = "projects/:id/recovery-drafts";
var DRAFTS = join11(".hyperframes", "recovery");
var isText = (value) => typeof value === "string";
var isTextOrNull = (value) => value === null || isText(value);
function draftFields(body) {
  const { kind, studioContent, externalVersion, externalContent, failureMessage } = body ?? {};
  const message = kind === "failed" ? failureMessage : kind === "conflict" ? "" : null;
  const valid = [studioContent, message].every(isText) && [externalVersion, externalContent].every(isTextOrNull);
  return valid ? { kind, studioContent, externalVersion, externalContent, failureMessage } : null;
}
var MAX_DRAFT_BYTES = 96 * 1024 * 1024;
function readDraft(file) {
  let fd;
  try {
    fd = openSync4(
      file,
      constants2.O_RDONLY | (constants2.O_NOFOLLOW ?? 0) | (constants2.O_NONBLOCK ?? 0)
    );
  } catch {
    return null;
  }
  try {
    const stat5 = fstatSync4(fd);
    if (!stat5.isFile() || stat5.size > MAX_DRAFT_BYTES) return null;
    return JSON.parse(readFileSync9(fd, "utf-8"));
  } catch {
    return null;
  } finally {
    closeSync4(fd);
  }
}
async function draftTarget(c, adapter) {
  const project = await adapter.resolveProject(c.req.param("id") ?? "");
  if (!project) return c.json({ error: "not found" }, 404);
  const filePath = requestSubPath(c.req.url, ROUTE);
  if (!filePath || filePath.includes("\0")) return c.json({ error: "bad path" }, 400);
  const dir = join11(project.dir, DRAFTS);
  if (!isLinkFreeWithinProject(project.dir, dir)) return c.json({ error: "not a folder" }, 409);
  const file = join11(dir, `${createHash6("sha256").update(filePath).digest("hex")}.json`);
  return { projectId: project.id, projectDir: project.dir, filePath, dir, file };
}
function storedDraft({ projectId, filePath, file }) {
  const stored = readDraft(file);
  const fields = draftFields(stored);
  const at = stored?.createdAt;
  return fields && { ...fields, projectId, filePath, createdAt: typeof at === "number" ? at : 0 };
}
function registerRecoveryDraftRoutes(api, adapter) {
  const path = `/${ROUTE}/*`;
  api.get(path, async (c) => {
    const target = await draftTarget(c, adapter);
    return target instanceof Response ? target : c.json({ draft: storedDraft(target) });
  });
  api.delete(path, async (c) => {
    const target = await draftTarget(c, adapter);
    if (target instanceof Response) return target;
    rmSync6(target.file, { force: true });
    return c.json({ ok: true });
  });
  api.put(path, async (c) => {
    const target = await draftTarget(c, adapter);
    if (target instanceof Response) return target;
    const fields = draftFields(await c.req.json().catch(() => null));
    if (!fields) return c.json({ error: "invalid draft" }, 400);
    mkdirOwnedWithinProject(target.projectDir, target.dir);
    replaceFileAtomically5(target.file, JSON.stringify({ ...fields, createdAt: Date.now() }), 384);
    return c.json({ ok: true });
  });
}

// src/routes/media.ts
import { streamSSE as streamSSE2 } from "hono/streaming";
import { existsSync as existsSync6, statSync as statSync7 } from "fs";
import { basename as basename3, dirname as dirname6, extname, join as join12, posix } from "path";
var VIDEO_EXTENSIONS = /* @__PURE__ */ new Set([
  ".mp4",
  ".mov",
  ".webm",
  ".mkv",
  ".avi",
  ".m4v",
  ".mxf",
  ".mts",
  ".m2ts",
  ".ts"
]);
var IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([".jpg", ".jpeg", ".png", ".webp"]);
var VIDEO_OUTPUT_EXTENSIONS = /* @__PURE__ */ new Set([".webm", ".mov"]);
var QUALITIES = /* @__PURE__ */ new Set(["fast", "balanced", "best"]);
var DEVICES = /* @__PURE__ */ new Set(["auto", "cpu", "coreml", "cuda"]);
var MAX_CONCURRENT_METADATA_PROBES = 4;
function isVideoPath(path) {
  return VIDEO_EXTENSIONS.has(extname(path).toLowerCase());
}
function isImagePath(path) {
  return IMAGE_EXTENSIONS.has(extname(path).toLowerCase());
}
function containsNullByte(path) {
  return path.includes("\0");
}
function slugFileBase(path) {
  const name = basename3(path, extname(path)).replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return name || "media";
}
function uniqueAssetPath(projectDir, assetPath, taken) {
  const ext = extname(assetPath);
  const withoutExt = assetPath.slice(0, -ext.length);
  let candidate = assetPath;
  for (let index = 2; taken.has(candidate) || existsSync6(join12(projectDir, candidate)); index++) {
    candidate = `${withoutExt}-${index}${ext}`;
  }
  return candidate;
}
function defaultOutputPath(projectDir, inputPath, taken) {
  const ext = isImagePath(inputPath) ? ".png" : ".webm";
  return uniqueAssetPath(
    projectDir,
    `assets/cutouts/${slugFileBase(inputPath)}-cutout${ext}`,
    taken
  );
}
function defaultPlatePath(projectDir, inputPath, taken) {
  return uniqueAssetPath(projectDir, `assets/cutouts/${slugFileBase(inputPath)}-plate.webm`, taken);
}
function outputsInFlight(mediaJobs) {
  const running = [...mediaJobs.values()].filter((job) => job.status === "processing");
  return new Set(
    running.flatMap((job) => [job.outputAssetPath, job.backgroundOutputAssetPath ?? ""])
  );
}
function makeJobId(projectId, mediaJobs) {
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const safeProject = projectId.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const base = `${safeProject || "project"}_remove-bg_${stamp}`;
  if (!mediaJobs.has(base)) return base;
  for (let index = 2; ; index++) {
    const candidate = `${base}-${index}`;
    if (!mediaJobs.has(candidate)) return candidate;
  }
}
function normalizeQuality(value) {
  return QUALITIES.has(value ?? "") ? value : "balanced";
}
function normalizeDevice(value) {
  return DEVICES.has(value ?? "") ? value : "auto";
}
function registerMediaRoutes(api, adapter, options = {}) {
  const mediaJobs = /* @__PURE__ */ new Map();
  const TTL_MS = 3e5;
  const readMediaMetadata = options.probeMediaMetadata ?? probeMediaMetadata;
  const probes = new ThumbnailGenerationCoordinator(MAX_CONCURRENT_METADATA_PROBES);
  function cleanupFinishedJobs() {
    forgetJobsFinishedLongerThan(
      TTL_MS,
      mediaJobs,
      (job) => job.status === "complete" || job.status === "failed"
    );
  }
  api.get("/projects/:id/media/metadata", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const assetPath = requestedProjectPath(project.dir, c.req.query("path") ?? "");
    if (!assetPath) return c.json({ error: "path required" }, 400);
    if (containsNullByte(assetPath)) return c.json({ error: "forbidden" }, 403);
    if (/^(?:https?:|data:|blob:)/i.test(assetPath)) {
      return c.json({ error: "media metadata requires a project-local asset" }, 400);
    }
    const filePath = resolveWithinProject(project.dir, assetPath);
    if (!filePath) return c.json({ error: "forbidden" }, 403);
    const stat5 = statSync7(filePath, { throwIfNoEntry: false });
    if (!stat5) return c.json({ error: "media not found" }, 404);
    const key = JSON.stringify([filePath, stat5.dev, stat5.ino, stat5.size, stat5.mtimeMs]);
    const metadata = await probes.acquire(key, c.req.raw.signal, () => readMediaMetadata(filePath));
    return c.json({ path: assetPath, metadata });
  });
  api.post(
    "/projects/:id/media/remove-background",
    // fallow-ignore-next-line complexity
    async (c) => {
      cleanupFinishedJobs();
      if (!adapter.startBackgroundRemoval) {
        return c.json({ error: "background removal is not available in this Studio server" }, 501);
      }
      const project = await adapter.resolveProject(c.req.param("id"));
      if (!project) return c.json({ error: "not found" }, 404);
      const body = await c.req.json().catch(() => ({}));
      const inputAssetPath = body.inputPath ? requestedProjectPath(project.dir, body.inputPath) : "";
      if (!inputAssetPath) return c.json({ error: "inputPath required" }, 400);
      if (containsNullByte(inputAssetPath)) return c.json({ error: "forbidden" }, 403);
      if (/^(?:https?:|data:|blob:)/i.test(inputAssetPath)) {
        return c.json({ error: "background removal requires a project-local media asset" }, 400);
      }
      const inputPath = resolveWithinProject(project.dir, inputAssetPath);
      if (!inputPath) return c.json({ error: "forbidden" }, 403);
      if (!existsSync6(inputPath)) return c.json({ error: "input media not found" }, 404);
      const inputIsVideo = isVideoPath(inputAssetPath);
      const inputIsImage = isImagePath(inputAssetPath);
      if (!inputIsVideo && !inputIsImage) {
        return c.json({ error: "background removal supports video or image assets only" }, 400);
      }
      const requestedOutput = body.outputPath ? posix.normalize(requestedProjectPath(project.dir, body.outputPath)) : "";
      if (requestedOutput && containsNullByte(requestedOutput)) {
        return c.json({ error: "forbidden" }, 403);
      }
      if (requestedOutput && !resolveWritableWithinProject(project.dir, requestedOutput)) {
        return c.json({ error: "forbidden" }, 403);
      }
      const taken = outputsInFlight(mediaJobs);
      const outputAssetPath = requestedOutput ? uniqueAssetPath(project.dir, requestedOutput, taken) : defaultOutputPath(project.dir, inputAssetPath, taken);
      const outputPath = pinWritableWithinProject(project.dir, outputAssetPath);
      if (!outputPath) return c.json({ error: "forbidden" }, 403);
      if (inputIsVideo && !VIDEO_OUTPUT_EXTENSIONS.has(extname(outputAssetPath).toLowerCase())) {
        return c.json({ error: "video background removal output must be .webm or .mov" }, 400);
      }
      if (inputIsImage && extname(outputAssetPath).toLowerCase() !== ".png") {
        return c.json({ error: "image background removal output must be .png" }, 400);
      }
      let backgroundOutputAssetPath;
      let backgroundOutputPath;
      if (body.createBackgroundPlate) {
        if (!inputIsVideo) {
          return c.json({ error: "background plates are only supported for video inputs" }, 400);
        }
        taken.add(outputAssetPath);
        backgroundOutputAssetPath = defaultPlatePath(project.dir, inputAssetPath, taken);
        backgroundOutputPath = pinWritableWithinProject(project.dir, backgroundOutputAssetPath) ?? void 0;
        if (!backgroundOutputPath) {
          return c.json({ error: "forbidden" }, 403);
        }
      }
      mkdirWithinProject(project.dir, dirname6(outputPath));
      if (backgroundOutputPath) mkdirWithinProject(project.dir, dirname6(backgroundOutputPath));
      const jobId = makeJobId(project.id, mediaJobs);
      const state = adapter.startBackgroundRemoval({
        project,
        inputPath,
        inputAssetPath,
        outputPath,
        outputAssetPath,
        backgroundOutputPath,
        backgroundOutputAssetPath,
        quality: normalizeQuality(body.quality),
        device: normalizeDevice(body.device),
        jobId
      });
      mediaJobs.set(jobId, state);
      return c.json({
        jobId,
        status: state.status,
        outputPath: outputAssetPath,
        backgroundOutputPath: backgroundOutputAssetPath
      });
    }
  );
  api.get("/media-jobs/:jobId/progress", (c) => {
    cleanupFinishedJobs();
    const { jobId } = c.req.param();
    const job = mediaJobs.get(jobId);
    if (!job) return c.json({ error: "not found" }, 404);
    return streamSSE2(c, async (stream) => {
      while (true) {
        const current = mediaJobs.get(jobId);
        if (!current) break;
        await stream.writeSSE({
          event: "progress",
          data: JSON.stringify({
            id: current.id,
            status: current.status,
            progress: current.progress,
            stage: current.stage,
            outputPath: current.outputAssetPath,
            backgroundOutputPath: current.backgroundOutputAssetPath,
            error: current.error,
            provider: current.provider,
            framesProcessed: current.framesProcessed,
            durationSeconds: current.durationSeconds,
            avgMsPerFrame: current.avgMsPerFrame
          })
        });
        if (current.status === "complete" || current.status === "failed") break;
        await stream.sleep(500);
      }
    });
  });
}

// src/routes/globalAssets.ts
import { existsSync as existsSync7, readFileSync as readFileSync10 } from "fs";
import { homedir } from "os";
import { join as join13 } from "path";
function readGlobalAssets(home = homedir()) {
  const manifestPath = join13(home, ".media", "manifest.jsonl");
  if (!existsSync7(manifestPath)) return [];
  const out = [];
  for (const line of readFileSync10(manifestPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const rec = JSON.parse(line);
      if (rec && rec.reusable) out.push(rec);
    } catch {
    }
  }
  return out;
}
function toPublicAsset(r) {
  return { id: r.id, type: r.type, description: r.description, sha: r.sha, entity: r.entity };
}
function registerGlobalAssetRoutes(api) {
  api.get("/assets/global", (c) => c.json({ assets: readGlobalAssets().map(toPublicAsset) }));
}

// src/routes/history.ts
var YOU = { kind: "person", name: "You" };
async function historyOf(adapter, c) {
  const project = await adapter.resolveProject(c.req.param("id") ?? "");
  return project ? await adapter.history?.(project) ?? null : null;
}
async function bodyOf(c) {
  const body = await c.req.json().catch(() => null);
  return body && typeof body === "object" ? body : {};
}
var text = (value) => typeof value === "string" && value ? value : null;
function writing(c) {
  const header = c.req.header("X-Hyperframes-Write-Token");
  return header ? { writeToken: createWriteToken(header) } : {};
}
function whoOf(body) {
  const who = body.who;
  const name = text(who?.name);
  return who?.kind === "agent" && name ? { kind: "agent", name } : YOU;
}
function idleOf(body) {
  const idleMs = body.idleMs;
  return typeof idleMs === "number" && idleMs > 0 ? Math.min(idleMs, MAX_WINDOW_IDLE_MS) : void 0;
}
function versionsOf(value) {
  if (!value || typeof value !== "object") return void 0;
  const pairs = Object.entries(value).filter(
    (pair) => typeof pair[1] === "string"
  );
  return pairs.length ? Object.fromEntries(pairs) : void 0;
}
function targetsOf(value) {
  if (!Array.isArray(value)) return void 0;
  const targets = value.flatMap((item) => targetOf2(item) ?? []);
  return targets.length ? targets : void 0;
}
function targetOf2(item) {
  if (!item || typeof item !== "object") return null;
  const fields = item;
  if (typeof fields.file !== "string") return null;
  const target = { file: fields.file, ...identityOf(fields) };
  if (!target.id && !target.hfId && !target.selector) return null;
  const name = nameOf(fields.name);
  if (name) target.name = name;
  if (isSelectorIndex(fields.selectorIndex)) target.selectorIndex = fields.selectorIndex;
  return target;
}
function identityOf(fields) {
  const identity = {};
  for (const key of ["id", "hfId", "selector"]) {
    const field = fields[key];
    if (typeof field === "string" && field) identity[key] = field;
  }
  return identity;
}
var MAX_TARGET_NAME = 200;
function nameOf(value) {
  if (typeof value !== "string") return void 0;
  return value.trim().slice(0, MAX_TARGET_NAME) || void 0;
}
var isSelectorIndex = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
function nextStep(history, direction) {
  const target = history.next(direction, YOU);
  if (!target) return null;
  const paths = stepPaths(target);
  return { id: target.id, label: target.label, endedAt: target.endedAt, paths };
}
var LOOPBACK = /* @__PURE__ */ new Set(["127.0.0.1", "localhost", "[::1]"]);
var FORWARD_DEADLINE_MS = 5e3;
function ownerRoute(c, error) {
  if (!(error instanceof HistoryBusyError) || !error.url || !URL.canParse(error.url)) return null;
  const owner = new URL(error.url);
  if (owner.protocol !== "http:" || !LOOPBACK.has(owner.hostname)) return null;
  const rest = c.req.path.replace(/^.*?\/projects\/[^/]+\/history/, "");
  return `${owner.href.replace(/\/$/, "")}${rest}${new URL(c.req.url).search}`;
}
async function forward(c, target) {
  const token = c.req.header("X-Hyperframes-Write-Token");
  const reads = c.req.method === "GET" || c.req.method === "HEAD";
  const reply = await fetch(target, {
    method: c.req.method,
    headers: {
      "content-type": c.req.header("content-type") ?? "application/json",
      ...token && { "X-Hyperframes-Write-Token": token }
    },
    ...!reads && { body: await c.req.arrayBuffer() },
    signal: AbortSignal.timeout(FORWARD_DEADLINE_MS)
  });
  const type = reply.headers.get("content-type") ?? "application/json";
  return new Response(await reply.arrayBuffer(), {
    status: reply.status,
    headers: { "content-type": type }
  });
}
async function withHistory(adapter, c, task) {
  try {
    const history = await historyOf(adapter, c);
    if (!history) return c.json({ error: "This project has no history here." }, 404);
    const result = await task(history, await bodyOf(c));
    return result instanceof Response ? result : c.json(result ?? null);
  } catch (error) {
    const target = ownerRoute(c, error);
    const forwarded = target && await forward(c, target).catch(() => null);
    return forwarded || c.json({ error: error instanceof Error ? error.message : String(error) }, 409);
  }
}
function registerHistoryRoutes(api, adapter) {
  const windows = /* @__PURE__ */ new Map();
  const base = "/projects/:id/history";
  api.get(
    base,
    (c) => withHistory(adapter, c, (history) => {
      const entries = history.list();
      return { entries, back: nextStep(history, "back"), forward: nextStep(history, "forward") };
    })
  );
  api.post(
    `${base}/checkpoint`,
    (c) => withHistory(adapter, c, async (history) => {
      await history.checkpoint();
      return { ok: true };
    })
  );
  api.post(
    `${base}/step`,
    (c) => withHistory(
      adapter,
      c,
      (history, body) => history.step(body.direction === "forward" ? "forward" : "back", YOU, writing(c))
    )
  );
  api.post(
    `${base}/undo`,
    (c) => withHistory(adapter, c, (history, body) => {
      const mode = UNDO_MODES.find((known) => known === body.mode);
      return history.undo(text(body.entryId) ?? "", { who: whoOf(body), mode, ...writing(c) });
    })
  );
  api.post(
    `${base}/restore`,
    (c) => withHistory(
      adapter,
      c,
      (history, body) => history.restore(text(body.point) ?? "", whoOf(body), writing(c))
    )
  );
  api.get(
    `${base}/peek/:point`,
    (c) => withHistory(adapter, c, (history) => ({ files: history.peek(c.req.param("point")) }))
  );
  api.post(
    `${base}/pin`,
    (c) => withHistory(adapter, c, (history, body) => {
      history.pin(text(body.entryId) ?? "", body.pinned === true);
      return { ok: true };
    })
  );
  api.get(
    `${base}/blob/:hash`,
    (c) => withHistory(adapter, c, async (history) => {
      const hash = c.req.param("hash") ?? "";
      const bytes = /^[0-9a-f]{64}$/.test(hash) ? await history.readBlob(hash).catch(() => null) : null;
      return bytes ? c.body(new Uint8Array(bytes)) : c.json({ error: "That file is not kept in this project's history." }, 404);
    })
  );
  api.post(
    `${base}/claim`,
    (c) => withHistory(adapter, c, async (history, body) => {
      const paths = Array.isArray(body.paths) ? body.paths.filter((path) => text(path)) : [];
      const coalesceKey = text(body.coalesceKey) ?? void 0;
      const overwrote = versionsOf(body.overwrote);
      const targets = targetsOf(body.targets);
      const claimed = await history.claim(YOU, text(body.label) ?? "Edited in Studio", paths, {
        ...coalesceKey && { coalesceKey, idleMs: idleOf(body) ?? Infinity },
        ...overwrote && { overwrote },
        ...targets && { targets }
      });
      return { claimed };
    })
  );
  api.post(
    `${base}/window`,
    (c) => withHistory(adapter, c, async (history, body) => {
      const idleMs = idleOf(body);
      const window = await history.beginWindow(
        whoOf(body),
        text(body.label) ?? "Edited in Studio",
        {
          ...idleMs ? { idleMs } : {},
          ...body.exclusive === true && { exclusive: true }
        }
      );
      windows.set(window.id, { history, window });
      return { windowId: window.id, startedAt: window.startedAt };
    })
  );
  api.post(
    `${base}/window/:windowId/close`,
    (c) => withHistory(adapter, c, async (history) => {
      const id = c.req.param("windowId") ?? "";
      const held = windows.get(id);
      if (held?.history !== history) throw new Error("That window is not open in this project.");
      windows.delete(id);
      return { entry: await held.window.close() };
    })
  );
}

// src/helpers/serviceWorkerScripts.ts
import { serviceWorkerScriptFetch } from "@hyperframes/core/studio-preview-mark";
async function refuseServiceWorkerScripts(c, next) {
  const headers = {
    serviceWorker: c.req.header("service-worker"),
    fetchDest: c.req.header("sec-fetch-dest")
  };
  if (serviceWorkerScriptFetch(headers)) return c.text("Forbidden", 403);
  await next();
}

// src/helpers/opaqueFrameLoads.ts
import { createHmac, randomBytes as randomBytes2, timingSafeEqual } from "crypto";
import { insertBeforeCloseTag as insertBeforeCloseTag2 } from "@hyperframes/core/compiler";

// src/helpers/captureLoads.ts
import { PREVIEW_PROXY_PRIORITY_HEADER, PREVIEW_PROXY_PROGRESS_HEADER } from "@hyperframes/core";
var GRANTED_TYPES = /* @__PURE__ */ new Set(["Font", "Script", "Stylesheet", "Image", "Media", "Fetch", "XHR"]);
var PROXY_PARAM = "hf-proxy";
var VIDEO_FILE = /\.(mp4|webm|mov|mkv|avi|m4v|mxf|mts|m2ts)$/i;
var isProxyWait = (url) => url.searchParams.has(PROXY_PARAM) && VIDEO_FILE.test(url.pathname);
var PROXY_WAIT_ALLOWED_HEADERS = `Range, ${PREVIEW_PROXY_PRIORITY_HEADER}`;
var PREVIEW_EXPOSED_HEADERS = `Retry-After, ${PREVIEW_PROXY_PROGRESS_HEADER}, Content-Range`;
function capturePreviewPrefix(captureUrl) {
  let url;
  try {
    url = new URL(captureUrl);
  } catch {
    return null;
  }
  const path = /^\/api\/projects\/[^/]+\/preview(?=\/|$)/.exec(url.pathname)?.[0];
  return path ? `${url.origin}${path}/` : null;
}
var decodedSegment = (segment) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return ".";
  }
};
var isDotPath = (url, prefix) => {
  const rest = url.pathname.slice(new URL(prefix).pathname.length);
  return [
    ...rest.split("/").map(decodedSegment),
    ...decodeWellFormedEscapes(rest).split(/[\\/]/)
  ].some((segment) => segment.startsWith("."));
};
function captureLoadGrant(load, captureUrl) {
  const prefix = capturePreviewPrefix(captureUrl);
  if (!prefix || !load.url.startsWith(prefix)) return null;
  const url = new URL(load.url);
  if (isDotPath(url, prefix) || !GRANTED_TYPES.has(load.resourceType)) return null;
  const proxyWait = (load.resourceType === "XHR" || load.resourceType === "Fetch") && isProxyWait(url);
  if (load.method === "OPTIONS") return proxyWait ? "preflight" : null;
  return load.method === "GET" ? "read" : null;
}
var OPAQUE_CALLER = [
  { name: "Access-Control-Allow-Origin", value: "null" },
  { name: "X-Content-Type-Options", value: "nosniff" },
  {
    name: "Access-Control-Expose-Headers",
    value: PREVIEW_EXPOSED_HEADERS
  }
];
var PREFLIGHT_ANSWER = [
  { name: "Access-Control-Allow-Origin", value: "null" },
  { name: "Access-Control-Allow-Methods", value: "GET" },
  { name: "Access-Control-Allow-Headers", value: PROXY_WAIT_ALLOWED_HEADERS }
];
async function grantCaptureLoads(cdp, captureUrl) {
  const prefix = capturePreviewPrefix(captureUrl);
  if (!prefix) return;
  cdp.on("Fetch.requestPaused", (event) => {
    const { requestId } = event;
    const headers = event.responseHeaders ?? [];
    const status = event.responseStatusCode;
    const grant = captureLoadGrant(
      { url: event.request.url, method: event.request.method, resourceType: event.resourceType },
      captureUrl
    );
    const answered = status !== void 0 && !headers.some((header) => header.name.toLowerCase() === "access-control-allow-origin");
    const sent = grant === "preflight" ? cdp.send("Fetch.fulfillRequest", {
      requestId,
      responseCode: 204,
      responseHeaders: PREFLIGHT_ANSWER
    }) : grant && answered ? cdp.send("Fetch.continueResponse", {
      requestId,
      responseCode: status,
      responseHeaders: [...headers, ...OPAQUE_CALLER]
    }) : cdp.send("Fetch.continueRequest", { requestId });
    void sent.catch(() => void 0);
  });
  await cdp.send("Fetch.enable", {
    patterns: [...GRANTED_TYPES].map((resourceType) => ({
      urlPattern: `${prefix}*`,
      resourceType,
      requestStage: "Response"
    }))
  });
}

// src/helpers/opaqueFrameLoads.ts
var ANY_FILE_THE_PREVIEW_SERVES = /./;
var GRANTED_TYPES2 = /* @__PURE__ */ new Map([
  ["font", /^font\//],
  ["script", /^text\/javascript\b/],
  ["image", /^image\//],
  ["video", /^video\//],
  ["audio", /^audio\//],
  ["empty", ANY_FILE_THE_PREVIEW_SERVES]
]);
var TOKEN_SEGMENT = /^~([\w-]{43})$/;
function opaqueFrameLoadGranted(load) {
  const type = load.origin === "null" ? GRANTED_TYPES2.get(load.dest ?? "") : void 0;
  if (!type?.test(getMimeType(load.pathname))) return false;
  const keepsStoredContentType = load.status === 304;
  return keepsStoredContentType || type.test(load.contentType ?? "");
}
function createFrameTokens() {
  const secret = randomBytes2(32);
  const tokenFor = (projectId) => createHmac("sha256", secret).update(projectId).digest("base64url");
  const matches = (projectId, token) => timingSafeEqual(Buffer.from(token), Buffer.from(tokenFor(projectId)));
  return { tokenFor, matches };
}
var previewBase = (projectId) => `/api/projects/${encodeURIComponent(projectId)}/preview/`;
function tokenPathHeaders(c, res, pathname) {
  const headers = new Headers(res.headers);
  headers.set("Referrer-Policy", "no-referrer");
  const granted = opaqueFrameLoadGranted({
    origin: c.req.header("origin"),
    dest: c.req.header("sec-fetch-dest"),
    pathname,
    status: res.status,
    contentType: headers.get("content-type")
  });
  if (granted) {
    headers.set("Access-Control-Allow-Origin", "null");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Access-Control-Expose-Headers", PREVIEW_EXPOSED_HEADERS);
    headers.append("Vary", "Origin");
  }
  return headers;
}
var answersProxyPreflight = (c, url) => c.req.method === "OPTIONS" && c.req.header("origin") === "null" && c.req.header("access-control-request-method") === "GET" && isProxyWait(url);
var PROXY_PREFLIGHT_ANSWER = {
  "Access-Control-Allow-Origin": "null",
  "Access-Control-Allow-Methods": "GET",
  "Access-Control-Allow-Headers": PROXY_WAIT_ALLOWED_HEADERS,
  Vary: "Origin"
};
function withSeekReapplyArmedForAnyEdit(html) {
  const tag = `<script>${createSealedPreviewSeekReapplyScript()}
//# sourceURL=hyperframes://position-seek-reapply</script>`;
  return insertBeforeCloseTag2(html, "body", tag) ?? `${html}${tag}`;
}
async function underToken(res, headers, projectId, token) {
  if (res.status !== 200 || !headers.get("content-type")?.startsWith("text/html"))
    return new Response(res.body, { status: res.status, headers });
  const base = previewBase(projectId);
  headers.delete("content-length");
  const rebased = (await res.text()).replaceAll(base, `${base}~${token}/`);
  const html = withSeekReapplyArmedForAnyEdit(rebased);
  return new Response(html, { status: res.status, headers });
}
function relativeTokenPath(url, token) {
  const rest = url.pathname.split("/").slice(4);
  if (rest.length === 0) return `preview/~${token}${url.search}`;
  return `${"../".repeat(rest.length - 1)}~${token}/${rest.join("/")}${url.search}`;
}
function relativePlainPath(segments, search) {
  const rest = segments.slice(5);
  if (rest.length === 0) return `../preview${search}`;
  return `${"../".repeat(rest.length)}${rest.join("/")}${search}`;
}
var tabOutlivedItsToken = (c) => c.req.method === "GET" && c.req.header("sec-fetch-site") === "none";
var frameTokenLoads = /* @__PURE__ */ new WeakSet();
var loadedThroughFrameToken = (request) => frameTokenLoads.has(request);
function serveTokenPreviewPaths(api, tokens, resolveProjectId) {
  return async (c, next) => {
    const url = new URL(c.req.url);
    const segments = url.pathname.split("/");
    const token = TOKEN_SEGMENT.exec(segments[4] ?? "")?.[1];
    if (!token) return next();
    const projectId = await resolveProjectId(c.req.param("id") ?? "");
    if (!projectId || !tokens.matches(projectId, token)) {
      if (!tabOutlivedItsToken(c)) return c.text("not found", 404);
      c.header("Vary", "Sec-Fetch-Site");
      c.header("Cache-Control", "no-store");
      return c.redirect(relativePlainPath(segments, url.search), 302);
    }
    segments.splice(4, 1);
    url.pathname = segments.join("/");
    if (answersProxyPreflight(c, url))
      return new Response(null, { status: 204, headers: PROXY_PREFLIGHT_ANSWER });
    const req = new Request(url, { method: c.req.method, headers: c.req.raw.headers });
    frameTokenLoads.add(req);
    const res = await fetchAgain(api, req);
    return underToken(res, tokenPathHeaders(c, res, url.pathname), projectId, token);
  };
}

// src/createStudioApi.ts
var answerRefusedFrameWithPage = (runtimeUrl) => async (c, next) => {
  await next();
  if (c.req.header("sec-fetch-dest") !== "iframe" || c.res.status < 400) return;
  const headers = new Headers(c.res.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.delete("content-length");
  const retryAfterS = retryAfterSeconds(c.res.headers.get("retry-after"));
  c.res = new Response(previewErrorPage(c.res.status, runtimeUrl, retryAfterS), {
    status: c.res.status,
    headers
  });
};
var siteHeaders = (c) => ({
  fetchSite: c.req.header("sec-fetch-site"),
  host: c.req.header("host") ?? urlHost(c.req.url),
  referer: c.req.header("referer")
});
var fromAnotherSite = (c) => requestFromAnotherSite(siteHeaders(c));
var documentForAnotherSite = (c) => documentFromAnotherSite(siteHeaders(c));
var isThumbnailCapture = (c) => c.req.query(PREVIEW_CAPTURE_PARAM) !== void 0;
async function markPreviewForAnotherSite(c) {
  if (c.res.status !== 200 || !c.res.headers.get("content-type")?.startsWith("text/html")) return;
  const headers = new Headers(c.res.headers);
  headers.delete("content-length");
  headers.delete("etag");
  const marked = markForAnotherSite(await c.res.text());
  c.res = void 0;
  c.res = new Response(marked, { status: 200, headers });
}
function withoutValidators(request) {
  const headers = new Headers(request.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  return new Request(request, { headers });
}
function previewAsker(c, { captures, directOpens }) {
  const capture = captures && isThumbnailCapture(c);
  const openedDirectly = directOpens && !capture && c.req.header("sec-fetch-site") === "none";
  return { capture, openedDirectly, anotherSite: documentForAnotherSite(c) || openedDirectly };
}
var loadsAsPage = (c) => {
  const dest = c.req.header("sec-fetch-dest");
  return dest === void 0 || PAGE_DESTS.has(dest);
};
var sandboxPreviewForAnotherSiteOrCapture = (sandboxing) => async (c, next) => {
  const asker = previewAsker(c, sandboxing);
  if (asker.anotherSite && loadsAsPage(c)) c.req.raw = withoutValidators(c.req.raw);
  await next();
  c.header("Vary", "Sec-Fetch-Site, Referer", { append: true });
  if (asker.anotherSite || asker.capture)
    c.header("Content-Security-Policy", "sandbox allow-scripts");
  if (asker.openedDirectly) c.header("X-Content-Type-Options", "nosniff");
  if (asker.anotherSite) await markPreviewForAnotherSite(c);
};
var sendSandboxedPagesWhereTheirLoadsAreGranted = (sandboxing, tokenFor) => async (c, next) => {
  const navigates = PAGE_DESTS.has(c.req.header("sec-fetch-dest") ?? "");
  if (c.req.method !== "GET" || loadedThroughFrameToken(c.req.raw) || !navigates) return next();
  if (!previewAsker(c, sandboxing).anotherSite) return next();
  const token = await tokenFor(c.req.param("id") ?? "");
  if (!token) return next();
  c.header("Vary", "Sec-Fetch-Site, Referer");
  c.header("Cache-Control", "no-store");
  return c.redirect(relativeTokenPath(new URL(c.req.url), token), 302);
};
async function refusePlainFileLoadsForAnotherSite(c, next) {
  const fromAnotherSite2 = fileLoadFromAnotherSite({
    ...siteHeaders(c),
    fetchDest: c.req.header("sec-fetch-dest")
  });
  if (!fromAnotherSite2 || loadedThroughFrameToken(c.req.raw)) return next();
  return c.json(
    { error: "forbidden: preview file requested by another site", why: "another_site" },
    403
  );
}
async function refuseProxyWorkForAnotherSite(c, next) {
  const proxyWork = c.req.query(PREVIEW_PROXY_PARAM) !== void 0;
  if (proxyWork && proxyWorkFromAnotherSite(siteHeaders(c)) && !loadedThroughFrameToken(c.req.raw))
    return c.text("forbidden: media proxy requested by another site", 403);
  return next();
}
var refuseForAnotherSite = (what) => async (c, next) => {
  if (fromAnotherSite(c))
    return c.json(
      { error: `forbidden: ${what} requested by another site`, why: "another_site" },
      403
    );
  return next();
};
function urlHost(url) {
  try {
    return new URL(url).host || void 0;
  } catch {
    return void 0;
  }
}
function urlScheme(url) {
  try {
    return new URL(url).protocol.replace(/:$/, "") || void 0;
  } catch {
    return void 0;
  }
}
var REFUSAL_WHYS = /* @__PURE__ */ new Set([
  "nul",
  "outside_project",
  "protected_path",
  "another_site",
  "cross_origin_write"
]);
var ENDPOINT_ASKED_FOR = -1;
var reportRefusals = (onRefusal) => async (c, next) => {
  const fetchedAgain = isFetchedAgain(c.req.raw);
  await next();
  if (c.res.status !== 403 || fetchedAgain) return;
  const body = await c.res.clone().json().catch(() => null);
  const why = body && typeof body === "object" ? body.why : void 0;
  try {
    onRefusal({
      route: routePath(c, ENDPOINT_ASKED_FOR),
      why: typeof why === "string" && REFUSAL_WHYS.has(why) ? why : "other"
    });
  } catch {
    return;
  }
};
function createStudioApi(adapter, options = {}) {
  const api = new Hono();
  if (adapter.onRefusal) api.use(reportRefusals(adapter.onRefusal));
  api.use(refuseServiceWorkerScripts);
  const sandboxThumbnailCaptures = options.sandboxThumbnailCaptures ?? false;
  const sandboxDirectOpens = options.sandboxDirectOpens ?? false;
  const frameTokens = createFrameTokens();
  const resolveProjectId = (id) => Promise.resolve().then(() => adapter.resolveProject(id)).then(
    (project) => project?.id,
    () => void 0
  );
  api.use("/projects/:id/preview/*", serveTokenPreviewPaths(api, frameTokens, resolveProjectId));
  const sandboxing = { captures: sandboxThumbnailCaptures, directOpens: sandboxDirectOpens };
  const tokenForProject = async (id) => {
    const projectId = await resolveProjectId(id);
    return projectId === void 0 ? void 0 : frameTokens.tokenFor(projectId);
  };
  api.use("/projects/:id/preview/*", refuseProxyWorkForAnotherSite);
  api.use(
    "/projects/:id/preview/*",
    sendSandboxedPagesWhereTheirLoadsAreGranted(sandboxing, tokenForProject)
  );
  api.use("/projects/:id/preview/*", sandboxPreviewForAnotherSiteOrCapture(sandboxing));
  if (options.refuseOtherSitesPlainFileLoads)
    api.use("/projects/:id/preview/*", refusePlainFileLoadsForAnotherSite);
  api.get("/projects/:id/frame-token", async (c) => {
    if (fromAnotherSite(c))
      return c.json({ error: "forbidden: requested by another site", why: "another_site" }, 403);
    const projectId = await resolveProjectId(c.req.param("id"));
    if (!projectId) return c.json({ error: "not found" }, 404);
    return c.json({ token: frameTokens.tokenFor(projectId) }, 200, { "Cache-Control": "no-store" });
  });
  api.use("/projects/:id/preview-ticket", refuseForAnotherSite("preview ticket"));
  api.use("/projects/:id/thumbnail/*", refuseForAnotherSite("thumbnail"));
  api.use("/projects/:id/waveform/*", refuseForAnotherSite("waveform"));
  api.use("/projects/:id/peaks/*", refuseForAnotherSite("peaks"));
  api.use("/projects/:id/pcm/*", refuseForAnotherSite("pcm"));
  api.use("/projects/:id/image-thumbnail/*", refuseForAnotherSite("image thumbnail"));
  api.use("/projects/:id/media/metadata", refuseForAnotherSite("media metadata"));
  api.use("/projects/:id/lint", refuseForAnotherSite("lint"));
  api.use(async function rejectCrossOriginWrites(c, next) {
    if (c.req.method === "GET" || c.req.method === "HEAD" || c.req.method === "OPTIONS") {
      return next();
    }
    const allowed = sameOriginPost({
      host: c.req.header("host") ?? urlHost(c.req.url),
      origin: c.req.header("origin"),
      fetchSite: c.req.header("sec-fetch-site"),
      proto: urlScheme(c.req.url),
      forwardedProto: c.req.header("x-forwarded-proto"),
      forwardedHost: c.req.header("x-forwarded-host"),
      allowedHosts: options.allowedHosts
    });
    if (!allowed) {
      const refusedHost = requestHost({
        host: c.req.header("host") ?? urlHost(c.req.url),
        forwardedHost: c.req.header("x-forwarded-host")
      }) ?? "unknown host";
      return c.json(
        {
          error: `forbidden: writes from host "${refusedHost}" are not allowed. Set ${PREVIEW_ALLOWED_HOSTS_ENV}=${refusedHost} to allow it (comma separated for several hosts).`,
          why: "cross_origin_write"
        },
        403
      );
    }
    return next();
  });
  api.use("/projects/:id/preview/*", answerRefusedFrameWithPage(adapter.runtimeUrl));
  api.use("/projects/:id/preview", answerRefusedFrameWithPage(adapter.runtimeUrl));
  api.use(async function answerProjectDirMissingAfterErrorHandlers(c, next) {
    const hostHeaders = new Headers(c.res.headers);
    await next();
    if (isProjectRootMissing(c.error)) replaceWithProjectDirMissing(c, hostHeaders);
  });
  api.use("/projects/:id/*", async function answerProjectDirMissingForVanishedFolder(c, next) {
    const hostHeaders = new Headers(c.res.headers);
    const dirBeforeRoute = await Promise.resolve().then(() => adapter.resolveProject(c.req.param("id"))).then(
      (project) => project?.dir,
      () => void 0
    );
    await next();
    if (c.res.status >= 403 && dirBeforeRoute && await folderGoneOff(dirBeforeRoute))
      replaceWithProjectDirMissing(c, hostHeaders);
  });
  api.use("/projects/:id/*", async function forgetSignatureAfterWrite(c, next) {
    await next();
    if (c.req.method === "GET" || c.req.method === "HEAD") return;
    const project = await Promise.resolve().then(() => adapter.resolveProject(c.req.param("id"))).catch(() => null);
    if (project) adapter.invalidateProjectSignature?.(project.dir);
  });
  api.use("/projects/:id/*", async function openHistorySoNoWriteBecomesItsBaseline(c, next) {
    if (c.req.method !== "GET" && c.req.method !== "HEAD" && adapter.history) {
      await Promise.resolve().then(() => adapter.resolveProject(c.req.param("id"))).then((project) => project && adapter.history?.(project)).catch(() => null);
    }
    await next();
  });
  registerProjectRoutes(api, adapter);
  registerFileRoutes(api, adapter);
  registerPreviewRoutes(api, adapter, {
    sandboxThumbnailCaptures,
    subCompositionDeadlineMs: options.subCompositionDeadlineMs
  });
  registerLintRoutes(api, adapter);
  registerRenderRoutes(api, adapter);
  registerThumbnailRoutes(
    api,
    adapter,
    sandboxThumbnailCaptures ? frameTokens.tokenFor : void 0
  );
  registerImageThumbnailRoutes(api, adapter);
  registerSelectionRoutes(api, adapter);
  registerRecoveryDraftRoutes(api, adapter);
  registerMediaRoutes(api, adapter);
  registerWaveformRoutes(api, adapter);
  registerFreezeFrameRoutes(api, adapter);
  registerLoudnessRoutes(api, adapter);
  registerPeakRoutes(api, adapter);
  registerFontRoutes(api);
  registerRegistryRoutes(api, adapter);
  registerGlobalAssetRoutes(api);
  registerHistoryRoutes(api, adapter);
  return api;
}

// src/helpers/inertRefusal.ts
var INERT_REFUSAL_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "sandbox; default-src 'none'; frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store"
};
function inertRefusal(status, fixedMessage) {
  return new Response(`${fixedMessage}
`, { status, headers: INERT_REFUSAL_HEADERS });
}
var OAUTH_RETURN_PARAMS = ["code", "state"];
function carriesOAuthReturn(urlOrRequestTarget) {
  const params = new URL(urlOrRequestTarget, "http://loopback").searchParams;
  return OAUTH_RETURN_PARAMS.some((name) => params.has(name));
}
function refuseOAuthReturn() {
  return inertRefusal(400, "This HyperFrames preview server does not accept sign-in returns.");
}

// src/helpers/duplicateElement.ts
import { sameInstant } from "@hyperframes/core/clip-facts";
import { ensureHfIds as ensureHfIds3 } from "@hyperframes/parsers/hf-ids";
function duplicateElementInHtml(source, target, newId, at, fallbackDuration = 0) {
  const { document, wrappedFragment } = parseSourceDocument(source);
  const element = findTargetElement(document, target);
  if (!element || !element.parentElement) return { html: source, matched: false, newId: null };
  const duration = element.hasAttribute("data-duration") ? numericAttribute(element, "data-duration") : fallbackDuration;
  const start = numericAttribute(element, "data-start");
  const track = numericAttribute(element, "data-track-index") ?? 0;
  if (duration === null || start === null) {
    return { html: source, matched: false, newId: null };
  }
  const uniqueId = nextUniqueId(document, newId);
  rippleElements(document, element, at, duration, track);
  const clone = element.cloneNode(true);
  if (!isHTMLElement(clone)) return { html: source, matched: false, newId: null };
  clone.setAttribute("id", uniqueId);
  dedupeClonedCompositionId(document, clone);
  stripStableIds(clone);
  moveElementStart(clone, start, at);
  element.parentElement.insertBefore(clone, element.nextSibling);
  const html = wrappedFragment ? document.body.innerHTML || "" : document.toString();
  return { html: ensureHfIds3(html), matched: true, newId: uniqueId };
}
function rippleElements(document, element, at, duration, track) {
  for (const candidate of Array.from(document.querySelectorAll("[data-start]"))) {
    if (candidate === element || candidate.getAttribute("data-track-index") !== String(track)) {
      continue;
    }
    const start = numericAttribute(candidate, "data-start");
    if (start === null) continue;
    const metInsertionPoint = sameInstant(start, at);
    if (start < at && !metInsertionPoint) continue;
    moveElementStart(candidate, start, (metInsertionPoint ? at : start) + duration);
  }
}
function moveElementStart(element, start, nextStart) {
  element.setAttribute("data-start", String(nextStart));
  if (!element.hasAttribute("data-end")) return;
  const end = numericAttribute(element, "data-end");
  if (end !== null) element.setAttribute("data-end", String(end + (nextStart - start)));
}
function stripStableIds(element) {
  element.removeAttribute("data-hf-id");
  for (const child of Array.from(element.querySelectorAll("[data-hf-id]"))) {
    child.removeAttribute("data-hf-id");
  }
}
function numericAttribute(element, name) {
  const value = Number(element.getAttribute(name));
  return Number.isFinite(value) ? value : null;
}

// src/helpers/previewDocumentStore.ts
import { createHash as createHash7, createHmac as createHmac2, timingSafeEqual as timingSafeEqual2 } from "crypto";
import { readdirSync as readdirSync6, rmSync as rmSync7 } from "fs";
import { join as join14 } from "path";
import { replaceFileAtomically as replaceFileAtomically6 } from "@hyperframes/core/atomic-file";
var MAX_DOCUMENT_BYTES = 256 * 1024 * 1024;
var MAC_HEX_LENGTH = 64;
function createPreviewDocumentStore(projectDir, salt, secret) {
  if (!secret) return { read: async () => null, write: () => {
  } };
  const dir = join14(projectDir, ".hyperframes", "preview");
  const fileFor = (key) => join14(dir, `${createHash7("sha256").update(`${salt}
${key}`).digest("hex").slice(0, 32)}.html`);
  const macFor = (key, html) => createHmac2("sha256", secret).update(`preview-document
${salt}
${key}
`).update(html).digest("hex");
  return {
    async read(key) {
      const stored = await readProjectCacheFileAsync(projectDir, fileFor(key), MAX_DOCUMENT_BYTES);
      if (!stored || stored.length <= MAC_HEX_LENGTH) return null;
      const html = stored.subarray(MAC_HEX_LENGTH + 1).toString("utf-8");
      const mac = stored.subarray(0, MAC_HEX_LENGTH);
      return timingSafeEqual2(mac, Buffer.from(macFor(key, html))) ? html : null;
    },
    write(key, html) {
      try {
        mkdirOwnedWithinProject(projectDir, dir);
        const file = fileFor(key);
        replaceFileAtomically6(file, `${macFor(key, html)}
${html}`, 420);
        for (const name of readdirSync6(dir)) {
          if (join14(dir, name) !== file) rmSync7(join14(dir, name), { force: true });
        }
      } catch {
      }
    }
  };
}

// src/helpers/thumbnailOutput.ts
function thumbnailDeviceScaleFactor({
  width,
  height,
  outputWidth,
  outputHeight
}) {
  const dimensions = [width, height, outputWidth, outputHeight];
  if (dimensions.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new RangeError("Thumbnail dimensions must be positive finite numbers");
  }
  return Math.min(1, outputWidth / width, outputHeight / height);
}

// src/helpers/backgroundRemovalJob.ts
function createBackgroundRemovalJob(opts, render) {
  const state = {
    id: opts.jobId,
    status: "processing",
    progress: 0,
    stage: "Preparing background removal",
    inputAssetPath: opts.inputAssetPath,
    outputAssetPath: opts.outputAssetPath,
    outputPath: opts.outputPath,
    ...opts.backgroundOutputPath ? { backgroundOutputPath: opts.backgroundOutputPath } : {},
    ...opts.backgroundOutputAssetPath ? { backgroundOutputAssetPath: opts.backgroundOutputAssetPath } : {}
  };
  void (async () => {
    try {
      const result = await render({
        inputPath: opts.inputPath,
        outputPath: opts.outputPath,
        backgroundOutputPath: opts.backgroundOutputPath,
        device: opts.device,
        quality: opts.quality,
        onProgress: (event) => updateBackgroundRemovalProgress(state, event)
      });
      state.status = "complete";
      state.progress = 100;
      state.stage = "Complete";
      state.provider = result.provider;
      state.framesProcessed = result.framesProcessed;
      state.durationSeconds = result.durationSeconds;
      state.avgMsPerFrame = result.avgMsPerFrame;
    } catch (err) {
      state.status = "failed";
      state.error = err instanceof Error ? err.message : String(err);
      state.stage = "Failed";
    }
  })();
  return state;
}
function updateBackgroundRemovalProgress(state, event) {
  if (event.kind === "info") {
    state.stage = event.message;
    return;
  }
  if (event.kind === "metadata") {
    state.stage = `Source ${event.width}\xD7${event.height}`;
    state.progress = 2;
    return;
  }
  state.progress = event.total ? Math.min(99, Math.floor(event.index / event.total * 100)) : 0;
  state.stage = event.total ? `Removing background ${event.index}/${event.total}` : `Removing background frame ${event.index}`;
  state.framesProcessed = event.index;
  state.avgMsPerFrame = event.avgMsPerFrame;
}
export {
  DEFAULT_HISTORY_ROOT,
  DELETED_VERSION,
  GLOBAL_HISTORY_CAP_BYTES,
  GLOBAL_HISTORY_FREE_SHARE,
  START as HISTORY_START,
  HistoryBusyError,
  HistoryClosedError,
  HistoryIdError,
  HistoryRefusedError,
  KEEP_GONE_PROJECT_HISTORY_MS,
  LOW_DISK_FREE_BYTES,
  MAX_OPEN_MEDIA_RANGE_BYTES,
  MAX_UPLOAD_BYTES,
  MAX_WINDOW_IDLE_MS,
  MIME_TYPES,
  PREVIEW_ALLOWED_HOSTS_ENV,
  PREVIEW_BUNDLE_OPTIONS,
  CACHE_DIR_NAME as PROXY_CACHE_DIR_NAME,
  REFUSAL_REASONS,
  STUDIO_MANUAL_EDITS_PATH,
  STUDIO_MOTION_PATH,
  STUDIO_SIGNATURE_MANIFEST_PATHS,
  UNDO_MODES,
  affectsPreview,
  affectsProjectSignature,
  applyFileMutations,
  artifactDirectory,
  beginArtifactCapture,
  buildSubCompositionHtml,
  captureLoadGrant,
  carriesOAuthReturn,
  cleanupProxyCache,
  clearElementScreenshotIsolation,
  compositionsAffectedBy,
  computeGlobalHistoryCap,
  consumeFileWriteReceipt,
  createBackgroundRemovalJob,
  createPreviewDocumentStore,
  createProjectSignature,
  createProjectSignatureAsync,
  createStudioApi,
  createStudioManualEditsRenderBodyScript,
  createStudioMotionRenderBodyScript,
  createStudioPositionSeekReapplyScript,
  decodeWellFormedEscapes,
  dedupeClonedCompositionId,
  duplicateElementInHtml,
  fileContentVersion,
  findTargetElement,
  finishSnapshotRun,
  forgetRecordedArtifacts,
  getElementScreenshotClip,
  getMimeType,
  grantCaptureLoads,
  historyCache,
  identifyFileWrite,
  inertRefusal,
  isHistoryId,
  isSafePath,
  isUncopiedMedia,
  listProjectHistories,
  onRestoredInPlace,
  openProjectHistory,
  openRangeEnd,
  originForListeningAddress,
  parseSourceDocument,
  patchElementInHtml,
  previewAffected,
  previewAllowedHostsFromEnv,
  pruneGoneProjectHistories,
  pruneHistoryToGlobalCap,
  readProjectHistory,
  reclaimUncopiedBlobs,
  recordArtifact,
  recordArtifacts,
  recordRenderSuccess,
  refuseOAuthReturn,
  refuseServiceWorkerScripts,
  registerRenderOutput,
  removeElementFromHtml,
  removeElementsFromDocument,
  requestSubPath,
  retainSnapshotOutput,
  serializeSourceDocument,
  serviceWorkerScriptFetch,
  settledFileTag,
  splitElementInDocument,
  splitElementInHtml,
  stampProjectHfIds,
  stampProjectHfIdsAsync,
  thumbnailDeviceScaleFactor,
  thumbnailSeekReadyInBrowser,
  walkDir
};
