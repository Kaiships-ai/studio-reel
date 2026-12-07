// How an element is addressed in source: one rule for Studio and the runtime's editing agent.
import { COMPOSITION_ROOT_ATTRS, SOURCE_HOST_ATTRS } from "../compositionSource.js";
import { isHtmlElement } from "./domRealm.js";
export const EDITING_ELEMENT_HANDLE = /^[0-9a-f]{16}:[1-9][0-9]{0,14}$/;
export const MAX_ELEMENT_ENTRIES = 256;
export const MAX_ELEMENT_TEXT = 10_000;
export const MAX_ELEMENT_VALUE = 2_000;
export const MAX_DRAFT_PX = 100_000;
export const MAX_SOURCE_GROUPS = 64;
export const MAX_DESCRIBE_HANDLES = 256;
export const MAX_POINT_STACK = 64;
export const MAX_QUERY_MATCHES = 2_048;
export const MAX_TIMELINE_TEXT = 200;
const TEXT_TAGS = new Set(["div", "span", "p", "strong", "h1", "h2", "h3", "h4", "h5", "h6"]);
function isTextBearingTag(tagName) {
    return TEXT_TAGS.has(tagName);
}
export function isEditableTextLeaf(el) {
    return isTextBearingTag(el.tagName.toLowerCase()) && el.children.length === 0;
}
/** A layer that paints only text on a flat colour, read; null for anything painted beyond that. */
export function readTextLayer(el) {
    if (!isHtmlElement(el) || !isTextBearingTag(el.localName))
        return null;
    if (!Array.from(el.children).every((child) => isHtmlElement(child) && isEditableTextLeaf(child)))
        return null;
    const words = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!words)
        return null;
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    if (!style || (style.backgroundImage || "none") !== "none")
        return null;
    const { fontFamily, fontWeight, color, backgroundColor } = style;
    return { value: words, fontFamily, fontWeight, color, backgroundColor };
}
/** A text layer as the runtime's clip list sends it: the words and each style value capped. */
export function readSentTextLayer(el) {
    const read = readTextLayer(el);
    if (!read)
        return null;
    return {
        value: read.value.slice(0, MAX_TIMELINE_TEXT),
        fontFamily: read.fontFamily.slice(0, MAX_ELEMENT_VALUE),
        fontWeight: read.fontWeight.slice(0, MAX_ELEMENT_VALUE),
        color: read.color.slice(0, MAX_ELEMENT_VALUE),
        backgroundColor: read.backgroundColor.slice(0, MAX_ELEMENT_VALUE),
    };
}
// fallow-ignore-next-line complexity
function escapeCssIdentifier(value) {
    const css = globalThis.CSS;
    if (typeof css?.escape === "function")
        return css.escape(value);
    if (value === "-")
        return "\\-";
    let escaped = "";
    for (let index = 0; index < value.length; index += 1) {
        const char = value[index] ?? "";
        const code = char.charCodeAt(0);
        if (code === 0) {
            escaped += "�";
            continue;
        }
        const isDigit = code >= 48 && code <= 57;
        const isUpperAlpha = code >= 65 && code <= 90;
        const isLowerAlpha = code >= 97 && code <= 122;
        const isControl = (code >= 1 && code <= 31) || code === 127;
        const isLeadingDigit = index === 0 && isDigit;
        const isSecondDigitAfterDash = index === 1 && value.startsWith("-") && isDigit;
        if (isControl || isLeadingDigit || isSecondDigitAfterDash) {
            escaped += `\\${code.toString(16)} `;
            continue;
        }
        if (isUpperAlpha || isLowerAlpha || isDigit || char === "-" || char === "_" || code >= 128) {
            escaped += char;
            continue;
        }
        escaped += `\\${char}`;
    }
    return escaped;
}
export function escapeCssString(value) {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/"/g, '\\"')
        .replace(/\n/g, "\\a ")
        .replace(/\r/g, "\\d ")
        .replace(/\f/g, "\\c ");
}
export function buildStableSelector(el) {
    if (el.id && typeof el.id === "string")
        return `#${escapeCssIdentifier(el.id)}`;
    const compositionId = el.getAttribute("data-composition-id");
    if (compositionId)
        return `[data-composition-id="${escapeCssString(compositionId)}"]`;
    // Group wrappers carry no id/class; their data-hf-group value is the unique,
    // stable handle the source mutations write — use it so the wrapper is
    // selectable, patchable (move/scale), and addressable for ungroup.
    const group = el.getAttribute("data-hf-group");
    if (group)
        return `[data-hf-group="${escapeCssString(group)}"]`;
    return getPreferredClassSelector(el);
}
const ESCAPED_IDENTIFIER = String.raw `(?:[A-Za-z0-9_-]|[^\x00-\x7f]|\\[0-9a-f]{1,6} |\\[^0-9a-f\n\r\f])+`;
const ESCAPED_STRING = String.raw `"(?:[^"\\\n\r\f]|\\\\|\\"|\\a |\\d |\\c )+"`;
const CLASS_SELECTOR = new RegExp(`^\\.(?!-?[0-9]|-$)${ESCAPED_IDENTIFIER}$`);
const ATTRIBUTE_SELECTOR = new RegExp(`^\\[data-(?:composition-id|hf-group)=${ESCAPED_STRING}\\]$`);
/** Is `selector` one `buildStableSelector` makes for an element whose id is `id`. */
export function isStableSelector(selector, id) {
    if (selector.startsWith("#"))
        return Boolean(id) && selector === `#${escapeCssIdentifier(id ?? "")}`;
    return !id && (CLASS_SELECTOR.test(selector) || ATTRIBUTE_SELECTOR.test(selector));
}
export function getPreferredClassSelector(el) {
    const classes = Array.from(el.classList)
        .map((value) => value.trim())
        .filter(Boolean);
    if (classes.length === 0)
        return undefined;
    const preferred = classes.find((value) => value !== "clip" && !value.startsWith("__hf-")) ?? classes[0];
    return preferred ? `.${escapeCssIdentifier(preferred)}` : undefined;
}
function closestWithAny(el, names) {
    for (let node = el; node; node = node.parentElement) {
        const candidate = node;
        if (names.some((name) => candidate.hasAttribute(name)))
            return candidate;
    }
    return null;
}
export function readElementSource(el) {
    const [fileAttr] = SOURCE_HOST_ATTRS;
    const [idAttr, originalIdAttr] = COMPOSITION_ROOT_ATTRS;
    const host = closestWithAny(el, [fileAttr]);
    const root = closestWithAny(el, [idAttr]);
    return {
        file: host?.getAttribute(fileAttr) || null,
        compositionId: root?.getAttribute(idAttr) ?? null,
        originalCompositionId: root?.getAttribute(originalIdAttr) ?? null,
    };
}
