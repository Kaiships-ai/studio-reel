import {
  probeMediaMetadata
} from "./chunk-UJIVQM44.js";
import {
  isProjectCacheFileAsync,
  missingAsUndefined,
  readProjectCacheFileAsync,
  realpath
} from "./chunk-R6DRVCJT.js";

// src/helpers/mediaCodecMap.ts
import { scanHtmlOpeningTags, decodeAuthoredAttribute } from "@hyperframes/parsers";
import { statSync } from "fs";

// src/helpers/proxyCacheKey.ts
import { createHash } from "crypto";
import { lstat, open } from "fs/promises";
import { basename, dirname, extname, join } from "path";
import { formatPreviewProxyBox } from "@hyperframes/core";
import { replaceFileAtomicallyAsync } from "@hyperframes/core/atomic-file";

// src/helpers/windowsReadLock.ts
import { spawn } from "child_process";
import { tmpdir } from "os";
var LOCK_START_TIMEOUT_MS = 3e4;
var HASH_STALL_TIMEOUT_MS = 3e4;
var OPENED_LINE = /^OPENED\r?$/m;
var LOCK_STOP_TIMEOUT_MS = 2e3;
var LOCKED_LINE = /^LOCKED ([0-9a-f]{64}) ([A-Za-z0-9+/=]*)\r?\n/m;
var LOCK_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  "$p=$env:HF_LOCK_PATH",
  "$fs=[System.IO.File]::Open($p,[System.IO.FileMode]::Open,[System.IO.FileAccess]::Read,[System.IO.FileShare]::Read)",
  "try{[Console]::Out.WriteLine('OPENED');[Console]::Out.Flush();if(([int][System.IO.File]::GetAttributes($p) -band [int][System.IO.FileAttributes]::ReparsePoint) -ne 0){throw 'reparse'};$h=New-Object byte[] 64;$n=0;while($n -lt 64){$r=$fs.Read($h,$n,64-$n);if($r -le 0){break};$n+=$r};$fs.Position=0;$sha=[System.Security.Cryptography.SHA256]::Create();try{$buf=New-Object byte[] 4194304;$done=0;$last=[DateTime]::UtcNow;while(($r=$fs.Read($buf,0,$buf.Length)) -gt 0){$null=$sha.TransformBlock($buf,0,$r,$null,0);$done+=$r;if(([DateTime]::UtcNow-$last).TotalMilliseconds -ge 1000){[Console]::Out.WriteLine('HASHED '+$done);[Console]::Out.Flush();$last=[DateTime]::UtcNow}};$null=$sha.TransformFinalBlock($buf,0,0);$hash=[BitConverter]::ToString($sha.Hash).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()};$b64=[Convert]::ToBase64String($h,0,$n);[Console]::Out.WriteLine('LOCKED '+$hash+' '+$b64);[Console]::Out.Flush();$null=[Console]::In.ReadLine()}finally{$fs.Dispose()}"
].join(";");
function closeChild(child) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
      }
    }, LOCK_STOP_TIMEOUT_MS);
    timer.unref();
    child.once("close", done);
    try {
      child.stdin?.end();
    } catch {
      try {
        child.kill();
      } catch {
      }
    }
  });
}
var LOCK_UNAVAILABLE = "unavailable";
function waitForLockReady(child, signal) {
  return new Promise((resolve) => {
    let stdout = "";
    let settled = false;
    let opened = false;
    let timer = setTimeout(() => onFail(), LOCK_START_TIMEOUT_MS);
    timer.unref();
    const restartTimer = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => finish(null), ms);
      timer.unref();
    };
    const finish = (ready) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      child.stdout?.off("data", onData);
      child.off("error", onFail);
      child.off("close", onFail);
      resolve(ready);
    };
    const onFail = () => finish(opened ? null : LOCK_UNAVAILABLE);
    const onAbort = () => finish(null);
    const onData = (chunk) => {
      stdout += chunk.toString("utf8");
      const match = LOCKED_LINE.exec(stdout);
      if (match) return finish({ bytesHash: match[1], head: Buffer.from(match[2], "base64") });
      opened ||= OPENED_LINE.test(stdout);
      if (opened) restartTimer(HASH_STALL_TIMEOUT_MS);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout?.on("data", onData);
    child.once("error", onFail);
    child.once("close", onFail);
  });
}
async function acquireWindowsReadLock(filePath, signal) {
  if (signal?.aborted) return null;
  let child;
  try {
    child = spawn(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        LOCK_SCRIPT
      ],
      {
        cwd: tmpdir(),
        env: { ...process.env, HF_LOCK_PATH: filePath },
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true
      }
    );
  } catch {
    return LOCK_UNAVAILABLE;
  }
  const locked = await waitForLockReady(child, signal);
  if (!locked || locked === LOCK_UNAVAILABLE) {
    await closeChild(child);
    return locked;
  }
  let held = true;
  child.once("close", () => {
    held = false;
  });
  let releasing = null;
  return {
    bytesHash: locked.bytesHash,
    head: locked.head,
    isHeld: () => held && child.exitCode === null && child.signalCode === null,
    release: () => {
      held = false;
      return releasing ??= closeChild(child);
    }
  };
}

// src/helpers/proxyCacheKey.ts
var COPY_NAME = /^[0-9a-f]{64}\.(?:mp4|webm)$/;
function digest(...parts) {
  return createHash("sha256").update(parts.join("\0")).digest("hex");
}
function boxPart(box) {
  return box ? formatPreviewProxyBox(box) : "";
}
function sourceVersion(stat) {
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}
function fastCopyKey(sourcePath, checked, version, variant, box) {
  return digest(sourcePath, checked, version, variant, boxPart(box));
}
function contentCopyKey(bytesHash, version, variant, box) {
  return digest(bytesHash, version, variant, boxPart(box));
}
async function openVerifiedBoundFd(target, childPath, matches) {
  const bound = await open(target, "r").catch(missingAsUndefined);
  if (!bound) return null;
  let ok = false;
  try {
    ok = matches(await bound.stat({ bigint: true }));
  } finally {
    if (!ok) await bound.close().catch(() => {
    });
  }
  return ok ? { path: childPath, fd: bound.fd, close: () => bound.close() } : null;
}
async function readOpenHead(handle) {
  const buf = Buffer.alloc(64);
  let at = 0;
  while (at < buf.length) {
    const { bytesRead } = await handle.read(buf, at, buf.length - at, at);
    if (bytesRead === 0) break;
    at += bytesRead;
  }
  return buf.subarray(0, at);
}
function makeBoundOpener(copyPath, made, dev, ino, version) {
  return async () => {
    if (process.platform === "linux") {
      return openVerifiedBoundFd(
        `/proc/self/fd/${made.fd}`,
        "/proc/self/fd/3",
        (s) => sourceVersion(s) === version
      );
    }
    if (process.platform === "darwin") {
      return openVerifiedBoundFd(
        copyPath,
        "/dev/fd/3",
        (s) => s.dev === dev && s.ino === ino && sourceVersion(s) === version
      );
    }
    return null;
  };
}
async function copyCheckedSource(sourcePath, checked, copyPath, signal) {
  const file = await open(sourcePath, "r");
  let copy;
  let winLock = null;
  const stage = async () => {
    const isChecked = async () => await openVersion(file) === checked;
    if (!await isChecked()) return null;
    const written = copy = await open(copyPath, "wx+", 384);
    const bytesHash = await hashOf(file, signal, async (chunk) => {
      for (let at = 0; at < chunk.length; ) at += (await written.write(chunk, at)).bytesWritten;
    });
    if (process.platform === "win32") {
      const writtenStats = await written.stat({ bigint: true });
      await written.close();
      copy = void 0;
      const lock = await acquireWindowsReadLock(copyPath, signal);
      winLock = lock === LOCK_UNAVAILABLE ? null : lock;
      return windowsCopy(lock, copyPath, bytesHash, writtenStats, isChecked, signal);
    }
    const version = await openVersion(written);
    const { dev, ino } = await written.stat({ bigint: true });
    const isStill = async () => {
      const named = await lstat(copyPath, { bigint: true }).catch(missingAsUndefined);
      return named?.dev === dev && named.ino === ino && await openVersion(written) === version;
    };
    if (await hashOf(written, signal) !== bytesHash || !await isStill()) return null;
    if (!await isChecked()) return null;
    const head = await readOpenHead(written);
    const openBoundInput = makeBoundOpener(copyPath, written, dev, ino, version);
    return { bytesHash, head, isStill, openBoundInput, close: () => written.close() };
  };
  const outcome = await stage().then(
    (staged) => ({ staged }),
    (error) => ({ staged: null, error })
  );
  const closed = await file.close().then(
    () => ({}),
    (error) => ({ error })
  );
  if (!outcome.staged || "error" in closed) {
    await copy?.close().catch(() => {
    });
    await winLock?.release();
  }
  if ("error" in outcome) throw outcome.error;
  if ("error" in closed) throw closed.error;
  return outcome.staged;
}
async function windowsCopy(lock, copyPath, bytesHash, written, isChecked, signal) {
  if (lock !== LOCK_UNAVAILABLE)
    return lock && lockedWindowsCopy(copyPath, bytesHash, lock, isChecked);
  if (signal.aborted) return null;
  return unlockedWindowsCopy(copyPath, bytesHash, written, isChecked, signal);
}
async function lockedWindowsCopy(copyPath, bytesHash, lock, isChecked) {
  if (lock.bytesHash !== bytesHash || !await isChecked()) return null;
  return {
    bytesHash,
    head: lock.head,
    isStill: async () => lock.isHeld(),
    openBoundInput: async () => lock.isHeld() ? { path: copyPath, close: async () => {
    } } : null,
    close: () => lock.release()
  };
}
async function unlockedWindowsCopy(copyPath, bytesHash, written, isChecked, signal) {
  const isStill = async () => {
    const named = await lstat(copyPath, { bigint: true }).catch(missingAsUndefined);
    return named?.dev === written.dev && named.ino === written.ino && sourceVersion(named) === sourceVersion(written);
  };
  const reread = await open(copyPath, "r").catch((error) => {
    throw new Error(
      `could not read the media's copy without the Windows lock helper (${errorCode(error)})`
    );
  });
  try {
    const { hash, head } = await hashWithinStall(reread, signal);
    if (hash !== bytesHash || !await isStill()) return null;
    if (!await isChecked()) return null;
    const openBoundInput = async () => await isStill() ? { path: copyPath, close: async () => {
    } } : null;
    return { unlocked: true, bytesHash, head, isStill, openBoundInput, close: async () => {
    } };
  } finally {
    void reread.close().catch(() => {
    });
  }
}
async function hashWithinStall(file, signal) {
  const stalled = new AbortController();
  const stop = AbortSignal.any([signal, stalled.signal]);
  let timer;
  const kick = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stalled.abort(), HASH_STALL_TIMEOUT_MS);
    timer.unref?.();
  };
  let head = Buffer.alloc(0);
  const hashing = hashOf(file, stop, async (chunk) => {
    kick();
    if (head.length < 64) head = Buffer.concat([head, chunk.subarray(0, 64 - head.length)]);
  });
  const gaveUp = new Promise(
    (_, reject) => stop.addEventListener(
      "abort",
      () => reject(
        signal.aborted ? signal.reason : new Error("reading the media's copy back stalled without the Windows lock helper")
      ),
      { once: true }
    )
  );
  hashing.catch(() => {
  });
  gaveUp.catch(() => {
  });
  kick();
  try {
    return { hash: await Promise.race([hashing, gaveUp]), head };
  } finally {
    clearTimeout(timer);
  }
}
var errorCode = (error) => error?.code ?? String(error);
async function openVersion(file) {
  return sourceVersion(await file.stat({ bigint: true }));
}
async function hashOf(file, signal, each) {
  const hash = createHash("sha256");
  for await (const chunk of file.createReadStream({ autoClose: false, start: 0, signal })) {
    hash.update(chunk);
    await each?.(chunk);
  }
  return hash.digest("hex");
}
async function sourceSizeBytes(sourcePath) {
  try {
    const file = await open(sourcePath, "r");
    try {
      return (await file.stat()).size;
    } finally {
      await file.close();
    }
  } catch {
    return void 0;
  }
}
function fastIndexPath(cachePath) {
  return join(dirname(cachePath), `.fast-${basename(cachePath, extname(cachePath))}`);
}
function contentIndexPath(cacheDir, contentKey) {
  return join(cacheDir, `.content-${contentKey}`);
}
async function readCopyIndex(projectDir, indexPath) {
  const bytes = await readProjectCacheFileAsync(projectDir, indexPath, 256);
  const name = bytes?.toString("utf8").trim() ?? "";
  const target = join(dirname(indexPath), name);
  return COPY_NAME.test(name) && await isProjectCacheFileAsync(projectDir, target) ? target : null;
}
async function writeCopyIndex(indexPath, copyPath) {
  await replaceFileAtomicallyAsync(indexPath, basename(copyPath), 420);
}

// src/helpers/mediaCodecMap.ts
import { sep } from "path";
import { findFfBinary } from "@hyperframes/parsers/ff-binaries";

// src/helpers/hdrFilters.ts
import { spawn as spawn2 } from "child_process";
var checks = /* @__PURE__ */ new Map();
function ffmpegHasHdrFilters(ffmpegPath) {
  const known = checks.get(ffmpegPath);
  if (known) return known;
  const check = new Promise((resolveCheck) => {
    const proc = spawn2(ffmpegPath, ["-hide_banner", "-filters"], {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    });
    let stdout = "";
    proc.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    proc.on("error", () => resolveCheck(false));
    proc.on(
      "close",
      (code) => resolveCheck(code === 0 && /\bzscale\b/.test(stdout) && /\btonemap\b/.test(stdout))
    );
  });
  checks.set(ffmpegPath, check);
  return check;
}

// src/helpers/mediaCodecMap.ts
import { rewriteAssetPath } from "@hyperframes/parsers/asset-paths";
import {
  cleanAssetUrl,
  isRemoteOrInlineUrl,
  isUnresolvedAssetPlaceholder,
  resolveExistingLocalAsset as resolveAsset
} from "@hyperframes/parsers/asset-resolution";
import {
  isHeavyForPreview
} from "@hyperframes/core";
var BROWSER_HOSTILE_CODECS = {
  // HEVC decode is platform-bound, not absent: macOS Chrome answers
  // canPlayType with "probably" and keeps the source, while Chrome on
  // Windows/Linux and Firefox everywhere need the substitute.
  hevc: { representativeMime: 'video/mp4; codecs="hvc1.1.6.L120.B0"', prewarm: true },
  prores: { representativeMime: null, prewarm: true },
  theora: { representativeMime: 'video/ogg; codecs="theora"', prewarm: true },
  mpeg4: { representativeMime: null, prewarm: true },
  mjpeg: { representativeMime: null, prewarm: true },
  mpeg2video: { representativeMime: null, prewarm: true },
  dnxhd: { representativeMime: null, prewarm: true },
  // Every mainstream engine decodes AV1 and VP9, so canPlayType keeps the
  // original and only the rare browser that cannot pays for a transcode.
  av1: { representativeMime: 'video/mp4; codecs="av01.0.08M.08"', prewarm: false },
  vp9: { representativeMime: 'video/webm; codecs="vp09.00.10.08"', prewarm: false }
};
var BROWSER_PLAYABLE_CODECS = /* @__PURE__ */ new Set(["h264", "vp8"]);
var UNLISTED_HOSTILE = { representativeMime: null, prewarm: true };
var BROWSER_H264_PIXEL_FORMATS = /* @__PURE__ */ new Set(["yuv420p", "yuvj420p"]);
function hostileCodecEntry(codecName, pixelFormat) {
  if (Object.hasOwn(BROWSER_HOSTILE_CODECS, codecName)) return BROWSER_HOSTILE_CODECS[codecName];
  if (codecName === "h264" && pixelFormat && !BROWSER_H264_PIXEL_FORMATS.has(pixelFormat))
    return UNLISTED_HOSTILE;
  return BROWSER_PLAYABLE_CODECS.has(codecName) ? void 0 : UNLISTED_HOSTILE;
}
function browsersCannotDecode(codecName, pixelFormat) {
  return hostileCodecEntry(codecName, pixelFormat)?.prewarm === true;
}
function shouldPrewarmProxy(facts) {
  return browsersCannotDecode(facts.codecName, facts.pixelFormat);
}
var proxyDemand = { prewarmsRequested: 0, proxyRequests: 0 };
function mediaProxyDemand() {
  return { ...proxyDemand };
}
function writeDemandLine(event) {
  try {
    process.stderr.write(
      `[hyperframes:media-proxy] ${JSON.stringify({ event, ...proxyDemand })}
`
    );
  } catch {
  }
}
function isMediaProxyDebugEnabled() {
  const value = process.env.HYPERFRAMES_DEBUG_MEDIA_PROXY;
  return value === "1" || value === "true";
}
var summaryHookInstalled = false;
function recordProxyPrewarm() {
  proxyDemand.prewarmsRequested++;
  if (!summaryHookInstalled) {
    summaryHookInstalled = true;
    process.once("exit", () => writeDemandLine("summary"));
  }
  if (isMediaProxyDebugEnabled()) writeDemandLine("prewarm_requested");
}
function recordProxyRequest() {
  proxyDemand.proxyRequests++;
}
var PROXY_VARIANT_CONFIG = {
  h264: { extension: ".mp4", contentType: "video/mp4" },
  vp8: { extension: ".webm", contentType: "video/webm" }
};
var PROXY_STILL_EXTENSION = ".jpg";
function isProxyVariant(value) {
  return Object.hasOwn(PROXY_VARIANT_CONFIG, value);
}
function isProxyVariantRequest(value) {
  return value === "auto" || isProxyVariant(value);
}
function proxyVariantFor(facts) {
  return facts.hasAlpha ? "vp8" : "h264";
}
function resolveProxyVariantRequest(request, facts) {
  const expected = proxyVariantFor(facts);
  return request === "auto" || request === expected ? expected : null;
}
function decideMediaProxyEligibility(facts, lightBox) {
  if (!facts) return { eligible: false, reason: "unknown_codec" };
  if (facts.browserHostile) return { eligible: true };
  if (lightBox && facts.source && isHeavyForPreview(facts.source, lightBox)) {
    return { eligible: true };
  }
  return { eligible: false, reason: "browser_safe_codec" };
}
function codecFactsFor(codecName, hasAlpha, source, toneMapsToSdr = false, pixelFormat) {
  const hostile = hostileCodecEntry(codecName, pixelFormat);
  return {
    codecName,
    browserHostile: hostile !== void 0 || toneMapsToSdr,
    // An HDR clip is never 'playable' for preview, whatever its codec: it takes the SDR copy the export uses.
    representativeMime: toneMapsToSdr ? null : hostile?.representativeMime ?? null,
    hasAlpha,
    ...source && { source },
    ...pixelFormat && { pixelFormat }
  };
}
async function probeCodecFacts(filePath, runner) {
  const metadata = runner ? await probeMediaMetadata(filePath, runner) : await probeMediaMetadata(filePath);
  if (metadata.probeError) return void 0;
  if (metadata.kind !== "video") return null;
  const codecName = metadata.color.codecName;
  if (!codecName) return null;
  const hasAlpha = metadata.hasAlpha === true;
  const toneMaps = !hasAlpha && await toneMapsHdr(metadata.color.hdrTransfer);
  return codecFactsFor(codecName, hasAlpha, metadata.source, toneMaps, metadata.color.pixelFormat);
}
var warnedNoHdrFilters = false;
async function toneMapsHdr(hdrTransfer) {
  if (hdrTransfer !== "pq" && hdrTransfer !== "hlg") return false;
  const ffmpegPath = findFfBinary("ffmpeg");
  if (ffmpegPath && await ffmpegHasHdrFilters(ffmpegPath)) return true;
  if (!warnedNoHdrFilters) {
    warnedNoHdrFilters = true;
    console.warn(
      `[hyperframes] A video in this project is HDR, but this ffmpeg has no zscale/tonemap (libzimg), so the preview plays it as the browser shows it and will not match an SDR export. Install an ffmpeg with libzimg.`
    );
  }
  return false;
}
function createMediaCodecProbeCache() {
  return /* @__PURE__ */ new Map();
}
var defaultProbeCache = /* @__PURE__ */ new Map();
var MAX_PROBE_CACHE_ENTRIES = 512;
function rememberProbeResult(cache, filePath, result) {
  if (!cache.has(filePath) && cache.size >= MAX_PROBE_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.delete(filePath);
  cache.set(filePath, result);
}
function fileState(path) {
  try {
    return { target: realpath(path), version: sourceVersion(statSync(path, { bigint: true })) };
  } catch {
    return null;
  }
}
async function probeAssetCodec(filePath, runner, cache = defaultProbeCache, checked) {
  const now = fileState(filePath);
  if (!now || checked && now.version !== sourceVersion(checked)) return null;
  const cached = cache.get(filePath);
  if (cached && cached.target === now.target && cached.version === now.version) {
    rememberProbeResult(cache, filePath, cached);
    return cached.facts;
  }
  const facts = await probeCodecFacts(filePath, runner);
  if (facts === void 0) return null;
  if (fileState(filePath)?.version !== now.version) return checked ? null : facts;
  rememberProbeResult(cache, filePath, { ...now, facts });
  return facts;
}
function resolveExistingLocalAsset(projectDir, url) {
  const asset = resolveAsset(projectDir, url);
  if (!asset) return null;
  return {
    resolvedPath: asset.resolved,
    rootRelativePathname: `/${asset.rootRelativePath.split(sep).join("/")}`
  };
}
function collectLocalVideoAssets(projectDir, htmlSources) {
  const candidates = /* @__PURE__ */ new Map();
  for (const { html, compSrcPath } of htmlSources) {
    for (const tag of scanHtmlOpeningTags(html)) {
      if (tag.name !== "video" || !tag.closed) continue;
      const attribute = tag.attributes.find((attr) => attr.name === "src");
      if (attribute?.kind !== "value") continue;
      const rawSrc = decodeAuthoredAttribute(attribute.value);
      if (isUnresolvedAssetPlaceholder(rawSrc)) continue;
      const src = cleanAssetUrl(rawSrc);
      if (!src || isRemoteOrInlineUrl(src)) continue;
      const rootRelativeSrc = compSrcPath ? rewriteAssetPath(compSrcPath, src) : src;
      const resolved = resolveExistingLocalAsset(projectDir, rootRelativeSrc);
      if (!resolved) continue;
      candidates.set(resolved.resolvedPath, resolved.rootRelativePathname);
    }
  }
  return candidates;
}
var PROBE_CONCURRENCY = 8;
async function probeProjectAssets(projectDir, htmlSources, options) {
  const candidates = collectLocalVideoAssets(projectDir, htmlSources);
  const cache = options.cache ?? defaultProbeCache;
  const entries = [...candidates.entries()];
  const facts = new Array(entries.length).fill(null);
  let nextIndex = 0;
  const workerCount = Math.min(PROBE_CONCURRENCY, entries.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < entries.length) {
        const index = nextIndex++;
        const entry = entries[index];
        if (!entry) break;
        facts[index] = await probeAssetCodec(entry[0], options.runner, cache);
      }
    })
  );
  return entries.map(([, pathname], index) => [pathname, facts[index] ?? null]);
}
async function scanProjectMedia(projectDir, htmlSources, options = {}) {
  const scan = { codecMap: {}, sourceFacts: {} };
  for (const [pathname, facts] of await probeProjectAssets(projectDir, htmlSources, options)) {
    if (facts?.browserHostile) scan.codecMap[pathname] = facts;
    if (facts?.source)
      scan.sourceFacts[pathname] = {
        ...facts.source,
        codec: facts.codecName,
        ...facts.hasAlpha ? { hasAlpha: true } : {}
      };
  }
  return scan;
}
async function scanProjectMediaCodecMap(projectDir, htmlSources, options = {}) {
  return (await scanProjectMedia(projectDir, htmlSources, options)).codecMap;
}

export {
  ffmpegHasHdrFilters,
  sourceVersion,
  fastCopyKey,
  contentCopyKey,
  copyCheckedSource,
  sourceSizeBytes,
  fastIndexPath,
  contentIndexPath,
  readCopyIndex,
  writeCopyIndex,
  BROWSER_HOSTILE_CODECS,
  browsersCannotDecode,
  shouldPrewarmProxy,
  mediaProxyDemand,
  recordProxyPrewarm,
  recordProxyRequest,
  PROXY_VARIANT_CONFIG,
  PROXY_STILL_EXTENSION,
  isProxyVariant,
  isProxyVariantRequest,
  proxyVariantFor,
  resolveProxyVariantRequest,
  decideMediaProxyEligibility,
  createMediaCodecProbeCache,
  probeAssetCodec,
  scanProjectMedia,
  scanProjectMediaCodecMap
};
