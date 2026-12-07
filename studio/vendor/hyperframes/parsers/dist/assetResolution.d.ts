import { A as AssetExists } from './rewriteSubCompPaths-Din3wu98.js';

/** The subset of `node:path` that `isWithinProjectRoot` needs to run under
 * an injected platform (tests pass `path.win32` / `path.posix`). */
interface PathModuleLike {
    resolve: (...segments: string[]) => string;
    relative: (from: string, to: string) => string;
    isAbsolute: (path: string) => boolean;
}
/**
 * Shared local-asset resolution helpers for every package that maps
 * composition asset URLs to files on disk (lint project rules, the HEVC
 * preview check, studio-server's media codec scan). Import via the
 * `@hyperframes/parsers/asset-resolution` subpath.
 */
declare function isRemoteOrInlineUrl(url: string): boolean;
/**
 * True when a URL still contains an unresolved templating placeholder —
 * `<<token>>`, `{{ token }}`, or `${token}` — that a build or templating step
 * substitutes before render. The static linter runs before that substitution,
 * so it cannot resolve such a value to a file on disk and must not report it as
 * a missing asset. Check the RAW url, before any `cleanAssetUrl()` step: that
 * splits on `?`/`#`, which also chops inside a `${...}` expression. (The `__UPPER__`
 * placeholder shape is combined with this in `isUnresolvedAssetPlaceholder` below, the
 * shared predicate asset-src sites skip on.)
 */
declare function hasUnresolvedTemplatingToken(url: string): boolean;
/**
 * True when an asset src is a build-time placeholder rather than a resolvable path:
 * the `__UPPER__` shape (e.g. `__DURATION__`) or an unresolved templating token
 * (`<<...>>`, `{{...}}`, `${...}`). Pass the RAW src, before any `cleanAssetUrl()` step —
 * cleanAssetUrl splits on `?`/`#`, which would chop inside a `${...}` expression and defeat
 * the token match. Remote/inline URL handling is deliberately NOT folded in: call sites
 * differ (e.g. audio uses a narrower http/data/blob check), so each keeps its own.
 *
 * This is the single skip predicate every asset-src lint / codec / compile site should
 * route through, so the placeholder rules can't drift apart across call sites.
 */
declare function isUnresolvedAssetPlaceholder(rawSrc: string): boolean;
/**
 * Collect active, local composition paths in document order, including template content.
 * Paths are physical file names relative to the project root at every nesting level.
 */
declare function collectSubCompositionSrcs(html: string): string[];
declare function cleanAssetUrl(url: string): string;
/**
 * `pathModule` defaults to the host's native `node:path`, so every existing
 * caller gets its actual OS's separator and drive-letter rules unchanged.
 * Tests inject `path.win32` / `path.posix` to exercise both platforms' rules
 * from a single OS (same pattern as producer/fileServer.ts's `isPathInside`).
 */
declare function isWithinProjectRoot(projectDir: string, candidate: string, pathModule?: PathModuleLike): boolean;
declare function resolveLocalAssetCandidates(projectDir: string, url: string): string[];
declare function namesAnotherNetworkRoot(base: string, target: string): boolean;
/** `AssetExists` for a project on disk; a path outside it (a share, another drive) is missing, never looked at. */
declare function projectAssetExists(projectDir: string): AssetExists;
declare function srcOnAnotherNetworkRoot(projectDir: string, src: string): boolean;
/** The project file a data-composition-src names, as the preview reads it; null when it leaves the project. */
declare function resolveCompositionSrc(projectDir: string, src: string): string | null;
declare function localAbsoluteAssetFile(projectDir: string, src: string): string | null;
declare function resolveExistingLocalAsset(projectDir: string, url: string): {
    resolved: string;
    rootRelativePath: string;
} | null;
/** The project file a `src` authored in `compositionFile` loads in preview and render; null when none exists. */
declare function resolveAuthoredAssetFile(projectDir: string, compositionFile: string, src: string): string | null;
/** Resolves a media `src` like a browser URL (`..` clamps at the project root); a miss returns the base-dir join. */
declare function resolveProjectRelativeSrc(src: string, relativeOrAbsoluteBase: string, relativeOrAbsoluteCompiled?: string): string;
/** Blanks out comments, `<style>`, and `<script>` bodies so tag-scanning
 * regexes don't false-positive on commented-out or scripted markup. */
declare function maskNonScannableRanges(html: string): string;
type ProjectFileRead = {
    kind: "file";
    text: string;
} | {
    kind: "folder";
} | {
    kind: "missing";
};
declare function decodeTextHonoringBom(bytes: Buffer): string;
declare const readTextFile: (path: string) => string;
/** Reads through one descriptor, so the file-type check and the read see the same file. */
declare function readProjectFile(path: string): ProjectFileRead;

export { type ProjectFileRead, cleanAssetUrl, collectSubCompositionSrcs, decodeTextHonoringBom, hasUnresolvedTemplatingToken, isRemoteOrInlineUrl, isUnresolvedAssetPlaceholder, isWithinProjectRoot, localAbsoluteAssetFile, maskNonScannableRanges, namesAnotherNetworkRoot, projectAssetExists, readProjectFile, readTextFile, resolveAuthoredAssetFile, resolveCompositionSrc, resolveExistingLocalAsset, resolveLocalAssetCandidates, resolveProjectRelativeSrc, srcOnAnotherNetworkRoot };
