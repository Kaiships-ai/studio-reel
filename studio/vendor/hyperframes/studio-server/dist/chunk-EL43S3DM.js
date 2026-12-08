import {
  openRangeEnd
} from "./chunk-6HAB346W.js";
import {
  isPrivateProjectFileOff,
  realFilePathOff,
  resolveExistingProjectFileOff,
  servesProjectPath,
  statOrNull
} from "./chunk-2MYU24ZC.js";
import {
  getMimeType
} from "./chunk-ZUQWUK4G.js";
import {
  STUDIO_SIGNATURE_MANIFEST_PATHS,
  createProjectSignatureAsync,
  resolveProjectAndSignature,
  serveWhileOpen,
  settledFileTag
} from "./chunk-WOHZEJ44.js";
import {
  STUDIO_MOTION_PATH,
  createStudioMotionRenderBodyScript
} from "./chunk-ZDHYVMEK.js";
import {
  isCompositionPath,
  isCompositionSource
} from "./chunk-6QV3NSPI.js";
import {
  THUMBNAIL_NO_AUTHORED_CODE_META
} from "./chunk-MOM4KVUE.js";
import {
  requestSubPath
} from "./chunk-WOPN4D2N.js";
import {
  injectMediaCodecMap,
  isAutoProxyEnabled,
  proxyEtagSalt,
  resolvePreviewMediaCodecProbeCache
} from "./chunk-QUMLKNBL.js";
import {
  PROXY_PENDING_RETRY_AFTER_SECONDS,
  ProxyCapacityError,
  ProxyTranscodeError,
  ProxyWaitTimeoutError,
  StillPastEndError,
  proxyCopyProgress,
  resolveProxy,
  resolveStill,
  retryProxyCopy
} from "./chunk-QFWB63BJ.js";
import {
  PROXY_VARIANT_CONFIG,
  decideMediaProxyEligibility,
  isProxyVariantRequest,
  probeAssetCodec,
  recordProxyRequest,
  resolveProxyVariantRequest
} from "./chunk-R675MLFC.js";
import {
  isPrivateProjectFile,
  isProjectRootMissing,
  projectRelativePath,
  realFilePath,
  resolveWithinProject
} from "./chunk-R6DRVCJT.js";

// src/helpers/subComposition.ts
import { existsSync, readFileSync, statSync } from "fs";
import { join } from "path";
import { parseHTML } from "@hyperframes/parsers/linkedom";
import { firstHtmlTemplate } from "@hyperframes/parsers/sub-composition-validity";
import { decodedUrlPath } from "@hyperframes/parsers/asset-paths";
import {
  rewriteAssetPaths,
  rewriteCssAssetUrls,
  rewriteInlineStyleAssetUrls
} from "@hyperframes/core";
import {
  deferScriptsUntilFonts,
  dropAuthoredCompositionFiles,
  RUNTIME_BOOTSTRAP_ATTR as RUNTIME_BOOTSTRAP_ATTR2,
  stripEmbeddedRuntimeScripts
} from "@hyperframes/core/compiler";
import { findStartTags as findStartTags4, isFullHtmlDocument } from "@hyperframes/core/compiler/html-document";
import { gsapCdnDist } from "@hyperframes/core/gsap-cdn";
import { resolveWithinProject as resolveWithinProject2 } from "@hyperframes/core/safe-path";
import {
  assertCompositionFileSize,
  CompositionExpansionBudget
} from "@hyperframes/core/compiler/composition-size-limit";

// src/helpers/authoredCode.ts
import { RUNTIME_BOOTSTRAP_ATTR } from "@hyperframes/core/compiler";
import { findStartTags as findStartTags3 } from "@hyperframes/core/compiler/html-document";

// src/helpers/gsapCoreScript.ts
import { findStartTags, insertBeforeCloseTag } from "@hyperframes/core/compiler/html-document";
import { isGsapCoreUrl } from "@hyperframes/core/gsap-cdn";
var URL_BASE = "http://localhost/";
function urlPath(src) {
  return URL.canParse(src, URL_BASE) ? new URL(src, URL_BASE).pathname : null;
}
var GSAP_PLUGIN_FILE = /\/(\w+Plugin|CustomBounce|CustomEase|CustomWiggle|Draggable|EasePack|Flip|GSDevTools|MotionPathHelper|Observer|ScrollSmoother|ScrollTrigger|SplitText)(\.min)?\.js$/i;
function isGsapPluginUrl(src) {
  const path = urlPath(src);
  if (!path || isGsapCoreUrl(src)) return false;
  return GSAP_PLUGIN_FILE.test(path) || /\/gsap(@[^/]*)?\/(.+\/)?[^/]+\.js$/i.test(path);
}
var TEMPLATE_ELEMENT = /<template\b[^>]*>[\s\S]*?<\/template>/gi;
var SCRIPT_SRC = /<script\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
var INLINED_MARKER = /\/\*\s*inlined:\s*(\S+)\s*\*\//gi;
var CORE_LICENSE_BANNER = /\/\*!\s*\*\s*GSAP\s+\d/;
var PLUGIN_LICENSE_BANNER = /\/\*!\s*\*\s*(?!GSAP\s)\w+\s+\d[^*]*\*\s*https:\/\/gsap\.com/;
var CORE_BODY = /Missing plugin\? gsap\.registerPlugin\(\)/;
function scriptUrls(html) {
  const srcs = [...html.matchAll(SCRIPT_SRC)].map(
    (m) => (m[1] ?? m[2] ?? m[3] ?? "").replace(/&amp;/gi, "&")
  );
  return [...srcs, ...[...html.matchAll(INLINED_MARKER)].map((m) => m[1] ?? "")];
}
function htmlHasGsapCore(html) {
  const live = html.replace(TEMPLATE_ELEMENT, "");
  return scriptUrls(live).some(isGsapCoreUrl) || CORE_LICENSE_BANNER.test(live) || CORE_BODY.test(live);
}
function isGsapPluginScript(script) {
  return scriptUrls(script).some(isGsapPluginUrl) || PLUGIN_LICENSE_BANNER.test(script);
}
function insertGsapCoreBeforeHeadPlugin(html, coreTag) {
  const lowered = html.toLowerCase();
  const at = findStartTags(html, "script").find((start) => {
    const close = lowered.indexOf("</script", start);
    return isGsapPluginScript(html.slice(start, close === -1 ? void 0 : close));
  });
  if (at === void 0 || insertBeforeCloseTag(html.slice(0, at), "head", "") !== null) return null;
  return `${html.slice(0, at)}${coreTag}
${html.slice(at)}`;
}

// src/helpers/rootImportMap.ts
import { findStartTags as findStartTags2, injectTagsAtHeadStart } from "@hyperframes/core/compiler/html-document";

// src/helpers/rootPaths.ts
import { mapStartTagsAndStyles } from "@hyperframes/core/compiler/html-document";
var ROOT_PATH = /^\/(?!\/)/;
var PATH_ATTR = /(\s(?:src|href|poster|xlink:href)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
var CSS_ROOT_URL = /(\burl\(\s*)(["']?)(\/(?!\/)[^"')\s]*)\2/gi;
var projectRelative = (path, base) => ROOT_PATH.test(path) && path !== "/" && !path.startsWith(base) ? path.slice(1) : path;
var underBase = (path, base) => {
  const relative2 = projectRelative(path, base);
  return relative2 === path ? path : base + relative2;
};
function withRootPathsRelative(html, base) {
  const css = (text) => text.replace(
    CSS_ROOT_URL,
    (_m, open, quote, path) => `${open}${quote}${projectRelative(path, base)}${quote}`
  );
  const attrs = (tag) => tag.replace(PATH_ATTR, (whole, name, dq, sq, bare) => {
    const path = (dq ?? sq ?? bare ?? "").trim();
    const moved = projectRelative(path, base);
    if (moved === path) return whole;
    return dq !== void 0 ? `${name}"${moved}"` : sq !== void 0 ? `${name}'${moved}'` : `${name}${moved}`;
  });
  return mapStartTagsAndStyles(html, {
    tag: (tag) => /^<(?:a|base)[\s/>]/i.test(tag) ? tag : css(attrs(tag)),
    style: css
  });
}

// src/helpers/rootImportMap.ts
var IMPORT_MAP_TYPE = /\btype\s*=\s*["']?importmap["']?(?=[\s/>])/i;
function findImportMap(html) {
  for (const at of findStartTags2(html, "script")) {
    const open = /^<script\b[^>]*>/i.exec(html.slice(at));
    if (!open || !IMPORT_MAP_TYPE.test(open[0])) continue;
    const start = at + open[0].length;
    const end = html.toLowerCase().indexOf("</script", start);
    if (end !== -1) return { start, end, json: html.slice(start, end) };
  }
  return null;
}
function withRootImportMap(html, base) {
  const ours = { "/": base, [base]: base };
  const own = findImportMap(html);
  if (!own)
    return injectTagsAtHeadStart(
      html,
      `<script type="importmap">${JSON.stringify({ imports: ours })}</script>`
    );
  let map;
  try {
    map = JSON.parse(own.json);
  } catch {
    return html;
  }
  if (!map || typeof map !== "object") return html;
  const under = (path) => underBase(path, base);
  const moved = (entries = {}) => Object.fromEntries(
    Object.entries(entries).map(([key, target]) => [key, under(String(target))])
  );
  const merged = { ...map, imports: { ...ours, ...moved(map.imports) } };
  if (map.scopes)
    merged.scopes = Object.fromEntries(
      Object.entries(map.scopes).map(([scope, entries]) => [under(scope), moved(entries)])
    );
  return html.slice(0, own.start) + JSON.stringify(merged) + html.slice(own.end);
}

// src/helpers/authoredCode.ts
var TIMELINE_REGISTRY_SCRIPT = "<script>window.__timelines=window.__timelines||{};</script>";
var HANDLER_FRAME_TEMPLATE_OR_CHILD_COMPOSITION = /\son[a-z]+\s*=|<(iframe|frame|object|embed|template)\b|\sdata-composition-src\s*=/i;
var SCRIPT_SRC2 = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
function isStudioOwnScript(html, start) {
  if (html.startsWith(TIMELINE_REGISTRY_SCRIPT, start)) return true;
  const tag = html.slice(start, html.indexOf(">", start) + 1);
  if (tag.includes(RUNTIME_BOOTSTRAP_ATTR) || IMPORT_MAP_TYPE.test(tag)) return true;
  const src = SCRIPT_SRC2.exec(tag);
  return src !== null && isGsapCoreUrl((src[1] ?? src[2] ?? src[3] ?? "").replace(/&amp;/gi, "&"));
}
function hasAuthoredCode(html) {
  if (HANDLER_FRAME_TEMPLATE_OR_CHILD_COMPOSITION.test(html)) return true;
  return findStartTags3(html, "script").some((start) => !isStudioOwnScript(html, start));
}

// src/helpers/subComposition.ts
function rewriteRelativePaths(root, compPath, projectDir) {
  const assetExists = (path) => existsSync(join(projectDir, path));
  rewriteAssetPaths(
    root.querySelectorAll("[src], [href], [srcset]"),
    compPath,
    (el, attr) => el.getAttribute(attr),
    (el, attr, value) => el.setAttribute(attr, value),
    assetExists
  );
  rewriteInlineStyleAssetUrls(
    root.querySelectorAll("[style]"),
    compPath,
    (el) => el.getAttribute("style"),
    (el, value) => el.setAttribute("style", value),
    assetExists
  );
  for (const styleEl of root.querySelectorAll("style")) {
    styleEl.textContent = rewriteCssAssetUrls(styleEl.textContent || "", compPath, assetExists);
  }
}
function escapeLeadingDigitIdent(id) {
  return `\\${id.charCodeAt(0).toString(16)} ${id.slice(1)}`;
}
var REGEXP_SPECIALS = /[.*+?^${}()|[\]\\]/g;
function fixDigitLeadingIdSelectors(root) {
  const digitIds = /* @__PURE__ */ new Set();
  for (const el of root.querySelectorAll("[id]")) {
    const id = el.getAttribute("id");
    if (id && /^\d/.test(id)) digitIds.add(id);
  }
  if (digitIds.size === 0) return;
  for (const styleEl of root.querySelectorAll("style")) {
    let css = styleEl.textContent || "";
    for (const id of digitIds) {
      const pattern = new RegExp(`#${id.replace(REGEXP_SPECIALS, "\\$&")}(?![\\w-])`, "g");
      css = css.replace(pattern, `#${escapeLeadingDigitIdent(id)}`);
    }
    styleEl.textContent = css;
  }
}
function extractFullDocumentParts(rawHtml, compPath, projectDir) {
  const { document: doc } = parseHTML(rawHtml);
  dropAuthoredCompositionFiles(doc);
  const rewriteTargets = [doc.head, doc.body].filter(Boolean);
  for (const target of rewriteTargets) {
    rewriteRelativePaths(target, compPath, projectDir);
  }
  fixDigitLeadingIdSelectors(doc);
  const headContent = doc.head?.innerHTML ?? "";
  const bodyContent = doc.body?.innerHTML ?? "";
  const htmlEl = doc.documentElement;
  const htmlAttrs = extractElementAttrs(htmlEl);
  const bodyAttrs = doc.body ? extractElementAttrs(doc.body) : "";
  return { headContent, bodyContent, htmlAttrs, bodyAttrs };
}
function extractTemplate(rawComp) {
  const { document: doc } = parseHTML(rawComp);
  const template = firstHtmlTemplate(doc.querySelectorAll("template"));
  if (!template) return null;
  return {
    innerHtml: template.innerHTML,
    compositionId: template.getAttribute("data-composition-id")
  };
}
function escapeAttrValue(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}
function extractElementAttrs(el) {
  const parts = [];
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (attr.value === "") {
      parts.push(attr.name);
    } else {
      parts.push(`${attr.name}="${escapeAttrValue(attr.value)}"`);
    }
  }
  return parts.join(" ");
}
var NON_RENDERED_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "LINK", "META", "TEMPLATE", "NOSCRIPT"]);
function promoteTemplateCompositionId(templateCompositionId, body) {
  if (!templateCompositionId) return;
  if (body.querySelector("[data-composition-id]")) return;
  const root = Array.from(body.children).find((el) => !NON_RENDERED_TAGS.has(el.tagName));
  root?.setAttribute("data-composition-id", templateCompositionId);
}
function tagRootCompositionFile(bodyHtml, compPath) {
  const tag = firstCompositionIdTag(bodyHtml);
  if (!tag) return bodyHtml;
  if (bodyHtml.slice(tag.start, tag.end).includes("data-composition-file")) return bodyHtml;
  return bodyHtml.slice(0, tag.end) + ` data-composition-file="${escapeAttrValue(compPath)}"` + bodyHtml.slice(tag.end);
}
var TAG_OPENER = /<[a-zA-Z]/g;
var COMPOSITION_ID_ATTR = "data-composition-id=";
function firstCompositionIdTag(html) {
  TAG_OPENER.lastIndex = 0;
  for (let open = TAG_OPENER.exec(html); open; open = TAG_OPENER.exec(html)) {
    const close = html.indexOf(">", open.index);
    const tag = html.slice(open.index, close === -1 ? html.length : close);
    if (hasBoundedAttr(tag, COMPOSITION_ID_ATTR, 2)) {
      return close === -1 ? null : { start: open.index, end: close };
    }
    if (close === -1) return null;
    TAG_OPENER.lastIndex = close;
  }
  return null;
}
function hasBoundedAttr(tag, name, from) {
  for (let at = tag.indexOf(name, from); at !== -1; at = tag.indexOf(name, at + 1)) {
    if (!/\w/.test(tag[at - 1] ?? "")) return true;
  }
  return false;
}
var HEAD_OPENER = /<head/gi;
var HEAD_CLOSER = /<\/head>/gi;
function rootHeadContent(rootHtml) {
  HEAD_OPENER.lastIndex = 0;
  const open = HEAD_OPENER.exec(rootHtml);
  if (!open) return "";
  const gt = rootHtml.indexOf(">", open.index + open[0].length);
  if (gt === -1) return "";
  HEAD_CLOSER.lastIndex = gt + 1;
  const close = HEAD_CLOSER.exec(rootHtml);
  return close ? rootHtml.slice(gt + 1, close.index) : "";
}
function buildSubCompositionHtml(projectDir, compPath, runtimeUrl, baseHref, rawOverride, gsapBaseUrl) {
  if (!isCompositionPath(compPath)) return null;
  const compFile = resolveWithinProject2(projectDir, compPath);
  if (!compFile || !existsSync(compFile)) return null;
  const fileText = readFileSync(compFile, "utf-8");
  if (!isCompositionSource(fileText)) return null;
  const rawComp = rawOverride ?? fileText;
  let compHeadContent = "";
  let rewrittenContent;
  let htmlAttrs = "";
  let bodyAttrs = "";
  const template = extractTemplate(rawComp);
  if (template) {
    const { document: contentDoc } = parseHTML(
      `<!DOCTYPE html><html><head></head><body>${template.innerHtml}</body></html>`
    );
    rewriteRelativePaths(contentDoc, compPath, projectDir);
    fixDigitLeadingIdSelectors(contentDoc);
    promoteTemplateCompositionId(template.compositionId, contentDoc.body);
    rewrittenContent = contentDoc.body.innerHTML || template.innerHtml;
  } else if (isFullHtmlDocument(rawComp)) {
    const parts = extractFullDocumentParts(rawComp, compPath, projectDir);
    compHeadContent = parts.headContent;
    rewrittenContent = parts.bodyContent;
    htmlAttrs = parts.htmlAttrs;
    bodyAttrs = parts.bodyAttrs;
  } else {
    const { document: contentDoc } = parseHTML(
      `<!DOCTYPE html><html><head></head><body>${rawComp}</body></html>`
    );
    rewriteRelativePaths(contentDoc, compPath, projectDir);
    fixDigitLeadingIdSelectors(contentDoc);
    rewrittenContent = contentDoc.body.innerHTML || rawComp;
  }
  rewrittenContent = stripEmbeddedRuntimeScripts(rewrittenContent);
  const { document: scriptsDoc } = parseHTML(
    `<!DOCTYPE html><html><head></head><body>${rewrittenContent}</body></html>`
  );
  deferScriptsUntilFonts(scriptsDoc);
  chargeMountsTheBrowserFetches(projectDir, scriptsDoc);
  dropAuthoredCompositionFiles(scriptsDoc);
  rewrittenContent = scriptsDoc.body.innerHTML;
  rewrittenContent = tagRootCompositionFile(rewrittenContent, compPath);
  const indexPath = resolveWithinProject2(projectDir, "index.html");
  let headContent = "";
  if (indexPath && existsSync(indexPath))
    headContent = rootHeadContent(readFileSync(indexPath, "utf-8"));
  if (baseHref && !hasBaseElement(headContent)) {
    headContent = `<base href="${baseHref}">
${headContent}`;
  }
  if (compHeadContent) headContent += `
${compHeadContent}`;
  if (baseHref) {
    headContent = withRootPathsRelative(headContent, baseHref);
    rewrittenContent = withRootPathsRelative(rewrittenContent, baseHref);
  }
  headContent = stripEmbeddedRuntimeScripts(headContent);
  headContent += `
<script ${RUNTIME_BOOTSTRAP_ATTR2}="1" src="${runtimeUrl}"></script>`;
  if (!htmlHasGsapCore(headContent)) {
    const core = `<script src="${gsapCdnDist(void 0, gsapBaseUrl).replace(/&/g, "&amp;")}gsap.min.js"></script>`;
    headContent = insertGsapCoreBeforeHeadPlugin(headContent, core) ?? `${headContent}
${core}`;
  }
  const htmlOpen = htmlAttrs ? `<html ${htmlAttrs}>` : "<html>";
  const bodyOpen = bodyAttrs ? `<body ${bodyAttrs}>` : "<body>";
  return `<!DOCTYPE html>
${htmlOpen}
<head>
${headContent}
</head>
${bodyOpen}
${TIMELINE_REGISTRY_SCRIPT}
${rewrittenContent}
</body>
</html>`;
}
function mountedFileBytes(projectDir, src) {
  const file = resolveWithinProject2(projectDir, decodedUrlPath(src));
  if (!file) return 0;
  assertCompositionFileSize(file, src);
  try {
    const stats = statSync(file);
    return stats.isFile() ? stats.size : 0;
  } catch {
    return 0;
  }
}
function chargeMountsTheBrowserFetches(projectDir, doc) {
  const budget = new CompositionExpansionBudget();
  const bytesBySrc = /* @__PURE__ */ new Map();
  for (const host of doc.querySelectorAll("[data-composition-src]")) {
    const src = host.getAttribute("data-composition-src") ?? "";
    let bytes = bytesBySrc.get(src);
    if (bytes === void 0) {
      bytes = mountedFileBytes(projectDir, src);
      bytesBySrc.set(src, bytes);
    }
    budget.charge(src, bytes);
  }
}
function hasBaseElement(html) {
  return findStartTags4(html, "base").length > 0;
}

// src/helpers/previewReads.ts
import { readlinkSync } from "fs";
import { readlink } from "fs/promises";
import { dirname, join as join2, parse, relative, resolve } from "path";
import { parseHTML as parseHTML2 } from "@hyperframes/parsers/linkedom";
var ALWAYS_AFFECTS = ["hyperframes.json", ...STUDIO_SIGNATURE_MANIFEST_PATHS];
var MAX_PREVIEW_PATH_LENGTH = 4096;
var SHOW_ELEMENT = 1;
var REFERENCE = /\b(?:src|href|poster|data-composition-src)\s*=\s*(?:"([^"\n]*)"|'([^'\n]*)')|url\(\s*(?:"([^"\n]*)"|'([^'\n]*)'|([^"'\s)]+))/gi;
var REFERENCE_ATTRIBUTE = /\b(?:src|href|poster|data-composition-src)$/i;
var isElement = (node) => node.nodeType === 1;
var pathKey = process.platform === "darwin" || process.platform === "win32" ? (path) => resolve(path).toLowerCase() : (path) => resolve(path);
var readsByProject = /* @__PURE__ */ new Map();
var builtProjects = /* @__PURE__ */ new Set();
var projectKey = (projectDir) => pathKey(realFilePath(resolve(projectDir)));
var inReal = (realProject, projectDir, path) => join2(realProject, relative(resolve(projectDir), resolve(projectDir, path)));
var readLink = (path) => {
  try {
    return readlinkSync(path);
  } catch {
    return null;
  }
};
var readLinkOff = (path) => readlink(path).catch(() => null);
function* linksOnTheWay(path) {
  const passed = [];
  let at = parse(path).root;
  let rest = path.slice(at.length).split(/[\\/]+/);
  for (let hops = 0; rest.length > 0; ) {
    const part = rest.shift();
    if (!part || part === ".") continue;
    if (part === "..") {
      at = dirname(at);
      continue;
    }
    const next = join2(at, part);
    if (next.length > MAX_PREVIEW_PATH_LENGTH) return passed;
    const target = hops < 40 ? yield next : null;
    if (target === null) {
      at = next;
      continue;
    }
    hops++;
    passed.push(next);
    const root = parse(target).root;
    if (root) at = root;
    rest = [...target.slice(root.length).split(/[\\/]+/), ...rest];
  }
  passed.push(at);
  return passed;
}
function walkNow(walk) {
  let step = walk.next();
  while (!step.done) step = walk.next(readLink(step.value));
  return step.value;
}
async function walkOff(walk, readLink2) {
  let step = walk.next();
  while (!step.done) step = walk.next(await readLink2(step.value));
  return step.value;
}
function remember(realProject, read, links) {
  const key = pathKey(realProject);
  let reads = readsByProject.get(key);
  if (!reads) readsByProject.set(key, reads = /* @__PURE__ */ new Set());
  for (const found of [read, ...links]) {
    for (let path = pathKey(found); !reads.has(path); path = dirname(path)) reads.add(path);
  }
}
function recordPreviewRead(projectDir, filePath) {
  if (filePath.length > MAX_PREVIEW_PATH_LENGTH) return;
  const realProject = realFilePath(resolve(projectDir));
  const read = inReal(realProject, projectDir, filePath);
  if (read.length > MAX_PREVIEW_PATH_LENGTH) return;
  remember(realProject, read, walkNow(linksOnTheWay(read)));
}
async function recordPreviewReadsOff(projectDir, filePaths) {
  const realProject = await realFilePathOff(resolve(projectDir)).catch(
    () => realFilePath(resolve(projectDir))
  );
  const links = /* @__PURE__ */ new Map();
  const readLinkOnce = (path) => {
    let target = links.get(path);
    if (!target) links.set(path, target = readLinkOff(path));
    return target;
  };
  const pending2 = filePaths[Symbol.iterator]();
  const recordNext = async () => {
    for (let next = pending2.next(); !next.done; next = pending2.next()) {
      const filePath = next.value;
      if (filePath.length > MAX_PREVIEW_PATH_LENGTH) continue;
      const read = inReal(realProject, projectDir, filePath);
      if (read.length > MAX_PREVIEW_PATH_LENGTH) continue;
      remember(realProject, read, await walkOff(linksOnTheWay(read), readLinkOnce));
    }
  };
  await Promise.all(Array.from({ length: 16 }, recordNext));
}
function previewReferences(html) {
  const named = /* @__PURE__ */ new Set();
  const add = (reference) => {
    const url = reference.trim();
    if (!url || /^(?:[a-z][a-z0-9+.-]*:|[/#])/i.test(url)) return;
    const path = url.split(/[?#]/)[0] ?? "";
    let decoded = path;
    try {
      decoded = decodeURIComponent(path);
    } catch {
    }
    if (decoded && decoded.length <= MAX_PREVIEW_PATH_LENGTH) named.add(decoded);
  };
  const scan = (text) => {
    for (const match of text.matchAll(REFERENCE)) {
      add(match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? "");
    }
  };
  const scanElement = (element) => {
    for (const attribute of element.attributes) {
      if (REFERENCE_ATTRIBUTE.test(attribute.name)) add(attribute.value);
    }
    const style = element.getAttribute("style");
    if (style) scan(style);
    if (element.localName === "style" || element.localName === "script") {
      scan(element.textContent ?? "");
    }
  };
  const { document } = parseHTML2(html);
  for (const root of document.children) {
    scanElement(root);
    const elements = document.createTreeWalker(root, SHOW_ELEMENT);
    for (let node = elements.nextNode(); node; node = elements.nextNode()) {
      if (isElement(node)) scanElement(node);
    }
  }
  return named;
}
function recordPreviewBuilt(projectDir) {
  for (const path of ALWAYS_AFFECTS) recordPreviewRead(projectDir, path);
  builtProjects.add(projectKey(projectDir));
}
function affectsPreview(projectDir, changedPath) {
  return previewAffected(projectDir, [changedPath]).length > 0;
}
function previewAffected(projectDir, changedPaths) {
  const realProject = realFilePath(resolve(projectDir));
  const key = pathKey(realProject);
  if (!builtProjects.has(key)) return [...changedPaths];
  const reads = readsByProject.get(key);
  if (!reads) return [];
  return changedPaths.filter((path) => reads.has(pathKey(inReal(realProject, projectDir, path))));
}

// src/routes/preview.ts
import { referencedFontResponse } from "@hyperframes/share/referencedFont.mjs";
import { parseHTML as parseHTML5 } from "@hyperframes/parsers/linkedom";
import { createReadStream, existsSync as existsSync3, readFileSync as readFileSync2, statSync as statSync2 } from "fs";
import { readFile, stat as statFile } from "fs/promises";
import { stripSdrPngColourTags } from "@hyperframes/core/compiler/png-colour-tags";
import { Readable } from "stream";
import { join as join4, resolve as resolve2 } from "path";
import { createHash } from "crypto";
import {
  AFTER_FONTS_SCRIPT_TYPE,
  dropAuthoredCompositionFiles as dropAuthoredCompositionFiles2,
  INLINED_FILE_ATTR,
  RUNTIME_BOOTSTRAP_ATTR as RUNTIME_BOOTSTRAP_ATTR5,
  insertBeforeCloseTag as insertBeforeCloseTag2,
  insertRuntimeTag,
  stripEmbeddedRuntimeScripts as stripEmbeddedRuntimeScripts2
} from "@hyperframes/core/compiler";
import {
  CAPTURE_STILLS,
  STUDIO_PREVIEW_CAPTURE_MODE,
  STUDIO_PREVIEW_MARK_META,
  STUDIO_PREVIEW_ERROR_KINDS,
  STUDIO_PREVIEW_ERRORS as STUDIO_PREVIEW_ERRORS2,
  STUDIO_PREVIEW_ERROR_MESSAGE,
  PREVIEW_FOR_ANOTHER_SITE_META
} from "@hyperframes/core/studio-preview-mark";
import {
  PREVIEW_PROXY_BOX_PARAM,
  PREVIEW_PROXY_LIGHT_PARAM,
  PREVIEW_PROXY_PRIORITY_HEADER,
  PREVIEW_PROXY_PROGRESS_HEADER,
  PREVIEW_PROXY_RETRY_PARAM,
  PREVIEW_PROXY_STILL_PARAM,
  parsePreviewProxyBox,
  parseProxyPriorityHeader
} from "@hyperframes/core";
import {
  GSAP_BASE_URL_META,
  GSAP_PLUGIN_LOAD_ATTR,
  NO_PATH_TWEEN_META,
  gsapCdnDist as gsapCdnDist2,
  motionPathBesideGsap,
  previewMotionPathSrc,
  namesMotionPath,
  normalizeGsapBaseUrl,
  normalizeGsapLocalRoot
} from "@hyperframes/core/gsap-cdn";
import {
  findStartTags as findStartTags7,
  headContentStart as headContentStart3,
  injectTagsAtHeadStart as injectTagsAtHeadStart2
} from "@hyperframes/core/compiler/html-document";

// src/helpers/subCompositionBuild.ts
import { existsSync as existsSync2 } from "fs";
import { dirname as dirname2, join as join3 } from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { Worker } from "worker_threads";
import { STUDIO_PREVIEW_PAGE_DEADLINE_MS } from "@hyperframes/core/studio-preview-mark";
var SubCompositionDeadlineError = class extends Error {
  queued;
  constructor(compPath, queued = false) {
    super(`${compPath} took too long to build`);
    this.name = "SubCompositionDeadlineError";
    this.queued = queued;
  }
};
var SUB_COMPOSITION_DEADLINE_MS = 3e4;
var ROOT_PREVIEW_DEADLINE_MS = STUDIO_PREVIEW_PAGE_DEADLINE_MS;
function workerEntry() {
  const here = dirname2(fileURLToPath(import.meta.url));
  const built = join3(here, "subCompositionWorker.js");
  if (existsSync2(built)) return pathToFileURL(built);
  const source = process.versions.bun ? "subCompositionWorker.ts" : "subCompositionWorker.dev.mjs";
  return pathToFileURL(join3(here, source));
}
var pending = /* @__PURE__ */ new Map();
var worker = null;
var running = null;
var nextId = 0;
function handOverNext() {
  if (running !== null) return;
  for (const [id, { job, deadline }] of pending) {
    running = id;
    worker ??= startWorker();
    worker.postMessage({ id, job, timeLeftMs: deadline - performance.now() });
    return;
  }
}
function startWorker() {
  const started = new Worker(workerEntry());
  started.on(
    "message",
    ({ id, result, error }) => {
      const job = untrack(id);
      handOverNext();
      if (!job) return;
      if (error !== void 0) job.reject(new Error(error));
      else job.resolve(result);
    }
  );
  started.on(
    "error",
    (error) => replace(started, error instanceof Error ? error : new Error(String(error)))
  );
  started.on("exit", (code) => replace(started, new Error(`the build worker exited (${code})`)));
  return started;
}
function holdHostWhileBusy() {
  if (pending.size === 0) worker?.unref();
  else worker?.ref();
}
function track(id, job) {
  pending.set(id, job);
  holdHostWhileBusy();
}
function untrack(id) {
  const job = pending.get(id);
  if (!job) return void 0;
  pending.delete(id);
  if (running === id) running = null;
  clearTimeout(job.timer);
  holdHostWhileBusy();
  return job;
}
function replace(from, failed) {
  if (worker !== from) return;
  worker = null;
  running = null;
  void from.terminate();
  if (failed) for (const id of [...pending.keys()]) untrack(id)?.reject(failed);
  handOverNext();
}
function runOffThread(job, deadline, compPath) {
  const id = nextId++;
  return new Promise((resolve3, reject) => {
    const timer = setTimeout(
      () => {
        const wasRunning = running === id;
        untrack(id);
        reject(new SubCompositionDeadlineError(compPath, !wasRunning));
        if (wasRunning && worker) replace(worker);
      },
      Math.max(0, deadline - performance.now())
    );
    timer.unref?.();
    track(id, { job, deadline, resolve: resolve3, reject, timer });
    handOverNext();
  });
}
function withinDeadline(work, deadline, compPath) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new SubCompositionDeadlineError(compPath)),
      Math.max(0, deadline - performance.now())
    );
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

// src/routes/preview.ts
import { ensureHfIds } from "@hyperframes/parsers/hf-ids";

// src/helpers/variablesPayload.ts
var VARIABLES_PAYLOAD_ERROR = "variables must be a JSON object of {variableId: value}";
function isVariablesPayload(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/helpers/previewVariables.ts
import { headContentStart } from "@hyperframes/core/compiler/html-document";
function injectPreviewVariables(html, values) {
  const json = JSON.stringify(values).replace(/</g, "\\u003c");
  const tag = `<script data-hf-preview-variables>window.__hfVariables=${json};</script>`;
  const at = headContentStart(html);
  return html.slice(0, at) + tag + html.slice(at);
}

// src/helpers/previewErrorPage.ts
import { RUNTIME_BOOTSTRAP_ATTR as RUNTIME_BOOTSTRAP_ATTR3 } from "@hyperframes/core/compiler";
import {
  refusedPreviewMessage,
  STUDIO_PREVIEW_ERRORS,
  STUDIO_PREVIEW_RETRY_AFTER
} from "@hyperframes/core/studio-preview-mark";
var htmlText = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var previewRuntimeTag = (runtimeUrl) => `<script ${RUNTIME_BOOTSTRAP_ATTR3}="1" src="${runtimeUrl}"></script>`;
function previewRefusalPage(message, runtimeUrl, retryAfterS) {
  const script = JSON.stringify(message).replace(/</g, "\\u003c");
  const retry = retryAfterS === void 0 ? "" : `window.${STUDIO_PREVIEW_RETRY_AFTER}=${retryAfterS};`;
  return `<!doctype html><meta charset="utf-8"><script>window.${STUDIO_PREVIEW_ERRORS}=[${script}];${retry}</script>${previewRuntimeTag(runtimeUrl)}<p>${htmlText(message)}</p>`;
}
function retryAfterSeconds(header) {
  return header !== null && /^\d{1,4}$/.test(header.trim()) ? Number(header.trim()) : void 0;
}
function previewErrorPage(status, runtimeUrl, retryAfterS) {
  return previewRefusalPage(refusedPreviewMessage(status), runtimeUrl, retryAfterS);
}

// src/helpers/previewDocumentTickets.ts
import { randomBytes } from "crypto";
import { RUNTIME_BOOTSTRAP_ATTR as RUNTIME_BOOTSTRAP_ATTR4 } from "@hyperframes/core/compiler";
import {
  headContentStart as headContentStart2,
  tagsOutsideCommentsAndRawText
} from "@hyperframes/core/compiler/html-document";
import { PREVIEW_DOCUMENT_HANDOFF } from "@hyperframes/core/studio-preview-mark";
var PREVIEW_DOCUMENT_PARAM = "hf-doc";
var TICKET_TTL_MS = 6e4;
var token = () => randomBytes(32).toString("base64url");
function createPreviewDocumentTickets(now = () => Date.now()) {
  const open = /* @__PURE__ */ new Map();
  const mint = () => {
    for (const [ticket2, entry] of open) if (entry.until < now()) open.delete(ticket2);
    const ticket = token();
    const secret = token();
    open.set(ticket, { secret, until: now() + TICKET_TTL_MS });
    return { ticket, secret };
  };
  const spend = (ticket) => {
    const entry = open.get(ticket);
    open.delete(ticket);
    return entry && entry.until >= now() ? entry.secret : null;
  };
  return { mint, spend };
}
function frameDocumentLoad(headers) {
  const dest = headers.get("sec-fetch-dest");
  return dest === null ? !!headers.get("accept")?.includes("text/html") : dest === "iframe";
}
var HANDLER_ATTR = /[\s"'/]on[a-z]+\s*=/i;
var NON_SYNC_RUNTIME_ATTR = /[\s/](?:async|defer|nomodule|type)\b/i;
var SRC_ATTR = /[\s/]src\s*=/i;
var CSP_META_ATTR = /[\s"'/]http-equiv\s*=\s*(?:"[^"]*(?:content-security-policy|&#)[^"]*"|'[^']*(?:content-security-policy|&#)[^']*'|[^\s>]*(?:content-security-policy|&#)[^\s>]*)/i;
var CLOSING_SCRIPT = /^\s*<\/script\s*>/i;
var jsString = (value) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/\//g, "\\u002f").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
function handoffScript(secret) {
  const key = jsString(PREVIEW_DOCUMENT_HANDOFF);
  return `<script>(function(s){var c=document.currentScript;if(c)c.remove();var k=${key};Object.defineProperty(window,k,{configurable:true,value:function(){var v=s;s=null;delete window[k];return v}})})(${jsString(secret)})</script>`;
}
function wipeScript() {
  const key = jsString(PREVIEW_DOCUMENT_HANDOFF);
  return `<script>(function(){var c=document.currentScript;if(c)c.remove();var k=${key},t=window[k];if(typeof t==="function")t();delete window[k]})()</script>`;
}
function syncRuntimeEnd(html, start, endAfterBracket) {
  const stripped = html.slice(start, endAfterBracket).replace(/"[^"]*"|'[^']*'/g, '""');
  if (!SRC_ATTR.test(stripped) || NON_SYNC_RUNTIME_ATTR.test(stripped)) return -1;
  const close = CLOSING_SCRIPT.exec(html.slice(endAfterBracket));
  return close ? endAfterBracket + close[0].length : -1;
}
function hasCspMeta(html) {
  for (const tag of tagsOutsideCommentsAndRawText(html)) {
    if (!tag.closing && tag.lowercaseName === "meta" && CSP_META_ATTR.test(html.slice(tag.start, tag.endAfterBracket))) {
      return true;
    }
  }
  return false;
}
function findRuntimeSpan(html, head) {
  const runtimeTag = `<script ${RUNTIME_BOOTSTRAP_ATTR4}="1"`;
  for (const tag of tagsOutsideCommentsAndRawText(html)) {
    if (tag.closing) continue;
    if (HANDLER_ATTR.test(html.slice(tag.start, tag.endAfterBracket))) return null;
    if (tag.start < head || !html.startsWith(runtimeTag, tag.start)) continue;
    const end = syncRuntimeEnd(html, tag.start, tag.endAfterBracket);
    return end === -1 ? null : { start: tag.start, end };
  }
  return null;
}
function withDocumentSecret(html, secret) {
  const head = headContentStart2(html);
  if (HANDLER_ATTR.test(html.slice(0, head)) || hasCspMeta(html)) return html;
  const span = findRuntimeSpan(html, head);
  if (!span) return html;
  return `${html.slice(0, span.start)}${handoffScript(secret)}${html.slice(span.start, span.end)}${wipeScript()}${html.slice(span.end)}`;
}

// src/routes/preview.ts
import { isCompositionTooLargeError } from "@hyperframes/core/compiler/composition-size-limit";

// src/helpers/lazyPreviewImages.ts
import { findStartTags as findStartTags5 } from "@hyperframes/core/compiler/html-document";
import { parseHTML as parseHTML3 } from "@hyperframes/parsers/linkedom";
import { STUDIO_PREVIEW_LAZY_ATTR } from "@hyperframes/core/studio-preview-mark";
function startsAfterZero(el) {
  for (let node = el; node; node = node.parentElement) {
    if (Number(node.getAttribute("data-start")) > 0) return true;
  }
  return false;
}
var hasLoading = (img) => Array.from(img.attributes).some((attr) => attr.name.toLowerCase() === "loading");
function lazyPreviewImages(html) {
  if (!/<!doctype|<html[\s>]/i.test(html)) return html;
  const tags = findStartTags5(html, "img");
  if (tags.length === 0) return html;
  const images = [...parseHTML3(html).document.querySelectorAll("img")];
  if (tags.length !== images.length) return html;
  const parts = [];
  let from = 0;
  images.forEach((img, i) => {
    if (hasLoading(img) || !startsAfterZero(img)) return;
    const at = (tags[i] ?? 0) + 4;
    parts.push(html.slice(from, at), ` loading="lazy" ${STUDIO_PREVIEW_LAZY_ATTR}`);
    from = at;
  });
  parts.push(html.slice(from));
  return parts.join("");
}

// src/helpers/captureVideos.ts
import { findStartTags as findStartTags6 } from "@hyperframes/core/compiler/html-document";
import { parseHTML as parseHTML4 } from "@hyperframes/parsers/linkedom";
var OTHER_HOST = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
var isOtherHost = (el) => OTHER_HOST.test(el.getAttribute("src")?.trim() ?? "");
var isProjectVideo = (video) => !video.hasAttribute("crossorigin") && !isOtherHost(video) && ![...video.querySelectorAll("source")].some(isOtherHost);
function corsProjectVideos(html) {
  const tags = findStartTags6(html, "video");
  if (tags.length === 0) return html;
  const videos = [...parseHTML4(html).document.querySelectorAll("video")];
  if (tags.length !== videos.length) return html;
  const parts = [];
  let from = 0;
  videos.forEach((video, i) => {
    if (!isProjectVideo(video)) return;
    const at = (tags[i] ?? 0) + "<video".length;
    parts.push(html.slice(from, at), ' crossorigin="anonymous"');
    from = at;
  });
  parts.push(html.slice(from));
  return parts.join("");
}

// src/helpers/jobSlots.ts
var JobAbandonedError = class extends Error {
  constructor() {
    super("job abandoned before it started");
    this.name = "JobAbandonedError";
  }
};
var JobQueueFullError = class extends Error {
  constructor() {
    super("job queue is full; retry shortly");
    this.name = "JobQueueFullError";
  }
};
function createJobSlots(limit, maxWaiting = Number.POSITIVE_INFINITY) {
  let running2 = 0;
  const waiting = [];
  const acquire = (signal) => new Promise((resolve3, reject) => {
    if (signal?.aborted) return reject(new JobAbandonedError());
    if (running2 < limit) {
      running2++;
      return resolve3();
    }
    if (waiting.length >= maxWaiting) return reject(new JobQueueFullError());
    const leave = () => {
      waiting.splice(waiting.indexOf(start), 1);
      reject(new JobAbandonedError());
    };
    const start = () => {
      signal?.removeEventListener("abort", leave);
      resolve3();
    };
    waiting.push(start);
    signal?.addEventListener("abort", leave, { once: true });
  });
  const release = () => {
    const next = waiting.shift();
    if (next) next();
    else running2--;
  };
  return async function run(job, signal) {
    await acquire(signal);
    try {
      return await job();
    } finally {
      release();
    }
  };
}

// src/routes/preview.ts
var PROJECT_SIGNATURE_META = "hyperframes-project-signature";
var runStillJob = createJobSlots(4, 16);
function unbuiltMainHtml(html) {
  const stamped = ensureHfIds(html);
  if (!/data-composition-file/i.test(stamped)) return stamped;
  const { document } = parseHTML5(stamped);
  dropAuthoredCompositionFiles2(document);
  return document.toString();
}
function escapeGsapUrl(url) {
  return url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}
function gsapScriptTag(file, baseUrl) {
  return `<script src="${escapeGsapUrl(gsapCdnDist2(void 0, baseUrl) + file)}"></script>`;
}
function injectProjectSignature(html, signature) {
  const tag = `<meta name="${PROJECT_SIGNATURE_META}" content="${signature}">`;
  if (html.includes(`name="${PROJECT_SIGNATURE_META}"`)) {
    return html.replace(
      new RegExp(`<meta\\s+name=["']${PROJECT_SIGNATURE_META}["'][^>]*>`, "i"),
      tag
    );
  }
  return insertBeforeCloseTag2(html, "head", `${tag}
`) ?? `${tag}
${html}`;
}
function readStudioMotionManifestContent(projectDir) {
  const manifestPath = join4(projectDir, STUDIO_MOTION_PATH);
  if (!existsSync3(manifestPath)) return "";
  try {
    return readFileSync2(manifestPath, "utf-8");
  } catch {
    return "";
  }
}
function parseStudioMotionManifestContent(content) {
  try {
    const parsed = JSON.parse(content);
    const motions = Array.isArray(parsed.motions) ? parsed.motions : [];
    return {
      hasMotion: motions.length > 0,
      hasCustomEase: motions.some((motion) => Boolean(motion?.customEase))
    };
  } catch {
    return { hasMotion: false, hasCustomEase: false };
  }
}
function withPreviewRuntime(html, runtimeUrl) {
  return insertRuntimeTag(stripEmbeddedRuntimeScripts2(html), previewRuntimeTag(runtimeUrl), true);
}
function injectScriptTagIntoHead(html, scriptTag) {
  return insertBeforeCloseTag2(html, "head", `${scriptTag}
`) ?? `${scriptTag}
${html}`;
}
function htmlHasCustomEase(html) {
  return /<script\b[^>]*src=["'][^"']*CustomEase/i.test(html) || /\bwindow\.CustomEase\b/.test(html) || /\bCustomEase\s*=\s*/.test(html);
}
function htmlUsesMotionPath(html) {
  return namesMotionPath(html);
}
var SCRIPT_SRC_ATTR = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
var GSAP_ON_ITS_CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@[\d.]+\/dist\/[\w.-]+\.js$/;
var PROJECT_PREVIEW_BASE = /<base\b[^>]*\shref\s*=\s*["']\/api\/projects\/[^/"']+\/preview\/["']/i;
var MAX_READ_SCRIPT_BYTES = 4 * 1024 * 1024;
var SCRIPT_SCAN_MS = 1e3;
var MAX_SCANNED_SCRIPTS = 64;
var SCRIPT_READS_IN_FLIGHT = 8;
var projectFiles = {
  resolve: resolveExistingProjectFileOff,
  read: (file, signal) => readFile(file, { encoding: "utf-8", signal })
};
async function fileNamesNoPath(file, files, signal) {
  const info = await statFile(file);
  if (!info.isFile() || info.size > MAX_READ_SCRIPT_BYTES || signal.aborted) return false;
  return !namesMotionPath(await files.read(file, signal));
}
function scriptTagAnswer(tag) {
  if (tag.includes(RUNTIME_BOOTSTRAP_ATTR5)) return true;
  if (/\stype\s*=\s*["']?module\b/i.test(tag)) return false;
  const match = SCRIPT_SRC_ATTR.exec(tag);
  if (!match) return true;
  const src = (match[1] ?? match[2] ?? match[3] ?? "").replace(/&amp;/gi, "&");
  if (GSAP_ON_ITS_CDN.test(src)) return true;
  return /^(?:[a-z][\w+.-]*:|\/)/i.test(src) ? false : { src };
}
async function inPool(items, size, signal, work) {
  const pending2 = items[Symbol.iterator]();
  const worker2 = async () => {
    for (let next = pending2.next(); !next.done && !signal.aborted; next = pending2.next()) {
      await work(next.value);
    }
  };
  await Promise.all(Array.from({ length: size }, worker2));
}
async function provesNoPathTween(html, projectDir, requestDeadline = Number.POSITIVE_INFINITY, files = projectFiles) {
  if (namesMotionPath(html) || /\sdata-composition-src\s*=/i.test(html)) return false;
  if ((html.match(/<base\b/gi) ?? []).length !== 1 || !PROJECT_PREVIEW_BASE.test(html))
    return false;
  const now = performance.now();
  const deadline = now + Math.min(SCRIPT_SCAN_MS, (requestDeadline - now) / 2);
  if (deadline <= now) return false;
  const tags = findStartTags7(html, "script");
  if (tags.length > MAX_SCANNED_SCRIPTS) return false;
  const srcs = /* @__PURE__ */ new Set();
  for (const start of tags) {
    const answer = scriptTagAnswer(html.slice(start, html.indexOf(">", start) + 1));
    if (answer === false) return false;
    if (answer !== true) srcs.add(answer.src);
  }
  const scan = new AbortController();
  const byFile = /* @__PURE__ */ new Map();
  const check = async (src) => {
    const file = await files.resolve(projectDir, decodeURIComponent(src.split(/[?#]/)[0]));
    if (file === null) return false;
    let answer = byFile.get(file);
    if (!answer) byFile.set(file, answer = fileNamesNoPath(file, files, scan.signal));
    return answer;
  };
  const stopUnlessNoPath = async (src) => {
    if (!await check(src).catch(() => false)) scan.abort();
  };
  try {
    await withinDeadline(
      inPool(srcs, SCRIPT_READS_IN_FLIGHT, scan.signal, stopUnlessNoPath),
      deadline,
      "scripts"
    );
    return !scan.signal.aborted;
  } catch {
    return false;
  } finally {
    scan.abort();
  }
}
function htmlHasMotionPathPlugin(html) {
  return /<script\b[^>]*src=["'][^"']*MotionPathPlugin/i.test(html) || /\bwindow\.MotionPathPlugin\b/.test(html) || /\bMotionPathPlugin\s*=\s*/.test(html);
}
var PREVIEW_DOCUMENT = "http://preview.invalid/preview";
function pluginTagSrc(html, gsapFile, mirror) {
  const baseHref = parseHTML5(html).document.querySelector("base[href]")?.getAttribute("href");
  const baseUrl = new URL(
    baseHref && URL.canParse(baseHref, PREVIEW_DOCUMENT) ? baseHref : "",
    PREVIEW_DOCUMENT
  );
  const href = previewMotionPathSrc({
    gsapFile,
    mirror,
    documentUrl: PREVIEW_DOCUMENT,
    baseUrl: baseUrl.href,
    pageOwned: true
  });
  if (!href || !mirror) return href && gsapFile && motionPathBesideGsap(gsapFile);
  const own = new URL(PREVIEW_DOCUMENT).origin;
  if (new URL(href).origin !== own) return href;
  return baseUrl.origin === own ? href.slice(own.length) : null;
}
function injectMotionPathPluginIfNeeded(html, mirror = null) {
  if (!htmlUsesMotionPath(html) || htmlHasMotionPathPlugin(html)) return html;
  const gsap = findGsapCoreScript(html);
  const src = pluginTagSrc(html, gsap?.src ?? null, mirror);
  if (!src) return html;
  if (!gsap) return injectScriptTagIntoHead(html, `<script src="${escapeGsapUrl(src)}"></script>`);
  const ordering = `${gsap.type ? ` type="${gsap.type}"` : ""}${gsap.defer ? " defer" : ""}`;
  const pluginTag = `<script${ordering} src="${escapeGsapUrl(src)}"></script>`;
  return html.slice(0, gsap.end) + "\n" + pluginTag + html.slice(gsap.end);
}
function findGsapCoreScript(html) {
  const scripts = [...parseHTML5(html).document.querySelectorAll("script")];
  const starts = findStartTags7(html, "script");
  if (starts.length !== scripts.length) return null;
  const fileOf = (attributes2) => attributes2.get("src") ?? attributes2.get(INLINED_FILE_ATTR) ?? "";
  const at = scripts.findIndex((script) => isGsapCoreUrl(fileOf(lowerCaseAttributes(script))));
  if (at === -1) return null;
  const attributes = lowerCaseAttributes(scripts[at]);
  const end = scriptCloseEnd(html, starts[at]);
  if (end === 0) return null;
  return {
    src: fileOf(attributes),
    type: attributes.get("type") ?? null,
    defer: attributes.has("defer"),
    end
  };
}
function lowerCaseAttributes(el) {
  return new Map([...el.attributes].map((a) => [a.name.toLowerCase(), a.value]));
}
function scriptCloseEnd(html, start) {
  const close = /<\/script/gi;
  close.lastIndex = start;
  const closeAt = close.exec(html)?.index;
  return closeAt === void 0 ? 0 : html.indexOf(">", closeAt) + 1;
}
function injectStudioMotionDependencies(html, manifestContent, baseUrl) {
  const manifest = parseStudioMotionManifestContent(manifestContent);
  if (!manifest.hasMotion) return html;
  let next = html;
  if (!htmlHasGsapCore(next)) {
    const core = gsapScriptTag("gsap.min.js", baseUrl);
    next = insertGsapCoreBeforeHeadPlugin(next, core) ?? injectScriptTagIntoHead(next, core);
  }
  if (manifest.hasCustomEase && !htmlHasCustomEase(next)) {
    next = injectScriptTagIntoHead(next, gsapScriptTag("CustomEase.min.js", baseUrl));
  }
  return next;
}
function readStudioMotion(projectDir, activeCompositionPath) {
  const manifestContent = readStudioMotionManifestContent(projectDir);
  const script = createStudioMotionRenderBodyScript(manifestContent, {
    activeCompositionPath
  });
  return script ? { manifestContent, script } : null;
}
function injectStudioMotionScript(html, script) {
  const tag = `<script type="${AFTER_FONTS_SCRIPT_TYPE}">${script.replace(/<\/script/gi, "<\\/script")}</script>`;
  return insertBeforeCloseTag2(html, "body", tag) ?? `${html}${tag}`;
}
var GSAP_FALLBACK_ATTR = "data-hf-gsap-fallback";
function gsapCdnFallbackScript(baseUrl) {
  return `<script ${GSAP_FALLBACK_ATTR}>
(function(){
  var cdnBase=${scriptJson(gsapCdnDist2(void 0, baseUrl))};
  var loaded={};
  function loadFallback(file){
    if(loaded[file])return loaded[file];
    return loaded[file]=new Promise(function(ok,fail){
      var s=document.createElement("script");
      s.src=cdnBase+file;s.hfGsapFallback=true;s.onload=ok;s.onerror=fail;
      document.head.appendChild(s);
    });
  }
  document.addEventListener("error",function(e){
    var t=e.target;
    if(!t||t.tagName!=="SCRIPT"||!t.src||t.hfGsapFallback||(t.hasAttribute&&t.hasAttribute(${scriptJson(GSAP_PLUGIN_LOAD_ATTR)})))return;
    var m=t.src.match(/gsap[^/]*\\/dist\\/(.+\\.js)/);
    if(m)loadFallback(m[1]).catch(function(){
      reportError(new Error("GSAP could not load from "+t.src+" or "+cdnBase+m[1]+", so this preview's animations will not play."));
    });
  },true);
})();
</script>`;
}
function injectGsapCdnFallback(html, baseUrl) {
  if (html.includes(GSAP_FALLBACK_ATTR)) return html;
  const at = headContentStart3(html);
  return html.slice(0, at) + gsapCdnFallbackScript(baseUrl) + html.slice(at);
}
function parsePreviewVariablesParam(raw) {
  if (raw === void 0 || raw === "") return { ok: true, values: null };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "variables must be valid JSON" };
  }
  if (!isVariablesPayload(parsed)) {
    return { ok: false, error: VARIABLES_PAYLOAD_ERROR };
  }
  return { ok: true, values: parsed };
}
function variablesEtagSalt(raw) {
  if (!raw) return "";
  return `:vars:${createHash("sha1").update(raw).digest("hex").slice(0, 12)}`;
}
function previewVariablesFromRequest(rawVariables) {
  const parse2 = parsePreviewVariablesParam(rawVariables);
  if (!parse2.ok) return { error: parse2.error };
  return { raw: rawVariables, values: parse2.values };
}
var PREVIEW_CAPTURE_PARAM = "hf-capture";
var PREVIEW_PROXY_PARAM = "hf-proxy";
function scriptJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
var earlyErrorsScript = (runtimeUrl) => `<script>(function(){var seen=window.${STUDIO_PREVIEW_ERRORS2}=[],kinds=window.${STUDIO_PREVIEW_ERROR_KINDS}=[],known={SyntaxError:1,TypeError:1,ReferenceError:1,RangeError:1},runtime=${scriptJson(new URL(runtimeUrl, "http://x").pathname)};
addEventListener("error",function(e){var message=e.message||String(e);seen.push(message);
if(!document.querySelector('meta[name="${PREVIEW_FOR_ANOTHER_SITE_META}"]'))try{parent.postMessage({source:"hf-preview",type:"${STUDIO_PREVIEW_ERROR_MESSAGE}",message:message},"*")}catch(_){}
var name=e.error&&e.error.constructor&&e.error.constructor.name,path="";
try{var url=e.filename&&new URL(e.filename,window.location.href);if(url&&url.origin===window.location.origin)path=url.pathname}catch(_){}
kinds.push({name:known[name]===1?name:"other",origin:!path?"unknown":path===runtime?"runtime":path.indexOf("/api/projects/")===0?"project":"studio"})});})();</script>`;
function injectStudioPreviewAugmentations(html, runtimeUrl, signature, projectDir, activeCompositionPath, options) {
  const studioMotion = readStudioMotion(projectDir, activeCompositionPath);
  const noTimelineToCome = options.capture && !studioMotion && !hasAuthoredCode(html) ? `<meta name="${THUMBNAIL_NO_AUTHORED_CODE_META}">` : "";
  const marked = options.capture ? injectTagsAtHeadStart2(
    options.sandboxedCapture ? corsProjectVideos(html) : html,
    `<meta name="${STUDIO_PREVIEW_MARK_META}" content="${STUDIO_PREVIEW_CAPTURE_MODE}">${noTimelineToCome}`
  ) : injectTagsAtHeadStart2(
    lazyPreviewImages(html),
    `<meta name="${STUDIO_PREVIEW_MARK_META}">${earlyErrorsScript(runtimeUrl)}`
  );
  const withFallback = injectGsapCdnFallback(
    injectProjectSignature(
      injectTagsAtHeadStart2(
        marked,
        (options.gsapMirror ? `<meta name="${GSAP_BASE_URL_META}" content="${escapeGsapUrl(options.gsapMirror)}">` : "") + (!studioMotion && options.pathFree ? `<meta name="${NO_PATH_TWEEN_META}">` : "")
      ),
      signature
    ),
    options.gsapBaseUrl
  );
  const withMotionDependencies = studioMotion ? injectStudioMotionDependencies(
    withFallback,
    studioMotion.manifestContent,
    options.gsapBaseUrl
  ) : withFallback;
  const withPlugin = injectMotionPathPluginIfNeeded(
    withMotionDependencies,
    options.gsapMirror ?? null
  );
  return studioMotion ? injectStudioMotionScript(withPlugin, studioMotion.script) : withPlugin;
}
async function transformPreviewHtml(html, adapter, project, activeCompositionPath) {
  if (!adapter.transformPreviewHtml) return html;
  try {
    return await adapter.transformPreviewHtml({
      html,
      project,
      activeCompositionPath
    });
  } catch (err) {
    console.warn("[Studio] preview transform failed, using original HTML:", err);
    return html;
  }
}
function resolveProjectMainHtml(projectDir, projectId) {
  const indexPath = join4(projectDir, "index.html");
  const blockHtmlPath = join4(projectDir, `${projectId}.html`);
  recordPreviewRead(projectDir, indexPath);
  recordPreviewRead(projectDir, blockHtmlPath);
  const existsAndNotPrivate = (file) => existsSync3(file) && !isPrivateProjectFile(projectDir, file);
  if (existsAndNotPrivate(indexPath)) {
    return {
      html: readFileSync2(indexPath, "utf-8"),
      compositionPath: "index.html"
    };
  }
  if (existsAndNotPrivate(blockHtmlPath)) {
    return {
      html: readFileSync2(blockHtmlPath, "utf-8"),
      compositionPath: `${projectId}.html`
    };
  }
  return null;
}
var PREVIEW_BUNDLE_OPTIONS = {
  runtime: "placeholder",
  inlineAssets: false,
  staticGuard: false,
  sceneParts: true
};
var previewBaseHref = (projectId) => `/api/projects/${encodeURIComponent(projectId)}/preview/`;
var withPreviewBase = (html, projectId) => {
  const base = previewBaseHref(projectId);
  const mapped = withRootImportMap(withRootPathsRelative(html, base), base);
  return hasBaseElement(mapped) ? mapped : injectTagsAtHeadStart2(mapped, `<base href="${base}">`);
};
function resolvePreviewGsap(adapter) {
  const configured = process.env.HYPERFRAMES_GSAP_BASE_URL;
  if (configured?.trim() || !adapter.gsapLocalRoot) {
    try {
      const gsapBaseUrl2 = normalizeGsapBaseUrl(configured);
      return { gsapBaseUrl: gsapBaseUrl2, gsapMirror: configured?.trim() ? gsapBaseUrl2 : null };
    } catch (cause) {
      throw new Error(
        "Invalid HYPERFRAMES_GSAP_BASE_URL: use an absolute HTTPS npm mirror root (plain HTTP only for localhost) without credentials, query, or fragment",
        { cause }
      );
    }
  }
  const gsapBaseUrl = normalizeGsapLocalRoot(adapter.gsapLocalRoot);
  return { gsapBaseUrl, gsapMirror: gsapBaseUrl };
}
function registerPreviewRoutes(api, adapter, {
  sandboxThumbnailCaptures = false,
  subCompositionDeadlineMs
} = {}) {
  const { gsapBaseUrl, gsapMirror } = resolvePreviewGsap(adapter);
  const gsapSource = `${gsapBaseUrl}|${gsapMirror ?? "unset"}`;
  const gsapEtagSalt = `:gsap:${createHash("sha1").update(gsapSource).digest("hex").slice(0, 12)}`;
  const previewCacheHeaders = (etag) => ({
    "Cache-Control": "private, no-cache",
    ETag: etag
  });
  const tickets = createPreviewDocumentTickets();
  api.get(
    "/projects/:id/preview-ticket",
    (c) => c.json(tickets.mint(), 200, { "Cache-Control": "no-store" })
  );
  const ticketed = (c) => {
    const ticket = c.req.query(PREVIEW_DOCUMENT_PARAM);
    if (ticket === void 0 || !frameDocumentLoad(c.req.raw.headers)) return null;
    const secret = tickets.spend(ticket);
    return (html) => c.html(secret ? withDocumentSecret(html, secret) : html, 200, {
      "Cache-Control": "no-store"
    });
  };
  const mediaCodecProbeCache = resolvePreviewMediaCodecProbeCache(adapter);
  const builtPreviews = /* @__PURE__ */ new Map();
  const rememberPreview = (key, html) => {
    builtPreviews.delete(key);
    builtPreviews.set(key, html);
    if (builtPreviews.size > 4) builtPreviews.delete(builtPreviews.keys().next().value);
  };
  const previewBuilds = /* @__PURE__ */ new Map();
  async function buildPreview(project, previewVariables, builtKey, capture, signature) {
    const diskMain = resolveProjectMainHtml(project.dir, project.id);
    const rootDeadline = performance.now() + ROOT_PREVIEW_DEADLINE_MS;
    try {
      const reads = [];
      let bundled = await withinDeadline(
        adapter.bundle(project.dir, {
          stampHfIds: true,
          onRead: (filePath) => reads.push(filePath),
          privateFiles: "studio"
        }).finally(() => recordPreviewReadsOff(project.dir, reads)),
        rootDeadline,
        "index.html"
      );
      let mainCompositionPath = "index.html";
      if (!bundled) {
        if (!diskMain) return null;
        bundled = unbuiltMainHtml(diskMain.html);
        mainCompositionPath = diskMain.compositionPath;
      }
      const based = await runOffThread(
        { kind: "base", html: bundled, projectId: project.id, runtimeUrl: adapter.runtimeUrl },
        rootDeadline,
        mainCompositionPath
      );
      bundled = based.html;
      await recordPreviewReadsOff(project.dir, based.references);
      recordPreviewBuilt(project.dir);
      const transformed = await transformPreviewHtml(
        bundled,
        adapter,
        project,
        mainCompositionPath
      );
      const options = {
        capture,
        gsapBaseUrl,
        gsapMirror,
        sandboxedCapture: sandboxThumbnailCaptures,
        pathFree: await provesNoPathTween(transformed, project.dir, rootDeadline)
      };
      const job = {
        runtimeUrl: adapter.runtimeUrl,
        signature,
        projectDir: project.dir,
        compPath: mainCompositionPath
      };
      bundled = await runOffThread(
        {
          kind: "finish",
          html: transformed,
          ...job,
          options,
          ...previewVariables && { variables: previewVariables }
        },
        rootDeadline,
        mainCompositionPath
      );
      bundled = await injectMediaCodecMap(
        bundled,
        adapter,
        project.dir,
        mainCompositionPath,
        mediaCodecProbeCache
      );
      const ignore = [`meta[name="${PROJECT_SIGNATURE_META}"]`];
      bundled = await runOffThread(
        { kind: "parts", html: bundled, ignore },
        rootDeadline,
        mainCompositionPath
      );
      if (await createProjectSignatureAsync(project.dir) === signature) {
        rememberPreview(builtKey, bundled);
        if (!capture) adapter.previewDocuments?.write(builtKey, bundled);
      }
      return bundled;
    } catch (error) {
      if (isCompositionTooLargeError(error))
        return previewRefusalPage(error.message, adapter.runtimeUrl);
      console.warn("[Studio] preview build failed, building from the saved file:", error);
      const fallback = resolveProjectMainHtml(project.dir, project.id);
      if (fallback) {
        const fallbackHtml = withPreviewRuntime(
          withPreviewBase(unbuiltMainHtml(fallback.html), project.id),
          adapter.runtimeUrl
        );
        const fallbackPage = await transformPreviewHtml(
          fallbackHtml,
          adapter,
          project,
          fallback.compositionPath
        );
        let fallbackAugmented = injectStudioPreviewAugmentations(
          fallbackPage,
          adapter.runtimeUrl,
          signature,
          project.dir,
          fallback.compositionPath,
          {
            capture,
            gsapBaseUrl,
            gsapMirror,
            sandboxedCapture: sandboxThumbnailCaptures,
            pathFree: await provesNoPathTween(fallbackPage, project.dir)
          }
        );
        if (previewVariables) {
          fallbackAugmented = injectPreviewVariables(fallbackAugmented, previewVariables);
        }
        fallbackAugmented = await injectMediaCodecMap(
          fallbackAugmented,
          adapter,
          project.dir,
          fallback.compositionPath,
          mediaCodecProbeCache
        );
        return fallbackAugmented;
      }
      return null;
    }
  }
  api.get("/projects/:id/preview", async (c) => {
    const resolved = await resolveProjectAndSignature(adapter, c.req.param("id"));
    if (!resolved) return c.json({ error: "not found" }, 404);
    const { project, signature } = resolved;
    const vars = previewVariablesFromRequest(c.req.query("variables"));
    if (vars.error !== void 0) return c.json({ error: vars.error }, 400);
    const previewVariables = vars.values;
    const capture = c.req.query(PREVIEW_CAPTURE_PARAM) !== void 0;
    const stills = capture && c.req.query(CAPTURE_STILLS) !== void 0;
    const marked = (html2) => stills ? injectTagsAtHeadStart2(html2, `<meta name="${CAPTURE_STILLS}">`) : html2;
    const etag = `"preview:${signature}${gsapEtagSalt}${variablesEtagSalt(vars.raw)}${capture ? ":capture" : ""}${stills ? ":stills" : ""}"`;
    const once = ticketed(c);
    const answer = (html2) => once ? once(marked(html2)) : c.html(marked(html2), 200, previewCacheHeaders(etag));
    const ifNoneMatch = c.req.header("If-None-Match");
    if (!once && ifNoneMatch === etag) {
      return new Response(null, {
        status: 304,
        headers: previewCacheHeaders(etag)
      });
    }
    const builtKey = `${project.id}
${etag}`;
    const cached = builtPreviews.get(builtKey) ?? await adapter.previewDocuments?.read(builtKey);
    if (cached) {
      rememberPreview(builtKey, cached);
      return answer(cached);
    }
    let pending2 = previewBuilds.get(builtKey);
    if (!pending2) {
      pending2 = buildPreview(project, previewVariables, builtKey, capture, signature).finally(
        () => previewBuilds.delete(builtKey)
      );
      previewBuilds.set(builtKey, pending2);
    }
    const html = await pending2;
    if (!html) return c.text("not found", 404);
    return answer(html);
  });
  api.get("/projects/:id/preview/comp/*", async (c) => {
    const resolved = await resolveProjectAndSignature(adapter, c.req.param("id"));
    if (!resolved) return c.json({ error: "not found" }, 404);
    const { project, signature } = resolved;
    const vars = previewVariablesFromRequest(c.req.query("variables"));
    if (vars.error !== void 0) return c.json({ error: vars.error }, 400);
    const previewVariables = vars.values;
    const requested = requestSubPath(c.req.url, "projects/:id/preview/comp");
    const compFile = requested === null ? null : resolveWithinProject(project.dir, requested);
    await recordPreviewReadsOff(project.dir, compFile ? [compFile, "index.html"] : ["index.html"]);
    if (!compFile || !existsSync3(compFile) || !statSync2(compFile).isFile()) {
      return c.text("not found", 404);
    }
    const compPath = projectRelativePath(project.dir, compFile);
    if (!isCompositionPath(compPath)) return c.text("not found", 404);
    const compPathHash = createHash("sha1").update(compPath).digest("hex");
    const capture = c.req.query(PREVIEW_CAPTURE_PARAM) !== void 0;
    const etag = `"comp:v2:${compPathHash}:${signature}${gsapEtagSalt}${variablesEtagSalt(vars.raw)}${capture ? ":capture" : ""}"`;
    const once = ticketed(c);
    const ifNoneMatch = c.req.header("If-None-Match");
    if (!once && ifNoneMatch === etag) {
      return new Response(null, {
        status: 304,
        headers: previewCacheHeaders(etag)
      });
    }
    const baseHref = previewBaseHref(project.id);
    const deadline = performance.now() + (subCompositionDeadlineMs ?? SUB_COMPOSITION_DEADLINE_MS);
    const job = { projectDir: project.dir, compPath, runtimeUrl: adapter.runtimeUrl };
    try {
      const built = await runOffThread(
        { kind: "build", ...job, compFile, baseHref, gsapBaseUrl },
        deadline,
        compPath
      );
      if (!built) return c.text("not found", 404);
      if ("refused" in built)
        return c.html(previewRefusalPage(built.refused, adapter.runtimeUrl), 200);
      await recordPreviewReadsOff(project.dir, built.references);
      const transformed = await withinDeadline(
        transformPreviewHtml(built.html, adapter, project, compPath),
        deadline,
        compPath
      );
      const options = {
        capture,
        gsapBaseUrl,
        gsapMirror,
        sandboxedCapture: sandboxThumbnailCaptures,
        pathFree: await provesNoPathTween(transformed, project.dir, deadline)
      };
      const finish = { kind: "finish", ...job, html: transformed, signature, options };
      const html = await runOffThread(
        { ...finish, ...previewVariables && { variables: previewVariables } },
        deadline,
        compPath
      );
      const probed = injectMediaCodecMap(
        html,
        adapter,
        project.dir,
        compPath,
        mediaCodecProbeCache
      );
      const page = await withinDeadline(probed, deadline, compPath);
      return once ? once(page) : c.html(page, 200, previewCacheHeaders(etag));
    } catch (error) {
      if (error instanceof SubCompositionDeadlineError)
        return c.text(error.message, 503, error.queued ? { "Retry-After": "5" } : void 0);
      throw error;
    }
  });
  api.get("/projects/:id/preview/*", async (c) => {
    const project = await adapter.resolveProject(c.req.param("id"));
    if (!project) return c.json({ error: "not found" }, 404);
    const subPath = requestSubPath(c.req.url, "projects/:id/preview");
    if (subPath === null) return c.text("not found", 404);
    const candidate = resolve2(project.dir, subPath);
    const file = await servesProjectPath(adapter, project.dir, candidate) ? candidate : null;
    if (!file) return c.text("not found", 404);
    if (await isPrivateProjectFileOff(project.dir, file)) {
      if (new URL(c.req.url).searchParams.has(PREVIEW_PROXY_PARAM)) return c.text("not found", 404);
      const font = await referencedFontResponse(project.dir, subPath, c.req.raw.method);
      if (!font) return c.text("not found", 404);
      try {
        await recordPreviewReadsOff(project.dir, [file]);
        return font;
      } catch {
        await font.body?.cancel();
        return c.text("not found", 404);
      }
    }
    const recorded = await recordPreviewReadsOff(project.dir, [file]).then(
      () => true,
      () => false
    );
    if (!recorded) return c.text("not found", 404);
    const stat = await statOrNull(file);
    if (!stat?.isFile()) {
      return c.text("not found", 404);
    }
    const contentType = getMimeType(subPath);
    const isText = /\.(html|css|js|json|svg|txt|md|cube)$/i.test(subPath);
    const proxyParam = c.req.query(PREVIEW_PROXY_PARAM);
    const boxParam = c.req.query(PREVIEW_PROXY_BOX_PARAM);
    const proxyBox = boxParam === void 0 ? void 0 : parsePreviewProxyBox(boxParam);
    const lightRequested = c.req.query(PREVIEW_PROXY_LIGHT_PARAM) !== void 0;
    if (proxyBox === null || proxyBox && proxyParam === void 0 || lightRequested && !proxyBox) {
      return c.text("not found", 404);
    }
    let proxyVariant;
    if (proxyParam !== void 0) {
      if (!isProxyVariantRequest(proxyParam) || !contentType.startsWith("video/") || !isAutoProxyEnabled(adapter)) {
        return c.text("not found", 404);
      }
      const facts = await probeAssetCodec(file, void 0, mediaCodecProbeCache);
      const eligibility = decideMediaProxyEligibility(facts, lightRequested ? proxyBox : void 0);
      if (!eligibility.eligible) {
        return c.text(`media proxy unavailable: ${eligibility.reason}`, 422);
      }
      if (!facts) return c.text("media proxy unavailable: unknown_codec", 422);
      proxyVariant = resolveProxyVariantRequest(proxyParam, facts) ?? void 0;
      if (!proxyVariant) {
        return c.text("media proxy variant does not match asset", 422);
      }
    }
    const stillParam = c.req.query(PREVIEW_PROXY_STILL_PARAM);
    if (stillParam !== void 0) {
      const at = Number(stillParam);
      if (stillParam === "" || !Number.isFinite(at) || at < 0 || !proxyVariant) {
        return c.text("not found", 404);
      }
      try {
        const inSlot = (make) => runStillJob(make, c.req.raw.signal);
        const ask = () => resolveStill(project.dir, file, at, proxyBox, inSlot, c.req.raw.signal);
        const still = await ask().catch(
          (err) => err instanceof JobAbandonedError && !c.req.raw.signal.aborted ? ask() : Promise.reject(err)
        );
        return new Response(await readFile(still), {
          headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" }
        });
      } catch (err) {
        if (err instanceof JobQueueFullError) {
          return c.text(err.message, 503, { "Retry-After": "5" });
        }
        if (err instanceof StillPastEndError) return c.text("not found", 404);
        if (isProjectRootMissing(err)) throw err;
        return c.text("media still failed", 502);
      }
    }
    const tag = settledFileTag(stat);
    const etag = tag && `"${tag}${proxyEtagSalt(proxyVariant, proxyBox)}"`;
    const cacheHeaders = isText ? { "Cache-Control": "no-store" } : { "Cache-Control": "private, no-cache", ...etag && { ETag: etag } };
    if (!isText && etag) {
      const ifNoneMatch = c.req.header("If-None-Match");
      if (ifNoneMatch === etag) {
        return new Response(null, { status: 304, headers: cacheHeaders });
      }
    }
    let servedPath = file;
    let servedContentType = contentType;
    if (proxyVariant !== void 0) {
      try {
        if (c.req.query(PREVIEW_PROXY_RETRY_PARAM) !== void 0) {
          await retryProxyCopy(project.dir, file, proxyVariant, proxyBox);
        }
        const urgency = parseProxyPriorityHeader(c.req.header(PREVIEW_PROXY_PRIORITY_HEADER));
        servedPath = await resolveProxy(project.dir, file, proxyVariant, proxyBox, {
          ...urgency,
          waitMs: 0
        });
      } catch (err) {
        if (err instanceof ProxyWaitTimeoutError) {
          const progress = await proxyCopyProgress(project.dir, file, proxyVariant, proxyBox);
          return c.text("media proxy is being made", 202, {
            "Retry-After": progress === void 0 ? String(PROXY_PENDING_RETRY_AFTER_SECONDS) : "1",
            "Cache-Control": "no-store",
            ...progress !== void 0 && { [PREVIEW_PROXY_PROGRESS_HEADER]: progress.toFixed(3) }
          });
        }
        if (err instanceof ProxyCapacityError) {
          return c.text(err.message, 503, { "Retry-After": "5" });
        }
        if (isProjectRootMissing(err)) throw err;
        const message = err instanceof ProxyTranscodeError ? err.message : "proxy transcode failed";
        return c.text(message, 502);
      }
      recordProxyRequest();
      servedContentType = PROXY_VARIANT_CONFIG[proxyVariant].contentType;
    }
    const textBuffer = isText ? Buffer.from(await readFile(file, "utf-8"), "utf-8") : null;
    const heldBuffer = textBuffer ?? (contentType === "image/png" ? stripSdrPngColourTags(await readFile(file)) : null);
    const totalSize = heldBuffer ? heldBuffer.length : (await statFile(servedPath)).size;
    const bodyFor = (start, end) => heldBuffer ? new Uint8Array(heldBuffer.subarray(start, end + 1)) : (
      // Node's web stream type and the DOM one do not overlap for tsc on
      // every platform's lib set; the double cast is the documented bridge.
      Readable.toWeb(
        serveWhileOpen(servedPath, createReadStream(servedPath, { start, end }))
      )
    );
    const rangeHeader = c.req.header("Range");
    const match = rangeHeader ? /bytes=(\d+)-(\d*)/.exec(rangeHeader) : null;
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : openRangeEnd(start, totalSize - 1, servedContentType);
      const safeEnd = Math.min(end, totalSize - 1);
      if (start > safeEnd) {
        return new Response(null, {
          status: 416,
          headers: { ...cacheHeaders, "Content-Range": `bytes */${totalSize}` }
        });
      }
      return new Response(bodyFor(start, safeEnd), {
        status: 206,
        headers: {
          ...cacheHeaders,
          "Content-Type": servedContentType,
          "Content-Range": `bytes ${start}-${safeEnd}/${totalSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(safeEnd - start + 1)
        }
      });
    }
    return new Response(totalSize > 0 ? bodyFor(0, totalSize - 1) : null, {
      headers: {
        ...cacheHeaders,
        "Content-Type": servedContentType,
        "Accept-Ranges": "bytes",
        "Content-Length": String(totalSize)
      }
    });
  });
}

export {
  runOffThread,
  withRootImportMap,
  rootHeadContent,
  buildSubCompositionHtml,
  previewReferences,
  affectsPreview,
  previewAffected,
  VARIABLES_PAYLOAD_ERROR,
  isVariablesPayload,
  injectPreviewVariables,
  retryAfterSeconds,
  previewErrorPage,
  JobAbandonedError,
  createJobSlots,
  withPreviewRuntime,
  PREVIEW_CAPTURE_PARAM,
  PREVIEW_PROXY_PARAM,
  injectStudioPreviewAugmentations,
  PREVIEW_BUNDLE_OPTIONS,
  withPreviewBase,
  registerPreviewRoutes
};
