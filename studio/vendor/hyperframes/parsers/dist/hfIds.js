// src/linkedom.ts
import {
  DOMParser as LinkedomDOMParser,
  HTMLElement,
  HTMLTextAreaElement,
  HTMLTitleElement,
  parseHTML as linkedomParseHTML
} from "linkedom";
var escapeDecodedTitleText = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var neutraliseTextareaEndTag = (text) => text.replace(/<(\/textarea)/gi, "&lt;$1");
var writeEmptyElement = HTMLElement.prototype.toString;
var installed = false;
function escapeTextOnWrite() {
  if (installed) return;
  installed = true;
  for (const [Element, escape] of [
    [HTMLTitleElement, escapeDecodedTitleText],
    [HTMLTextAreaElement, neutraliseTextareaEndTag]
  ]) {
    Object.defineProperty(Element.prototype, "toString", {
      configurable: true,
      writable: true,
      value() {
        const empty = writeEmptyElement.call(this.cloneNode());
        const close = empty.lastIndexOf("</");
        return empty.slice(0, close) + escape(this.textContent ?? "") + empty.slice(close);
      }
    });
  }
}
var READ_AS_TEXT = /* @__PURE__ */ new Set(["title", "style", "script", "textarea", "xmp"]);
var FOREIGN = /* @__PURE__ */ new Set(["svg", "math"]);
var BACK_TO_HTML = /* @__PURE__ */ new Set(["foreignobject", "desc"]);
var TAG_OR_COMMENT = /<[A-Za-z!/?]/;
var TEXT_UNTIL_ANY_END_TAG_IN_SCRIPTING_BROWSER = /* @__PURE__ */ new Set([
  "noscript",
  "iframe",
  "noembed",
  "noframes"
]);
var COMMENT_END_ONLY_BROWSERS_READ = "--!>";
var SHOW_COMMENT = 128;
var CDATA = /<!\[CDATA\[[\s\S]*?\]\]>/g;
var HtmlReadUnlikeBrowserError = class extends Error {
  constructor() {
    super(
      "This HTML has tags or comments inside an SVG or MathML title, style, script, textarea or xmp element, an end tag inside a comment or attribute of a noscript, iframe, noembed or noframes element, or a comment holding --!>, which can't be read the way a browser reads them."
    );
    this.name = "HtmlReadUnlikeBrowserError";
  }
};
function insideForeign(element) {
  for (let up = element.parentElement; up; up = up.parentElement) {
    const name = up.localName.toLowerCase();
    if (BACK_TO_HTML.has(name)) return false;
    if (FOREIGN.has(name)) return true;
  }
  return false;
}
function readAsTextUnlikeBrowser(element) {
  const name = element.localName.toLowerCase();
  if (TEXT_UNTIL_ANY_END_TAG_IN_SCRIPTING_BROWSER.has(name))
    return new RegExp(`</${name}[\\t\\n\\f\\r />]`, "i").test(element.innerHTML);
  return READ_AS_TEXT.has(name) && insideForeign(element) && TAG_OR_COMMENT.test((element.textContent ?? "").replace(CDATA, ""));
}
function nextInDocumentOrder(element) {
  if (element.firstElementChild) return element.firstElementChild;
  for (let at = element; at; at = at.parentElement)
    if (at.nextElementSibling) return at.nextElementSibling;
  return null;
}
function readsUnlikeBrowser(root, html) {
  for (let element = root.firstElementChild; element; element = nextInDocumentOrder(element))
    if (readAsTextUnlikeBrowser(element)) return true;
  if (!html.includes(COMMENT_END_ONLY_BROWSERS_READ)) return false;
  const comments = root.createTreeWalker(root, SHOW_COMMENT);
  while (comments.nextNode())
    if (comments.currentNode.nodeValue?.includes(COMMENT_END_ONLY_BROWSERS_READ)) return true;
  return false;
}
function parseHTML(html, globals) {
  escapeTextOnWrite();
  const parsed = linkedomParseHTML(html, globals);
  if (readsUnlikeBrowser(parsed.document, html)) throw new HtmlReadUnlikeBrowserError();
  return parsed;
}

// src/compositionGraph.ts
function isHtmlTemplate(el) {
  return el.localName === "template" && "content" in el;
}
function templateContent(el) {
  return isHtmlTemplate(el) ? el.content ?? null : null;
}

// src/hfIdAssignment.ts
var EXCLUDED_TAGS = /* @__PURE__ */ new Set([
  "script",
  "style",
  "template",
  "meta",
  "link",
  "noscript",
  "base"
]);
var isNonContentElement = (el) => EXCLUDED_TAGS.has(el.tagName.toLowerCase());
function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function toHfId(hash) {
  const s = (hash >>> 0).toString(36);
  const four = s.length >= 4 ? s.slice(-4) : s.padStart(4, "0");
  return `hf-${four}`;
}
var lastDup = /* @__PURE__ */ new WeakMap();
function ownText(el) {
  let text = "";
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) text += n.nodeValue ?? "";
  });
  return text.trim();
}
function getContractAttribute(el, name) {
  return Array.from(el.attributes).find((attr) => attr.name.toLowerCase() === name)?.value ?? null;
}
function contentKey(el) {
  const attrs = Array.from(el.attributes).filter((a) => !a.name.toLowerCase().startsWith("data-hf-")).map((a) => `${a.name.toLowerCase()}\0${a.value}`).sort().join("");
  return `${el.tagName.toLowerCase()}|${attrs}|${ownText(el)}`;
}
function dupId(key, dup) {
  if (dup > 1e4) return `hf-${(fnv1a(key) >>> 0).toString(36)}-${dup}`;
  return toHfId(fnv1a(dup ? `${key}#${dup}` : key));
}
function mintHfId(el, assigned) {
  const key = contentKey(el);
  const twins = lastDup.get(assigned) ?? /* @__PURE__ */ new Map();
  lastDup.set(assigned, twins);
  let dup = twins.get(key) ?? 0;
  let id = dupId(key, dup);
  while (assigned.has(id)) id = dupId(key, ++dup);
  twins.set(key, dup);
  assigned.add(id);
  return id;
}
function getChildElements(parent) {
  const directChildren = Array.from(parent.children);
  if (directChildren.length) return directChildren;
  const content = templateContent(parent);
  if (content?.children.length) return Array.from(content.children);
  return directChildren;
}
function isCompositionTemplate(el) {
  if (el.tagName.toLowerCase() !== "template") return false;
  if (getContractAttribute(el, "data-composition-id") !== null) return true;
  for (const child of getChildElements(el)) {
    if (getContractAttribute(child, "data-composition-id") !== null) return true;
  }
  return false;
}
function walkCompositionDescendants(root, visit) {
  const rootElement = root.nodeType === 9 ? root.documentElement : root;
  if (!rootElement) return;
  const walk = (parent) => {
    for (const child of getChildElements(parent)) {
      const isTemplate = child.tagName.toLowerCase() === "template";
      if (isTemplate && !isCompositionTemplate(child)) continue;
      visit(child);
      walk(child);
    }
  };
  walk(rootElement);
}
function assignHfIds(body) {
  const assigned = /* @__PURE__ */ new Set();
  walkCompositionDescendants(body, (el) => {
    const existing = getContractAttribute(el, "data-hf-id");
    if (existing) assigned.add(existing);
  });
  walkCompositionDescendants(body, (el) => {
    if (EXCLUDED_TAGS.has(el.tagName.toLowerCase())) return;
    if (getContractAttribute(el, "data-hf-id")) return;
    el.setAttribute("data-hf-id", mintHfId(el, assigned));
  });
}

// src/hfIds.ts
function ensureHfIds(html) {
  if (alreadyStamped(html)) return html;
  const { document, wrapped } = parseFragmentOrDocument(html);
  if (!document.body) return html;
  assignHfIds(document.body);
  return wrapped ? document.body.innerHTML || "" : document.toString();
}
var isFragment = (html) => !/^(?:<!doctype|<html[\s>/])/i.test(html.replace(/^(?:\s|<!--(?:>|->|[\s\S]*?-->))*/, ""));
function alreadyStamped(html) {
  const tags = startTags(html);
  if (!tags) return false;
  const body = isFragment(html) ? -1 : tags.findIndex((tag) => tag.name === "body");
  if (!isFragment(html) && !opensHeadThenBody(html, tags, body)) return false;
  return tags.slice(body + 1).every(
    (tag) => !IMPLIED.has(tag.name) && tag.name !== "table" && (EXCLUDED_TAGS.has(tag.name) || hasHfId(html, tag))
  );
}
var HEAD_CONTENT = /* @__PURE__ */ new Set(["meta", "link", "base", "title", "style", "script"]);
function opensHeadThenBody(html, tags, body) {
  const [first, head] = tags;
  if (body < 0 || first?.name !== "html" || head?.name !== "head") return false;
  const inHead = tags.slice(2, body);
  return inHead.every((tag) => HEAD_CONTENT.has(tag.name)) && closesHead(html, inHead.at(-1) ?? head, tags[body]);
}
function closesHead(html, last, body) {
  const from = RAW_TEXT.has(last.name) ? rawTextEnd(html, last.name, last.bracket) : last.bracket;
  const between = html.slice(from, html.lastIndexOf("<", body.nameEnd));
  const marks = between.matchAll(/<!--[\s\S]*?-->|<\/head\s*>/gi);
  return from >= 0 && [...marks].some((mark) => !mark[0].startsWith("<!--"));
}
function hasHfId(html, tag) {
  const open = html.slice(tag.nameEnd, tag.bracket);
  const name = /\sdata-hf-id\s*=\s*/i.exec(outsideQuotes(open));
  if (!name) return false;
  const value = open.slice(name.index + name[0].length);
  const quote = value[0] === '"' || value[0] === "'" ? value[0] : "";
  return quote ? value.length > 1 && value[1] !== quote : /^[^\s>]/.test(value);
}
function parseFragmentOrDocument(html) {
  const wrapped = isFragment(html);
  const { document } = wrapped ? parseHTML(`<!DOCTYPE html><html><head></head><body>${html}</body></html>`) : parseHTML(html);
  return { document, wrapped };
}
function stampHfIdsInPlace(html) {
  const { document, wrapped } = parseFragmentOrDocument(html);
  if (!document.body) return html;
  const elements = wrapped ? getChildElements(document.body).flatMap(inDocumentOrder) : inDocumentOrder(document.documentElement);
  const existing = elements.map((el) => el.getAttribute("data-hf-id"));
  const pinned = existing.map((id) => id !== null && id.length > 0);
  assignHfIds(document.body);
  const minted = elements.map((el, n) => pinned[n] ? null : el.getAttribute("data-hf-id"));
  const tags = startTags(html);
  const inserts = tags && alignInserts(html, tags, elements, minted, existing);
  return inserts ? spliceIds(html, inserts) : ensureHfIds(html);
}
function inDocumentOrder(el) {
  return [el, ...getChildElements(el).flatMap(inDocumentOrder)];
}
var RAW_TEXT = /* @__PURE__ */ new Set(["script", "style", "textarea", "title", "xmp", "noembed", "noframes"]);
var IMPLIED = /* @__PURE__ */ new Set(["html", "head", "body", "tbody"]);
function startTags(html) {
  const tags = [];
  let i = html.indexOf("<");
  while (i >= 0) {
    const name = html.startsWith("<!--", i) ? null : /^<([a-zA-Z][^\s/>]*)/.exec(html.slice(i, i + 128));
    if (!name) {
      i = nextTagAfter(html, i);
      continue;
    }
    const end = closingBracket(html, i + name[0].length);
    if (end < 0) return null;
    const tag = name[1].toLowerCase();
    tags.push({ name: tag, nameEnd: i + name[0].length, bracket: end });
    const after = RAW_TEXT.has(tag) ? rawTextEnd(html, tag, end) : end;
    i = after < 0 ? -1 : html.indexOf("<", after + 1);
  }
  return tags;
}
function rawTextEnd(html, tag, from) {
  const endTag = new RegExp(`</${tag}(?=[\\s/>]|$)`, "gi");
  endTag.lastIndex = from;
  return endTag.exec(html)?.index ?? -1;
}
function nextTagAfter(html, lt) {
  const comment = html.startsWith("<!--", lt);
  const end = comment ? html.indexOf("-->", lt + 4) : html.indexOf(">", lt);
  return end < 0 ? -1 : html.indexOf("<", end + 1);
}
function closingBracket(html, from) {
  let quote = "";
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (quote) quote = c === quote ? "" : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === ">") return i;
  }
  return -1;
}
function alignInserts(html, tags, elements, minted, existing) {
  const walked = walkAlign(html, tags, elements, minted, existing);
  if (!walked) return null;
  return walked.next === tags.length ? walked.inserts : null;
}
function walkAlign(html, tags, elements, minted, existing) {
  const state = { inserts: [], next: 0 };
  for (const [n, el] of elements.entries()) {
    if (!take(state, html, tags, el, minted[n] ?? null, existing[n] === "")) return null;
  }
  return state;
}
function take(state, html, tags, el, id, fillEmpty) {
  const step = alignOne(html, tags[state.next], el, id, fillEmpty);
  if (!step) return false;
  if (step.insert) state.inserts.push(step.insert);
  if (step.next) state.next += 1;
  return true;
}
function alignOne(html, tag, el, id, fillEmpty) {
  if (tag?.name === el.tagName.toLowerCase()) return matched(html, tag, id, fillEmpty);
  if (IMPLIED.has(el.tagName.toLowerCase()) && !id) return { insert: null, next: false };
  return null;
}
function matched(html, tag, id, fillEmpty) {
  if (!id) return { insert: null, next: true };
  const placed = placeId(html, tag, id, fillEmpty);
  if (!placed) return null;
  return { insert: placed, next: true };
}
function placeId(html, tag, id, fillEmpty) {
  if (!fillEmpty) return { at: tag.nameEnd, text: ` data-hf-id="${id}"` };
  const emptyAt = emptyHfIdValue(html, tag);
  if (emptyAt === null) return null;
  return { at: emptyAt, text: id };
}
function emptyHfIdValue(html, tag) {
  const open = outsideQuotes(html.slice(tag.nameEnd, tag.bracket));
  const match = /\sdata-hf-id\s*=\s*(["'])\1/i.exec(open);
  if (!match) return null;
  return tag.nameEnd + match.index + match[0].length - 1;
}
function outsideQuotes(open) {
  return open.replace(/"[^"]*"?|'[^']*'?/g, (quoted) => {
    const closed = quoted.length > 1 && quoted.endsWith(quoted.charAt(0));
    return quoted.charAt(0) + " ".repeat(quoted.length - (closed ? 2 : 1)) + (closed ? quoted.charAt(0) : "");
  });
}
function spliceIds(html, inserts) {
  let out = "";
  let from = 0;
  for (const { at, text } of inserts) {
    out += html.slice(from, at) + text;
    from = at;
  }
  return out + html.slice(from);
}
export {
  EXCLUDED_TAGS,
  assignHfIds,
  ensureHfIds,
  isCompositionTemplate,
  isNonContentElement,
  mintHfId,
  stampHfIdsInPlace,
  walkCompositionDescendants
};
