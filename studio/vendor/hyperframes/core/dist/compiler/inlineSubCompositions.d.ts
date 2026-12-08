import { type ExternalScriptAttributes } from "./externalScripts.js";
import { type ImportMap } from "./importMaps.js";
import { type CompositionStyle } from "./scriptRuns.js";
/**
 * Shared sub-composition inlining logic.
 *
 * Both the core bundler (preview) and the producer compiler (render) need to
 * inline sub-composition HTML referenced via `data-composition-src`. This
 * module is the single source of truth for that transformation, eliminating
 * divergence that previously caused bugs (e.g. producer not setting
 * `data-composition-file`).
 */
import { type AssetExists } from "./rewriteSubCompPaths.js";
export declare const isLibraryCopy: (script: string) => boolean;
/** Marks each scene whose nodes a script outside it names by selector, id or class: a swap would strand it. */
export declare function refuseSwapsReachedByRootScripts(document: Document, rootScripts: string[]): void;
export interface InlineSubCompositionsOptions {
    /**
     * Resolve the HTML content for a sub-composition given its `data-composition-src` value.
     * Return `null` when the file cannot be found.
     */
    resolveHtml: (srcPath: string) => string | null;
    /** The project-relative file `resolveHtml` read for a src; asset paths rebase from its folder. */
    resolveFilePath?: (srcPath: string) => string | null;
    /**
     * Parse an HTML string into a Document. The returned object must expose
     * standard DOM APIs (querySelector, querySelectorAll, body, head, etc.).
     * Both linkedom's `parseHTML(...).document` and the core bundler's
     * `parseHTMLContent(...)` satisfy this contract.
     */
    parseHtml: (html: string) => Document;
    /**
     * Identity map produced by `assignBundledRuntimeCompositionIds`.
     * When provided, a host's ids are read from this map; a host it lacks (one
     * inside a scene) is read from its own attributes, as without a map.
     * The bundler uses this; the producer can omit it.
     */
    hostIdentityMap?: Map<Element, {
        authoredCompositionId: string | null;
        runtimeCompositionId: string | null;
    }>;
    /**
     * When true, rewrite `url(...)` references in inline `style` attributes
     * on sub-composition elements. The bundler enables this; the producer
     * can skip it.
     */
    rewriteInlineStyles?: boolean;
    /**
     * Prepare the inner root element before injecting it into the host.
     * The bundler's `prepareFlattenedInnerRoot` clones the element, strips
     * timing attributes, and adds `data-hf-inner-root`. When omitted, the
     * inner root's outerHTML is injected as-is.
     */
    flattenInnerRoot?: (innerRoot: Element) => Element;
    /**
     * When true, CSS selectors targeting the authored root use a compound
     * selector (`[scope][root]`) instead of a descendant (`[scope] [root]`).
     * Enable this in the producer path where the inner root merges onto
     * the host element via innerHTML — both attributes end up on the same
     * element and a descendant selector won't match.
     */
    compoundAuthoredRoot?: boolean;
    /**
     * Read declared variable defaults from a sub-composition's `<html>` element.
     * The bundler passes `readDeclaredDefaults`; the producer can omit this.
     */
    readVariableDefaults?: (docElement: Element) => Record<string, unknown>;
    /**
     * Parse host-level variable overrides from `data-variable-values`.
     * The bundler passes `parseHostVariableValues`; the producer can omit this.
     */
    parseHostVariables?: (host: Element) => Record<string, unknown>;
    /**
     * Build a CSS attribute selector for scoping, e.g.
     * `[data-composition-id="my-comp"]`. Defaults to a simple implementation
     * when not provided. The bundler passes `cssAttributeSelector` which
     * handles escaping.
     */
    buildScopeSelector?: (compId: string) => string;
    /**
     * Error label prefix used in wrapped composition scripts.
     * Defaults to `"[HyperFrames] composition script error:"`.
     */
    scriptErrorLabel?: string;
    /**
     * Probe for "does this project-root-relative path exist?". Supplied by
     * callers that can see the filesystem so a sub-composition's SIBLING asset
     * refs (`<link href="_shared.css">` next to the composition) resolve against
     * its own directory instead of 404ing at the project root. Omit it and plain
     * relative paths pass through unchanged. See `AssetExists`.
     */
    assetExists?: AssetExists;
    /**
     * Log a warning when a composition file cannot be resolved. `reason` is a
     * short, human-readable explanation (e.g. "the file is empty (0 bytes or
     * whitespace-only)") from `checkSubCompositionUsability` — present for
     * every skip except when `resolveHtml` returns `null` (file not found,
     * which callers detect themselves before calling `resolveHtml`).
     * Defaults to `console.warn`.
     */
    onMissingComposition?: (srcPath: string, reason?: string) => void;
    /** Tag each top-level host with `data-hf-scene` and report every part's scene, for preview swaps. */
    tagScenes?: boolean;
    readProjectScript?: (path: string) => string | null;
    /**
     * Told the size of each script and stylesheet generated for a mount: each wrapped script once
     * built, and each scoped sheet rule by rule as `scopeCssToComposition` reports it. May throw.
     */
    chargeEmitted?: (srcPath: string, bytes: number) => void;
    /** Told how many elements each mount copies, before it is copied. May throw. */
    chargeElements?: (srcPath: string, count: number) => void;
}
export interface ExternalLink {
    href: string;
    rel: string;
    crossorigin?: string;
    media?: string;
    title?: string;
    type?: string;
    disabled?: true;
}
/** Appends a hoisted link unless the document already has a live one it would duplicate. */
export declare function ensureExternalLinkTag(doc: Document, link: ExternalLink): void;
export interface InlineSubCompositionsResult {
    styles: CompositionStyle[];
    /** With `tagScenes`: the scene each entry of `styles` belongs to. */
    styleScenes: string[];
    scripts: string[];
    externalScriptSrcs: string[];
    scriptItems: Array<{
        kind: "inline";
        content: string;
        scene?: string;
    } | ({
        kind: "external";
        src: string;
        scene?: string;
    } & ExternalScriptAttributes)>;
    /** May list one link more than once; `ensureExternalLinkTag` dedupes. */
    externalLinks: ExternalLink[];
    variablesByComp: Record<string, Record<string, unknown>>;
    /** Mounted files' import maps, addresses rebased; emit with `emitMountedModuleScripts`. */
    importMaps: ImportMap[];
    /** Mounted files' inline module scripts, each already carrying its scoped `__hyperframes`. */
    moduleScripts: string[];
}
/**
 * Inline sub-compositions into a document. For each host element in `hosts`:
 *
 * 1. Resolve the sub-composition HTML via `options.resolveHtml`
 * 2. Parse it, resolve template, body, or bare-fragment content
 * 3. Find the inner `[data-composition-id]` root
 * 4. Extract `<style>` elements, scope CSS, collect them
 * 5. Extract `<script>` elements, wrap inline scripts, collect them
 * 6. Collect external script `src` URLs for deduplication
 * 7. Rewrite asset paths (and optionally inline-style asset URLs)
 * 8. Copy dimension attrs from inner root to host if missing
 * 9. Set `data-composition-file` on host
 * 10. Remove `data-composition-src` from host
 * 11. Inject the content into the host element
 */
export declare function inlineSubCompositions(document: Document, hosts: Element[], options: InlineSubCompositionsOptions): InlineSubCompositionsResult;
