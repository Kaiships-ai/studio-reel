export const COMPOSITION_SRC_ATTR = "data-composition-src";
export const CODE_LOADING_ATTRS = new Set([COMPOSITION_SRC_ATTR]);
const COMPOSITION_FILE_ATTR = "data-composition-file";
export const SOURCE_HOST_ATTRS = [COMPOSITION_FILE_ATTR, COMPOSITION_SRC_ATTR];
export const COMPOSITION_ROOT_ATTRS = [
    "data-composition-id",
    "data-hf-original-composition-id",
];
function nextInDocumentOrder(element, root) {
    if (element.firstElementChild)
        return element.firstElementChild;
    for (let at = element; at && at !== root; at = at.parentElement)
        if (at.nextElementSibling)
            return at.nextElementSibling;
    return null;
}
export function dropAuthoredCompositionFiles(root) {
    for (let el = root.firstElementChild; el; el = nextInDocumentOrder(el, root)) {
        for (const name of el.getAttributeNames())
            if (name.toLowerCase() === COMPOSITION_FILE_ATTR)
                el.removeAttribute(name);
        const browserTemplateContent = el.localName === "template" && !el.hasChildNodes()
            ? el.content
            : null;
        if (browserTemplateContent)
            dropAuthoredCompositionFiles(browserTemplateContent);
    }
}
