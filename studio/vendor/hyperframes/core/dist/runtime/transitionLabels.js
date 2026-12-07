export const TRANSITION_LABEL_PREFIX = "hf:transition:";
function transitionParts(label) {
    if (!label.startsWith(TRANSITION_LABEL_PREFIX))
        return null;
    const parts = label.slice(TRANSITION_LABEL_PREFIX.length).split(":");
    if (parts.length < 3 || !parts[0] || !parts[1])
        return null;
    return [parts[0], parts[1]];
}
function findTimedElement(doc, markerId) {
    for (const candidate of [markerId, `el-${markerId}`]) {
        const byId = doc.getElementById(candidate);
        if (byId?.hasAttribute("data-start"))
            return byId;
    }
    return (Array.from(doc.querySelectorAll("[data-start]")).find((element) => element.getAttribute("data-hf-id") === markerId ||
        element.getAttribute("data-composition-id") === markerId) ?? null);
}
function labelsOf(timeline) {
    try {
        return timeline?.getLabels?.() ?? timeline?.labels ?? {};
    }
    catch {
        return {};
    }
}
export function transitionLabelsForDocument(doc, timelines) {
    const labels = new Map();
    if (!timelines)
        return labels;
    for (const timeline of Object.values(timelines)) {
        for (const label of Object.keys(labelsOf(timeline))) {
            const pair = transitionParts(label);
            if (!pair)
                continue;
            const outgoing = findTimedElement(doc, pair[0]);
            const incoming = findTimedElement(doc, pair[1]);
            if (outgoing && incoming) {
                labels.set(outgoing, label);
                labels.set(incoming, label);
            }
        }
    }
    return labels;
}
