export { FLATTENED_INNER_ROOT_STRIP_ATTRS } from "../runtime/flattenedRoot.js";
import { type MediaDurationProber } from "./htmlCompiler.js";
export declare function restoreCssPlaceholders(css: string, texts: ReadonlyMap<string, string>): string;
export type BundledHostCompositionIdentity = {
    authoredCompositionId: string | null;
    runtimeCompositionId: string | null;
};
export declare function assignBundledRuntimeCompositionIds(hosts: Element[], counts?: Map<string, number>): Map<Element, BundledHostCompositionIdentity>;
export declare function prepareFlattenedInnerRoot(innerRoot: Element): Element;
export declare function parsesAsScript(source: string): boolean;
export interface BundleScriptProvenance {
    input: string;
    output: string;
    sourceMap: string;
    sourceURL?: string;
}
export interface BundleOptions {
    /** Optional source mapping for inspection; does not alter bundled HTML. */
    scriptProvenance?: (script: BundleScriptProvenance) => void;
    /** Project-relative HTML entry to bundle. Defaults to `index.html`. */
    entryFile?: string;
    stampHfIds?: boolean;
    /** Optional media duration prober (e.g., ffprobe). If omitted, media durations are not resolved. */
    probeMediaDuration?: MediaDurationProber;
    /**
     * How to handle the HyperFrames runtime <script> tag. Default: `"inline"`.
     *
     * - `"inline"` — embed the runtime IIFE body directly into the bundle. Produces
     *   genuinely self-contained HTML. Right for CLI render output, validate,
     *   snapshot, and any "ship a single .html file" use case.
     * - `"placeholder"` — emit `<script ... src=""></script>` so the caller can
     *   substitute it with a real URL via string replace. Used by the dev studio
     *   server and vite preview to point at a local runtime endpoint, which keeps
     *   the runtime cacheable across hot-reloads instead of re-inlining ~150 KB
     *   on every change.
     *
     * The `HYPERFRAME_RUNTIME_URL` env var, when set, takes precedence over both
     * modes and emits `<script ... src="<URL>">` directly.
     */
    runtime?: "inline" | "placeholder";
    /**
     * Inline .cube LUTs referenced from data-color-grading. Default: true for
     * self-contained renders/exports. Studio preview disables this so the editor
     * keeps showing project asset paths instead of giant data URLs.
     */
    inlineColorGradingLuts?: boolean;
    /**
     * Inline fonts, raster images (img/href/poster/srcset/CSS url()) and color grading LUTs as data
     * URLs, up to the per-asset size ceiling. Default: true, for a genuinely self-contained bundle. Set
     * false when the caller serves the project's own files alongside the bundle (e.g. a same-origin
     * asset route): assets then keep their authored relative URL, which the caller resolves.
     * `inlineColorGradingLuts` narrows LUTs further; it cannot inline a LUT this option excluded.
     */
    inlineAssets?: boolean;
    /** Preview only: tag each scene's host, styles and scripts (`data-hf-scene`) so one can be swapped. */
    sceneParts?: boolean;
    /** Warn when the compiled HTML breaks the HyperFrames contract (default true). */
    staticGuard?: boolean;
    /** Called once per build for each project file the build reads or looks for. */
    onRead?: (filePath: string) => void;
    /**
     * Project files the build never reads; a refused file keeps its authored reference. Git metadata and env files
     * always; `"studio"`, the default, also refuses the app's records under `.hyperframes/`, as every file server does.
     */
    privateFiles?: BundlePrivateFiles;
}
/** Plain data, so the option crosses to a build thread and keys a shared build. */
export type BundlePrivateFiles = "vcs-and-secrets" | "studio";
export declare function bundleToSingleHtml(projectDir: string, options?: BundleOptions): Promise<string>;
/**
 * Compile-time counterpart of the runtime's injectCompositionCssVariables:
 * every element declaring data-composition-variables gets a scoped stylesheet
 * rule so var(--slug, literal) references resolve during body parse. The
 * runtime injection remains define-if-absent, so it won't double-apply.
 *
 * `variablesByComp` (host-merged sub-composition values, keyed by runtime
 * composition id) adds one rule per scope — the flattened inner root loses
 * its data-composition-id, so the host selector is the only stable anchor.
 * Exported for the producer's render compiler, which inlines sub-compositions
 * through the shared module rather than this bundler.
 * Returns whether a style element was appended.
 */
export declare function emitRootCompositionVariableStyles(document: Document, variablesByComp?: Record<string, Record<string, unknown>>, overrides?: Record<string, unknown>, options?: {
    chargeBytes?: (bytes: number) => void;
}): boolean;
/** The most CSS the compile-time composition-variable rules may add up to when the caller sets no budget of its own. */
export declare const MAX_COMPOSITION_VARIABLE_STYLE_BYTES: number;
