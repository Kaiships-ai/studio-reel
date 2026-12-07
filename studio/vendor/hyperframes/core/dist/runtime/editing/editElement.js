// `edit-element`: a property panel edit drawn live on one element: inline styles and attributes,
// null removing one. The reply carries what each name held before, so a failed save can put it back.
import { EDITING_ELEMENT_HANDLE } from "../editingElement.js";
import { elementForHandle } from "../editingHandles.js";
import { isStylableElement } from "../domRealm.js";
import { DATA_ATTRIBUTE, holdsOnlyTextMarkup, MAX_EDIT_VALUE, MAX_TEXT_MARKUP } from "./textMarkup.js";
export const MAX_EDIT_ENTRIES = 64;
export { MAX_EDIT_VALUE };
const STYLE_NAME = /^(?:-?[a-z][a-z0-9-]*|--[\w\u0080-\uffff-]+)$/;
const PANEL_ATTRIBUTES = new Set(["loop", "muted", "alt", "title", "src"]);
const MEDIA_TAGS = new Set(["img", "video", "audio"]);
const isAttributeName = (name) => DATA_ATTRIBUTE.test(name) || PANEL_ATTRIBUTES.has(name);
export function isTextMarkup(html) {
    if (html.length > MAX_TEXT_MARKUP)
        return false;
    const holder = document.createElement("template");
    holder.innerHTML = html;
    return holdsOnlyTextMarkup(holder.content);
}
export const openTextEdits = new WeakSet();
const isValue = (value) => value === null || (typeof value === "string" && value.length <= MAX_EDIT_VALUE);
function entries(value, valid) {
    if (!Array.isArray(value) || value.length > MAX_EDIT_ENTRIES)
        return null;
    const ok = value.every((entry) => Array.isArray(entry) && valid(entry));
    return ok ? value : null;
}
const styleEntry = ([name, value, priority, ...rest]) => typeof name === "string" &&
    STYLE_NAME.test(name) &&
    isValue(value) &&
    (priority === undefined || priority === "important") &&
    rest.length === 0;
const attributeEntry = ([name, value, ...rest]) => typeof name === "string" && isAttributeName(name) && isValue(value) && rest.length === 0;
const EDIT_KEYS = new Set([
    "attributes,handle,styles",
    "attributes,handle,html,styles",
    "attributes,expect,handle,html,styles",
]);
const isOptionalMarkup = (value) => value === undefined || (typeof value === "string" && value.length <= MAX_TEXT_MARKUP);
const markupFieldsOk = (html, expect) => isOptionalMarkup(html) &&
    isOptionalMarkup(expect) &&
    (expect === undefined || html !== undefined);
export function parseEditElement(params) {
    if (Object.prototype.toString.call(params) !== "[object Object]")
        return null;
    const record = params;
    const keys = Object.keys(record).sort().join();
    if (!EDIT_KEYS.has(keys))
        return null;
    const { handle, html, expect } = record;
    if (typeof handle !== "string" || !EDITING_ELEMENT_HANDLE.test(handle))
        return null;
    if (!markupFieldsOk(html, expect))
        return null;
    const styles = entries(record.styles, styleEntry);
    const attributes = entries(record.attributes, attributeEntry);
    if (!styles || !attributes)
        return null;
    const parsed = { handle, styles, attributes };
    if (html !== undefined)
        parsed.html = html;
    if (expect !== undefined)
        parsed.expect = expect;
    return parsed;
}
const NOT_APPLIED = { applied: false, styles: [], attributes: [] };
function refused(element, { attributes, html, expect }) {
    if (attributes.some(([name]) => name === "src") && !MEDIA_TAGS.has(element.localName))
        return true;
    if (expect !== undefined && (openTextEdits.has(element) || element.innerHTML !== expect))
        return true;
    return html !== undefined && !(isTextMarkup(element.innerHTML) && isTextMarkup(html));
}
function valuesBefore(element, { styles, attributes, html }) {
    const style = element.style;
    return {
        applied: true,
        styles: styles.map(([name]) => {
            const value = style.getPropertyValue(name) || null;
            return style.getPropertyPriority(name) ? [name, value, "important"] : [name, value];
        }),
        attributes: attributes.map(([name]) => [name, element.getAttribute(name)]),
        ...(html !== undefined && { html: element.innerHTML }),
    };
}
function draw(element, { styles, attributes, html }) {
    for (const [name, value, priority] of styles) {
        if (value === null)
            element.style.removeProperty(name);
        else
            element.style.setProperty(name, value, priority ?? "");
    }
    for (const [name, value] of attributes) {
        if (value === null)
            element.removeAttribute(name);
        else
            element.setAttribute(name, value);
    }
    if (html !== undefined)
        element.innerHTML = html;
}
/** Draws nothing it could not put back: `src` off media, a too-long value, or non-text markup. */
export function editElement(params) {
    const element = elementForHandle(params.handle);
    if (!isStylableElement(element) || refused(element, params))
        return NOT_APPLIED;
    const before = valuesBefore(element, params);
    if (![...before.styles, ...before.attributes].every(([, value]) => isValue(value)))
        return NOT_APPLIED;
    draw(element, params);
    return before;
}
