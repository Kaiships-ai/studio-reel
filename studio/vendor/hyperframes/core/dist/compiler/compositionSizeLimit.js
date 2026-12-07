import { statSync } from "node:fs";
import { MAX_COMPOSITION_HTML_BYTES, MAX_EXPANDED_COMPOSITION_BYTES } from "@hyperframes/lint";
import { terminalText } from "../terminalText.js";
export { MAX_COMPOSITION_HTML_BYTES, MAX_EXPANDED_COMPOSITION_BYTES };
const COMPOSITION_TOO_LARGE = "COMPOSITION_TOO_LARGE";
const megabytes = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
const quotedForTerminalAndLogs = (file) => `"${terminalText(file)}"`;
const MAX_COMPOSITION_MOUNTS = 10_000;
/** About 4x the largest composition in 7 days of production renders (24,800 elements). */
export const MAX_EXPANDED_ELEMENTS = 100_000;
class CompositionTooLargeError extends Error {
    publicMetadata;
    code = COMPOSITION_TOO_LARGE;
    // The producer server reads these off the error for the wire envelope.
    owner = "user";
    retryable = false;
    constructor(message, publicMetadata) {
        super(message);
        this.publicMetadata = publicMetadata;
        this.name = "CompositionTooLargeError";
    }
}
export function isCompositionTooLargeError(error) {
    return error instanceof Error && "code" in error && error.code === COMPOSITION_TOO_LARGE;
}
const fileTooLarge = (file, bytes) => new CompositionTooLargeError(`Composition file ${quotedForTerminalAndLogs(file)} is ${megabytes(bytes)}, over the ` +
    `${megabytes(MAX_COMPOSITION_HTML_BYTES)} limit for one composition HTML file. ` +
    "Keep large data such as images, fonts and JSON in separate asset files and reference " +
    "them by path instead of inlining them.", { bytes, limitBytes: MAX_COMPOSITION_HTML_BYTES });
const limitText = `One render generates at most ${megabytes(MAX_EXPANDED_COMPOSITION_BYTES)}`;
export const REMOTE_SCRIPTS = "remote scripts";
export const REMOTE_STYLESHEETS = "remote stylesheets";
export const LOCAL_SCRIPTS = "local scripts";
export const LOCAL_STYLESHEETS = "local stylesheets";
export const ENTRY_PAGE = "the entry page";
function generatedTooLarge(file, bytes) {
    if (file === "composition variables") {
        return (`Composition variable styles add up to ${megabytes(bytes)}. ${limitText}. ` +
            "Shorten the variable values or declare them on fewer elements.");
    }
    if (file === "variable media sources") {
        return (`Variable-bound media sources add up to ${megabytes(bytes)}. ${limitText}. ` +
            "Use shorter URLs or bind fewer elements.");
    }
    if (file === LOCAL_SCRIPTS) {
        return (`Local scripts copied into their tags add up to ${megabytes(bytes)}. ${limitText}. ` +
            "Name each script file in one tag.");
    }
    if (file === LOCAL_STYLESHEETS) {
        return (`Local stylesheets copied into the page add up to ${megabytes(bytes)}. ${limitText}. ` +
            "Link each stylesheet once and import each file once.");
    }
    if (file === REMOTE_SCRIPTS || file === REMOTE_STYLESHEETS) {
        return (`Inlined ${file} add up to ${megabytes(bytes)}. ${limitText}. ` +
            "Bundle scripts and fonts with the project, or link each one once.");
    }
    return (`Scripts, styles and rebased asset paths generated for compositions, ending at ${quotedForTerminalAndLogs(file)}, add up to ` +
        `${megabytes(bytes)}. One render generates at most ` +
        `${megabytes(MAX_EXPANDED_COMPOSITION_BYTES)} for its mounts. Merge small inline scripts ` +
        "and style rules, keep data-composition-id values short, or mount scenes fewer times.");
}
/** Adds up every mount a render inlines, and what it generates for them, and throws past a limit. */
export class CompositionExpansionBudget {
    bytes = 0;
    mounts = 0;
    generated = 0;
    elements = 0;
    chargeElements(file, count) {
        this.elements += count;
        if (this.elements <= MAX_EXPANDED_ELEMENTS)
            return;
        throw new CompositionTooLargeError((file === ENTRY_PAGE
            ? `The entry page holds ${this.elements} elements. `
            : `Sub-composition mounts, ending at ${quotedForTerminalAndLogs(file)}, add up to ${this.elements} elements. `) +
            `One render inlines at most ${MAX_EXPANDED_ELEMENTS} elements. Mount large or repeated scenes fewer times.`, {
            bytes: this.bytes,
            limitBytes: MAX_EXPANDED_COMPOSITION_BYTES,
            elements: this.elements,
            limitElements: MAX_EXPANDED_ELEMENTS,
            exceeded: "elements",
        });
    }
    /** `bytes` may be negative when a reserved upper bound is settled to the real size. */
    chargeGenerated(file, bytes) {
        this.generated += bytes;
        if (this.generated <= MAX_EXPANDED_COMPOSITION_BYTES)
            return;
        throw new CompositionTooLargeError(generatedTooLarge(file, this.generated), {
            bytes: this.generated,
            limitBytes: MAX_EXPANDED_COMPOSITION_BYTES,
            exceeded: "generated",
        });
    }
    get generatedRoom() {
        return MAX_EXPANDED_COMPOSITION_BYTES - this.generated;
    }
    chargeGeneratedIfItFits(bytes) {
        if (this.generated + bytes > MAX_EXPANDED_COMPOSITION_BYTES)
            return false;
        this.generated += bytes;
        return true;
    }
    charge(file, bytes) {
        this.bytes += bytes;
        this.mounts += 1;
        if (this.bytes <= MAX_EXPANDED_COMPOSITION_BYTES && this.mounts <= MAX_COMPOSITION_MOUNTS) {
            return;
        }
        throw new CompositionTooLargeError(`Sub-composition mounts, ending at ${quotedForTerminalAndLogs(file)}, add up to ${megabytes(this.bytes)} ` +
            `across ${this.mounts} mounts. One render inlines at most ` +
            `${megabytes(MAX_EXPANDED_COMPOSITION_BYTES)} of composition HTML in at most ` +
            `${MAX_COMPOSITION_MOUNTS} mounts. Mount large or repeated scenes fewer times.`, {
            bytes: this.bytes,
            limitBytes: MAX_EXPANDED_COMPOSITION_BYTES,
            mounts: this.mounts,
            exceeded: this.mounts > MAX_COMPOSITION_MOUNTS ? "mounts" : "bytes",
        });
    }
}
/**
 * Throws {@link CompositionTooLargeError} when `path` is a file over the limit, before anything
 * reads it. A missing path or a folder passes, so the caller's own read reports it as before.
 */
export function assertCompositionFileSize(path, file) {
    let bytes;
    try {
        const stats = statSync(path);
        if (!stats.isFile())
            return;
        bytes = stats.size;
    }
    catch {
        return;
    }
    if (bytes > MAX_COMPOSITION_HTML_BYTES)
        throw fileTooLarge(file, bytes);
}
