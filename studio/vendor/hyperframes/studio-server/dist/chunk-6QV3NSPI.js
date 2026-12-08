import {
  isInHiddenOrVendorDir,
  mkdirOwnedWithinProject,
  mkdirOwnedWithinProjectAsync,
  walkDir,
  walkDirAsync
} from "./chunk-R6DRVCJT.js";

// src/helpers/hfIdPersist.ts
import { stampHfIdsInPlace } from "@hyperframes/parsers/hf-ids";
import { createHash } from "crypto";
import { closeSync, constants, fstatSync, openSync, readFileSync } from "fs";
import { open, readFile } from "fs/promises";
import { dirname, join } from "path";
import {
  defaultTreeAdapter,
  Parser,
  Tokenizer
} from "parse5";
import { replaceFileAtomically, replaceFileAtomicallyAsync } from "@hyperframes/core/atomic-file";
var COMPOSITION_ID_TEXT = /data-composition-id\s*=/i;
var MAX_DEPTH = 512;
var templateOf = /* @__PURE__ */ new WeakMap();
function above(node) {
  return "parentNode" in node && node.parentNode || templateOf.get(node);
}
function refuseBelowMaxDepth(parent) {
  let depth = 1;
  for (let at = above(parent); at; at = above(at)) if (++depth > MAX_DEPTH) throw new RangeError();
}
function limitedAdapter(elements) {
  return {
    ...defaultTreeAdapter,
    createElement(tagName, namespace, attrs) {
      if (--elements < 0) throw new RangeError();
      return defaultTreeAdapter.createElement(tagName, namespace, attrs);
    },
    appendChild(parent, child) {
      refuseBelowMaxDepth(parent);
      defaultTreeAdapter.appendChild(parent, child);
    },
    // Sibling order does not change which elements exist, and keeping it costs a search per node moved.
    insertBefore(parent, child) {
      refuseBelowMaxDepth(parent);
      defaultTreeAdapter.appendChild(parent, child);
    },
    insertTextBefore(parent, text) {
      defaultTreeAdapter.insertText(parent, text);
    },
    detachNode(node) {
      const siblings = node.parentNode?.childNodes;
      if (!siblings) return;
      const last = siblings.pop();
      if (last && last !== node)
        siblings[siblings[0] === node ? 0 : siblings.lastIndexOf(node)] = last;
      node.parentNode = null;
    },
    setTemplateContent(template, content) {
      templateOf.set(content, template);
      defaultTreeAdapter.setTemplateContent(template, content);
    }
  };
}
var MAX_ATTRIBUTES = 4096;
var AttributeLimitedTokenizer = class extends Tokenizer {
  named = 0;
  _createStartTagToken() {
    this.named = 0;
    super._createStartTagToken();
  }
  _createEndTagToken() {
    this.named = 0;
    super._createEndTagToken();
  }
  _createAttr(firstCharacter) {
    if (++this.named > MAX_ATTRIBUTES) throw new RangeError();
    super._createAttr(firstCharacter);
  }
};
function parseAsABrowserWithScripting(html) {
  const treeAdapter = limitedAdapter(html.length + 16);
  const parser = new Parser({ scriptingEnabled: true, treeAdapter });
  parser.tokenizer = new AttributeLimitedTokenizer(parser.options, parser);
  parser.tokenizer.write(html, true);
  return parser.document;
}
function hasCompositionElement(document) {
  const left = [document];
  for (let node = left.pop(); node; node = left.pop()) {
    if ("attrs" in node && node.attrs.some((a) => a.name === "data-composition-id" && a.value))
      return true;
    if ("content" in node) left.push(node.content);
    if ("childNodes" in node) for (const child of node.childNodes) left.push(child);
  }
  return false;
}
function isCompositionSource(html) {
  if (!COMPOSITION_ID_TEXT.test(html)) return false;
  const hash = contentHash(html);
  let answer = answersByContentHash.get(hash);
  if (answer === void 0) {
    try {
      answer = hasCompositionElement(parseAsABrowserWithScripting(html));
    } catch {
      answer = false;
    }
    if (answersByContentHash.size >= MAX_ANSWERS) answersByContentHash.clear();
    answersByContentHash.set(hash, answer);
  }
  return answer;
}
var MAX_ANSWERS = 2048;
var answersByContentHash = /* @__PURE__ */ new Map();
var isCompositionPath = (relPath) => /\.html?$/i.test(relPath) && !isInHiddenOrVendorDir(relPath);
var STAMP_RECORD = join(".hyperframes", "hf-ids-stamped.json");
var contentHash = (text) => createHash("sha1").update(text).digest("base64url");
var NO_FOLLOW = constants.O_NOFOLLOW ?? 0;
function stampProjectHfIds(projectDir) {
  runSync(stampPass(projectDir));
}
function stampProjectHfIdsAsync(projectDir) {
  return runAsync(stampPass(projectDir));
}
function stampFileHfIds(filePath) {
  return runSync(stampFile(filePath));
}
function* stampPass(projectDir) {
  const recordPath = join(projectDir, STAMP_RECORD);
  let last = {};
  try {
    last = JSON.parse(yield { kind: "read", path: recordPath });
  } catch {
  }
  const next = {};
  for (const file of yield { kind: "list", dir: projectDir }) {
    if (!file.endsWith(".html") || isInHiddenOrVendorDir(file)) continue;
    const hash = yield* hashAfterStamp(join(projectDir, file), last[file]);
    if (hash !== null) next[file] = hash;
    yield { kind: "pause" };
  }
  try {
    yield { kind: "record", projectDir, path: recordPath, content: JSON.stringify(next) };
  } catch {
  }
}
function* hashAfterStamp(absPath, recorded) {
  let html;
  try {
    html = yield { kind: "read", path: absPath };
  } catch {
    return null;
  }
  const hash = contentHash(html);
  if (recorded === hash || !isCompositionSource(html)) return hash;
  const stamped = yield* stampFile(absPath);
  return stamped === null ? null : contentHash(stamped);
}
function* stampFile(filePath) {
  try {
    const opened = yield { kind: "open", path: filePath };
    if (opened === null) return null;
    const { html, mode, writable } = opened;
    const normalized = stampHfIdsInPlace(html);
    const idsBefore = (html.match(/\bdata-hf-id=/g) ?? []).length;
    const idsAfter = (normalized.match(/\bdata-hf-id=/g) ?? []).length;
    if (writable && idsAfter > idsBefore)
      yield { kind: "replace", path: filePath, expected: html, content: normalized, mode };
    return normalized;
  } catch (err) {
    console.warn("[hyperframes] stampFileHfIds: failed to stamp ids:", err);
    return null;
  }
}
function runSync(pass) {
  let step = pass.next();
  while (!step.done) {
    let answer;
    try {
      answer = answerSync(step.value);
    } catch (error) {
      step = pass.throw(error);
      continue;
    }
    step = pass.next(answer);
  }
  return step.value;
}
async function runAsync(pass) {
  let step = pass.next();
  while (!step.done) {
    let answer;
    try {
      answer = await answerAsync(step.value);
    } catch (error) {
      step = pass.throw(error);
      continue;
    }
    step = pass.next(answer);
  }
  return step.value;
}
function answerSync(step) {
  switch (step.kind) {
    case "list":
      return walkDir(step.dir);
    case "read":
      return readFileSync(step.path, "utf-8");
    case "open":
      return openSyncForStamp(step.path);
    case "replace":
      if (unchangedSync(step.path, step.expected))
        replaceFileAtomically(step.path, step.content, step.mode);
      return void 0;
    case "record":
      mkdirOwnedWithinProject(step.projectDir, dirname(step.path));
      replaceFileAtomically(step.path, step.content);
      return void 0;
    case "pause":
      return void 0;
    default:
      return unknownStep(step);
  }
}
async function answerAsync(step) {
  switch (step.kind) {
    case "list":
      return walkDirAsync(step.dir);
    case "read":
      return readFile(step.path, "utf-8");
    case "open":
      return openAsyncForStamp(step.path);
    case "replace":
      if (await unchangedAsync(step.path, step.expected))
        await replaceFileAtomicallyAsync(step.path, step.content, step.mode);
      return void 0;
    case "record":
      await mkdirOwnedWithinProjectAsync(step.projectDir, dirname(step.path));
      await replaceFileAtomicallyAsync(step.path, step.content);
      return void 0;
    case "pause":
      return new Promise((resolve) => setImmediate(resolve));
    default:
      return unknownStep(step);
  }
}
function unknownStep(step) {
  throw new Error(`Unknown stamp step: ${JSON.stringify(step)}`);
}
function openNoFollow(filePath, flags) {
  try {
    return openSync(filePath, flags | NO_FOLLOW);
  } catch {
    return null;
  }
}
function openSyncForStamp(filePath) {
  let fd = openNoFollow(filePath, constants.O_RDWR);
  const writable = fd !== null;
  fd ??= openNoFollow(filePath, constants.O_RDONLY);
  if (fd === null) return null;
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return null;
    return { html: readFileSync(fd, "utf-8"), mode: stat.mode, writable };
  } finally {
    closeSync(fd);
  }
}
async function openNoFollowAsync(filePath, flags) {
  try {
    return await open(filePath, flags | NO_FOLLOW);
  } catch {
    return null;
  }
}
async function openAsyncForStamp(filePath) {
  let handle = await openNoFollowAsync(filePath, constants.O_RDWR);
  const writable = handle !== null;
  handle ??= await openNoFollowAsync(filePath, constants.O_RDONLY);
  if (handle === null) return null;
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) return null;
    return { html: await handle.readFile("utf-8"), mode: stat.mode, writable };
  } finally {
    await handle.close();
  }
}
function unchangedSync(filePath, expected) {
  const fd = openNoFollow(filePath, constants.O_RDONLY);
  if (fd === null) return false;
  try {
    return readFileSync(fd, "utf-8") === expected;
  } finally {
    closeSync(fd);
  }
}
async function unchangedAsync(filePath, expected) {
  const handle = await openNoFollowAsync(filePath, constants.O_RDONLY);
  if (handle === null) return false;
  try {
    return await handle.readFile("utf-8") === expected;
  } finally {
    await handle.close();
  }
}

export {
  isCompositionSource,
  isCompositionPath,
  stampProjectHfIds,
  stampProjectHfIdsAsync,
  stampFileHfIds
};
