// `caption-transform`: reads and moves caption words, on a wrapper so the word's own tweens keep running.
import { MAX_DESCRIBE_HANDLES } from "../editingElement.js";
import { captionWordSpans, isCaptionIndex, isRecord } from "./captionWords.js";
const REST = { x: 0, y: 0, scale: 1, rotation: 0 };
const PARTS = new Set(Object.keys(REST));
/** Largest |x|, |y|, scale or rotation a caption word's transform may hold, in either direction. */
export const MAX_CAPTION_TRANSFORM = 100_000;
const isBounded = (value) => Number.isFinite(value) && Math.abs(value) <= MAX_CAPTION_TRANSFORM;
function transformPart(set) {
    if (!isRecord(set))
        return null;
    const valid = Object.entries(set).every(([key, v]) => PARTS.has(key) && isBounded(v));
    return valid ? set : null;
}
function entry(value) {
    if (!isRecord(value))
        return null;
    const { group, word, set, ...rest } = value;
    if (Object.keys(rest).length || !isCaptionIndex(group) || !isCaptionIndex(word))
        return null;
    if (!("set" in value))
        return { group, word };
    const part = transformPart(set);
    return part ? { group, word, set: part } : null;
}
export function captionTransformParams(params) {
    if (!isRecord(params) || Object.keys(params).join() !== "entries")
        return null;
    const { entries } = params;
    if (!Array.isArray(entries) || !entries.length || entries.length > MAX_DESCRIBE_HANDLES)
        return null;
    const parsed = entries.map(entry);
    return parsed.includes(null) ? null : { entries: parsed };
}
const frameGsap = () => window.gsap;
const CSS_PARTS = [
    ["x", /translate\(([^,]+)px,\s*[^)]+px\)/],
    ["y", /translate\([^,]+px,\s*([^)]+)px\)/],
    ["scale", /scale\(([^)]+)\)/],
    ["rotation", /rotate\(([^)]+)deg\)/],
];
/** GSAP keeps transforms in its own cache, so read through it when the page has it. */
function readTransform(el) {
    const gsap = frameGsap();
    const read = { ...REST };
    for (const [part, pattern] of CSS_PARTS) {
        if (gsap?.getProperty)
            read[part] = gsap.getProperty(el, part) || REST[part];
        else {
            const match = (el.style.transform || "").match(pattern);
            if (match)
                read[part] = parseFloat(match[1]);
        }
    }
    return read;
}
function writeTransform(el, { x, y, scale, rotation }) {
    const gsap = frameGsap();
    if (gsap?.set)
        gsap.set(el, { x, y, scale, rotation });
    else
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rotation.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
}
function wrapperOf(word) {
    if (word.dataset.captionWrapper === "true")
        return word;
    const parent = word.parentElement;
    if (parent?.dataset.captionWrapper === "true")
        return parent;
    const wrapper = document.createElement("span");
    wrapper.style.display = "inline-block";
    wrapper.dataset.captionWrapper = "true";
    word.parentNode?.insertBefore(wrapper, word);
    wrapper.appendChild(word);
    return wrapper;
}
function wordAt(group, word) {
    const el = document.querySelectorAll(".caption-group")[group];
    return el ? (captionWordSpans(el)[word] ?? null) : null;
}
export function captionTransform({ entries }) {
    const words = entries.map(({ group, word, set }) => {
        const el = wordAt(group, word);
        if (!el)
            return null;
        const wrapper = wrapperOf(el);
        if (set)
            writeTransform(wrapper, { ...readTransform(wrapper), ...set });
        const { left, top, width, height } = el.getBoundingClientRect();
        return { transform: readTransform(wrapper), rect: { x: left, y: top, width, height } };
    });
    return { words };
}
