import {
  buildSubCompositionHtml,
  injectPreviewVariables,
  injectStudioPreviewAugmentations,
  previewReferences,
  withPreviewBase,
  withPreviewRuntime,
  withRootImportMap
} from "./chunk-EL43S3DM.js";
import "./chunk-6HAB346W.js";
import "./chunk-2MYU24ZC.js";
import "./chunk-ZUQWUK4G.js";
import "./chunk-WOHZEJ44.js";
import "./chunk-ZDHYVMEK.js";
import {
  isCompositionSource
} from "./chunk-6QV3NSPI.js";
import "./chunk-MOM4KVUE.js";
import "./chunk-WOPN4D2N.js";
import "./chunk-QUMLKNBL.js";
import "./chunk-QFWB63BJ.js";
import "./chunk-R675MLFC.js";
import "./chunk-UJIVQM44.js";
import "./chunk-5HYFRU4A.js";
import "./chunk-R6DRVCJT.js";

// src/helpers/subCompositionWorker.ts
import { parentPort } from "worker_threads";

// src/helpers/previewJobs.ts
import { isCompositionTooLargeError } from "@hyperframes/core/compiler/composition-size-limit";
import { readFileSync } from "fs";
import { join } from "path";
import { addScenePartsManifest } from "@hyperframes/core/compiler";
import { ensureHfIds } from "@hyperframes/parsers/hf-ids";
function buildOrRefuse(buildPage) {
  try {
    return buildPage();
  } catch (error) {
    if (isCompositionTooLargeError(error)) return { refused: error.message };
    throw error;
  }
}
function build(job) {
  const { projectDir, compPath, compFile, runtimeUrl, baseHref, gsapBaseUrl } = job;
  let pinned;
  if (/\.html?$/i.test(compPath)) {
    try {
      pinned = ensureHfIds(readFileSync(compFile, "utf-8"));
    } catch {
      return null;
    }
  }
  const built = buildOrRefuse(
    () => buildSubCompositionHtml(projectDir, compPath, runtimeUrl, baseHref, pinned, gsapBaseUrl)
  );
  if (typeof built !== "string") return built;
  const html = withPreviewRuntime(withRootImportMap(built, baseHref), runtimeUrl);
  return { html, references: [...previewReferences(html)] };
}
function finish({
  html,
  runtimeUrl,
  signature,
  projectDir,
  compPath,
  options,
  variables
}) {
  const augmented = injectStudioPreviewAugmentations(
    ensureHfIds(html),
    runtimeUrl,
    signature,
    projectDir,
    compPath,
    options
  );
  return variables ? injectPreviewVariables(augmented, variables) : augmented;
}
function base({ html, projectId, runtimeUrl }) {
  const based = withPreviewRuntime(withPreviewBase(html, projectId), runtimeUrl);
  return { html: based, references: [...previewReferences(based)] };
}
var parts = ({ html, ignore }) => addScenePartsManifest(html, ignore);
function isCompositionFile(path) {
  try {
    return isCompositionSource(readFileSync(path, "utf-8"));
  } catch {
    return false;
  }
}
function compositions({ projectDir, files, keptBackForPageInProgressMs }, timeLeftMs) {
  const stop = performance.now() + timeLeftMs - keptBackForPageInProgressMs;
  const found = [];
  let unchecked = 0;
  for (const file of files) {
    if (performance.now() > stop) unchecked++;
    else if (isCompositionFile(join(projectDir, file))) found.push(file);
  }
  return { compositions: found, unchecked };
}
function runPreviewJob(job, timeLeftMs = Infinity) {
  switch (job.kind) {
    case "build":
      return build(job);
    case "base":
      return base(job);
    case "finish":
      return finish(job);
    case "parts":
      return parts(job);
    case "compositions":
      return compositions(job, timeLeftMs);
    default:
      return job;
  }
}

// src/helpers/subCompositionWorker.ts
parentPort?.on("message", ({ id, job, timeLeftMs }) => {
  try {
    parentPort?.postMessage({ id, result: runPreviewJob(job, timeLeftMs) });
  } catch (error) {
    parentPort?.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
