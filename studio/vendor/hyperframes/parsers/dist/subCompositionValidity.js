// src/compositionGraph.ts
function isHtmlTemplate(el) {
  return el.localName === "template" && "content" in el;
}
function templateContent(el) {
  return isHtmlTemplate(el) ? el.content ?? null : null;
}
function normalizeProjectPath(raw) {
  const parts = raw.replace(/\\/g, "/").split("/");
  const out = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (out.length > 0 && out[out.length - 1] !== "..") out.pop();
      else out.push("..");
    } else {
      out.push(part);
    }
  }
  return out.join("/");
}
function resolveBundleSourceDir(entryPath, hasMountedShell) {
  if (hasMountedShell) return "";
  const norm = normalizeProjectPath(entryPath);
  const slash = norm.lastIndexOf("/");
  return slash >= 0 ? norm.slice(0, slash) : "";
}
function resolveBundleSubCompositionPath(sourceDir, ref) {
  const cleaned = ref.trim();
  if (!cleaned || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(cleaned)) return null;
  const normalized = cleaned.replace(/\\/g, "/");
  if (normalized.startsWith("/")) return null;
  const joined = sourceDir ? `${sourceDir}/${normalized}` : normalized;
  const resolved = normalizeProjectPath(joined);
  if (!resolved || resolved === ".." || resolved.startsWith("../")) return null;
  return resolved;
}
function isTemplateSceneEntry(document) {
  if (document.querySelector("[data-composition-id]") !== null) return false;
  const templates = Array.from(document.querySelectorAll("template"));
  return templates.some(
    (tpl) => isHtmlTemplate(tpl) && (tpl.children.length > 0 ? tpl : templateContent(tpl))?.querySelector(
      "[data-composition-id]"
    ) != null
  );
}
function isMountedByIndex(indexDoc, entryPath) {
  const body = indexDoc.querySelector("body");
  if (!body) return false;
  const hasRoot = Array.from(body.children).some((el) => el.hasAttribute("data-composition-id"));
  if (!hasRoot) return false;
  const target = normalizeProjectPath(entryPath);
  return Array.from(indexDoc.querySelectorAll("[data-composition-src]")).some(
    (host) => normalizeProjectPath(host.getAttribute("data-composition-src") ?? "") === target
  );
}
function recordGraphElement(el, rawSrcs, inlineMounts) {
  if (isHtmlTemplate(el)) return;
  const src = el.getAttribute("data-composition-src");
  if (src) {
    rawSrcs.push(src);
    return;
  }
  const id = el.getAttribute("data-composition-id");
  if (id && el.children.length === 0) inlineMounts.add(id);
}
function scanFileGraphNode(root, rawSrcs, inlineMounts) {
  for (const el of Array.from(
    root.querySelectorAll("[data-composition-src], [data-composition-id]")
  )) {
    recordGraphElement(el, rawSrcs, inlineMounts);
  }
  for (const tpl of Array.from(root.querySelectorAll("template"))) {
    const sub = isHtmlTemplate(tpl) ? tpl.children.length > 0 ? tpl : templateContent(tpl) : null;
    if (sub) scanFileGraphNode(sub, rawSrcs, inlineMounts);
  }
}
function reachableFilesForEntry(entry, sourceDir, knownFiles, rawSrcsByFile) {
  const visited = /* @__PURE__ */ new Set([entry]);
  const stack = [entry];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const src of rawSrcsByFile.get(cur) ?? []) {
      const next = resolveBundleSubCompositionPath(sourceDir, src);
      if (next && knownFiles.has(next) && !visited.has(next)) {
        visited.add(next);
        stack.push(next);
      }
    }
  }
  return visited;
}
function addBundleMounts(bundle, targetNorm, mountsByFile, out) {
  for (const member of bundle) {
    if (member === targetNorm) continue;
    for (const id of mountsByFile.get(member) ?? []) out.add(id);
  }
}
function collectExternalCompositionReferences(targetPath, siblingHtmlByPath, parseHtml) {
  const targetNorm = normalizeProjectPath(targetPath);
  const normFiles = /* @__PURE__ */ new Map();
  for (const [path, html] of siblingHtmlByPath) normFiles.set(normalizeProjectPath(path), html);
  const knownFiles = /* @__PURE__ */ new Set([targetNorm, ...normFiles.keys()]);
  const docsByFile = /* @__PURE__ */ new Map();
  const rawSrcsByFile = /* @__PURE__ */ new Map();
  const mountsByFile = /* @__PURE__ */ new Map();
  for (const [filePath, html] of normFiles) {
    if (!html.includes("data-composition-")) continue;
    const doc = parseHtml(html);
    docsByFile.set(filePath, doc);
    const srcs = [];
    const mounts = /* @__PURE__ */ new Set();
    scanFileGraphNode(doc, srcs, mounts);
    rawSrcsByFile.set(filePath, srcs);
    mountsByFile.set(filePath, mounts);
  }
  const indexDoc = docsByFile.get("index.html") ?? null;
  let externallyReferenced = false;
  const externalMountIds = /* @__PURE__ */ new Set();
  for (const entry of normFiles.keys()) {
    const entryDoc = docsByFile.get(entry);
    const hasMountedShell = Boolean(
      entry !== "index.html" && indexDoc && entryDoc && isTemplateSceneEntry(entryDoc) && isMountedByIndex(indexDoc, entry)
    );
    const sourceDir = resolveBundleSourceDir(entry, hasMountedShell);
    const bundle = reachableFilesForEntry(entry, sourceDir, knownFiles, rawSrcsByFile);
    if (!bundle.has(targetNorm)) continue;
    if (entry !== targetNorm) externallyReferenced = true;
    addBundleMounts(bundle, targetNorm, mountsByFile, externalMountIds);
  }
  return { externallyReferenced, externalMountIds };
}

// src/subCompositionValidity.ts
function firstHtmlTemplate(templates) {
  return Array.from(templates).find(isHtmlTemplate);
}
function firstTemplateContent(root) {
  const template = firstHtmlTemplate(root.querySelectorAll("template"));
  return template ? templateContent(template) : null;
}
function findSceneTemplate(templates) {
  return Array.from(templates).find(
    (template) => templateContent(template)?.querySelector("[data-composition-id]") != null
  );
}
function isInsideTemplate(template, node) {
  const content = templateContent(template);
  for (let cur = node; cur; cur = cur.parentNode) {
    if (cur === template || content && cur === content) return true;
  }
  return false;
}
function collectHtmlTemplates(root, out) {
  for (const el of Array.from(root.querySelectorAll("template"))) {
    if (!isHtmlTemplate(el)) continue;
    out.push(el);
    const sub = el.children.length > 0 ? el : templateContent(el);
    if (sub) collectHtmlTemplates(sub, out);
  }
}
function findHtmlTemplates(document) {
  const out = [];
  collectHtmlTemplates(document, out);
  return out;
}
function isDeclaredExternalMount(el) {
  return el.hasAttribute("data-composition-src");
}
function isExternalMountHost(el) {
  return el.hasAttribute("data-composition-src") || el.hasAttribute("data-composition-file");
}
function findMatchingTemplate(document, host, id) {
  const templateId = `${id}-template`;
  return findHtmlTemplates(document).find(
    (template) => template.id === templateId && !isInsideTemplate(template, host)
  ) ?? null;
}
function mountsComposition(document, host, compositionId) {
  if (isExternalMountHost(host)) return true;
  if (host.children.length > 0) return false;
  return findMatchingTemplate(document, host, compositionId) !== null;
}
function findLiveMatchingTemplate(document, host, id) {
  const tpl = typeof document.getElementById === "function" ? document.getElementById(`${id}-template`) : null;
  if (tpl && isHtmlTemplate(tpl) && !isInsideTemplate(tpl, host)) return tpl;
  return null;
}
function isLiveMountHost(document, el) {
  if (isExternalMountHost(el)) return true;
  if (el.getAttribute("data-root") === "true") return false;
  const id = el.getAttribute("data-hf-original-composition-id") ?? el.getAttribute("data-composition-id");
  return Boolean(id && findLiveMatchingTemplate(document, el, id));
}
function hasLiveMountAncestor(document, el) {
  for (let cur = el.parentElement; cur; cur = cur.parentElement) {
    if (cur.hasAttribute("data-composition-src") || cur.hasAttribute("data-composition-file") || cur.hasAttribute("data-hf-inner-root") || cur.hasAttribute("data-composition-id") && isLiveMountHost(document, cur)) {
      return true;
    }
  }
  return false;
}
function isPageRootCandidate(document, el) {
  return !isHtmlTemplate(el) && !isDeclaredExternalMount(el) && !hasLiveMountAncestor(document, el);
}
function scanPageCompositionRoot(document) {
  const candidates = Array.from(document.querySelectorAll("[data-composition-id]")).filter(
    (el) => isPageRootCandidate(document, el)
  );
  return candidates.find(
    (el) => !el.hasAttribute("data-composition-file") && !isLiveMountHost(document, el)
  ) ?? candidates.find((el) => el.hasAttribute("data-composition-file")) ?? candidates[0] ?? null;
}
function findPageCompositionRoot(document) {
  const explicit = document.querySelector('[data-composition-id][data-root="true"]');
  if (explicit && isPageRootCandidate(document, explicit)) return explicit;
  const first = document.querySelector("[data-composition-id]");
  if (!first) return null;
  if (isPageRootCandidate(document, first) && !isLiveMountHost(document, first)) return first;
  return scanPageCompositionRoot(document);
}
function firstCompositionRootIn(root, document) {
  const explicit = root.querySelector('[data-composition-id][data-root="true"]');
  if (explicit && !isHtmlTemplate(explicit) && !isExternalMountHost(explicit)) return explicit;
  for (const el of Array.from(root.querySelectorAll("[data-composition-id]"))) {
    if (isHtmlTemplate(el)) continue;
    const id = el.getAttribute("data-composition-id");
    if (id && !mountsComposition(document, el, id)) return el;
  }
  return null;
}
function containsElement(container, target) {
  if (container === target) return true;
  for (let cur = target.parentNode; cur; cur = cur.parentNode) {
    if (cur === container) return true;
  }
  return false;
}
function findContentOwner(root, fragment) {
  for (const el of Array.from(root.querySelectorAll("template"))) {
    if (!isHtmlTemplate(el)) continue;
    const content = templateContent(el);
    if (content === fragment) return el;
    if (content) {
      const nested = findContentOwner(content, fragment);
      if (nested) return nested;
    }
  }
  return null;
}
function owningTemplate(document, el) {
  let root = el;
  for (let cur = el.parentNode; cur; cur = cur.parentNode) {
    if (cur.nodeType === 1 && isHtmlTemplate(cur)) {
      return { template: cur, subtree: cur };
    }
    root = cur;
  }
  if (root === document) return null;
  const owner = findContentOwner(document, root);
  return owner ? { template: owner, subtree: root } : null;
}
function mountedTargetId(template) {
  return /^(.+)-template$/.exec(template.id)?.[1] ?? null;
}
function hasMountHostFor(document, targetId, predicate) {
  return Array.from(document.querySelectorAll("[data-composition-id]")).some(
    (host) => !isHtmlTemplate(host) && host.getAttribute("data-composition-id") === targetId && mountsComposition(document, host, targetId) && predicate(host)
  );
}
function isExternallyUsedTemplate(document, template, targetId, options) {
  if (options?.externalMountIds?.has(targetId)) return true;
  return Boolean(
    options?.externallyReferenced && findSceneTemplate(findHtmlTemplates(document)) === template
  );
}
function isOwnedInlineTemplate(document, template, deleted, liveRoot, options) {
  if (!liveRoot || deleted === template || containsElement(deleted, liveRoot)) return false;
  const targetId = mountedTargetId(template);
  if (!targetId || isExternallyUsedTemplate(document, template, targetId, options)) return false;
  if (hasMountHostFor(document, targetId, (host) => !containsElement(deleted, host))) return false;
  return hasMountHostFor(document, targetId, (host) => containsElement(deleted, host));
}
function holdsProtectedTemplate(document, el, liveRoot, options) {
  return findHtmlTemplates(document).some((tpl) => {
    if (!containsElement(el, tpl)) return false;
    const sub = tpl.children.length > 0 ? tpl : templateContent(tpl);
    if (!sub || !firstCompositionRootIn(sub, document)) return false;
    return !isOwnedInlineTemplate(document, tpl, el, liveRoot, options);
  });
}
function holdsCompositionRoot(document, el, options) {
  const liveRoot = findPageCompositionRoot(document);
  if (liveRoot && containsElement(el, liveRoot)) return true;
  const owner = owningTemplate(document, el);
  const tplRoot = owner ? firstCompositionRootIn(owner.subtree, document) : null;
  if (tplRoot && containsElement(el, tplRoot)) return true;
  return holdsProtectedTemplate(document, el, liveRoot, options);
}
function resolveSubCompositionContent(html, document) {
  const templates = Array.from(document.querySelectorAll("template"));
  const template = findSceneTemplate(templates) ?? firstHtmlTemplate(templates);
  if (template) return { contentHtml: template.innerHTML ?? "", hasTemplate: true };
  const body = document.querySelector("body");
  if (body) return { contentHtml: body.innerHTML ?? "", hasTemplate: false };
  const contentHtml = document.querySelector("html") ? "" : html;
  return { contentHtml, hasTemplate: false };
}
function checkSubCompositionUsability(html, parseHtml) {
  if (html == null || !html.trim()) {
    return {
      ok: false,
      reason: "empty",
      detail: "the file is empty (0 bytes or whitespace-only)"
    };
  }
  const compDoc = parseHtml(html);
  if (!compDoc.documentElement) {
    return {
      ok: false,
      reason: "unparsable",
      detail: "the file's contents could not be parsed as HTML"
    };
  }
  const { contentHtml } = resolveSubCompositionContent(html, compDoc);
  if (!contentHtml.trim()) {
    return {
      ok: false,
      reason: "no-content",
      detail: "the file has no <template> or <body> content to render"
    };
  }
  const contentDoc = parseHtml(contentHtml);
  if (!contentDoc.documentElement) {
    return {
      ok: false,
      reason: "unparsable",
      detail: "the file's resolved contents could not be parsed as HTML"
    };
  }
  if (!contentDoc.querySelector("[data-composition-id]")) {
    return {
      ok: false,
      reason: "no-composition-root",
      detail: "the file's resolved content has no element with a data-composition-id attribute"
    };
  }
  return { ok: true };
}
export {
  checkSubCompositionUsability,
  collectExternalCompositionReferences,
  findPageCompositionRoot,
  findSceneTemplate,
  firstHtmlTemplate,
  firstTemplateContent,
  holdsCompositionRoot,
  isHtmlTemplate,
  mountsComposition,
  resolveBundleSourceDir,
  resolveBundleSubCompositionPath,
  resolveSubCompositionContent,
  templateContent
};
