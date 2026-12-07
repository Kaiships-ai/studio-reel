export { A as AssetExists, C as ChargeRebase, r as rewriteAssetPath, a as rewriteAssetPaths, b as rewriteCssAssetUrls, c as rewriteInlineStyleAssetUrls } from './rewriteSubCompPaths-Din3wu98.js';
export { a as decodeCssEscapes, b as decodeWellFormedEscapes, c as decodedUrlPath, e as encodeUrlPath, s as splitUrlSuffix } from './urlPath-CYK47t9W.js';

/**
 * Shared primitives for scanning and rewriting asset paths in HTML/CSS.
 *
 * Used by: rewriteSubCompPaths (core), collectExternalAssets (producer),
 * localizeExternalAssets (CLI publish).
 */
/**
 * Regex matching CSS `url(...)` references — captures the quote style and the
 * raw URL. The URL group is anchored to non-whitespace at both ends so the
 * surrounding `\s*` can never overlap it (avoids polynomial-ReDoS backtracking);
 * the captured value is whitespace-bounded already, matching the old behavior
 * after callers `.trim()` it.
 */
declare const CSS_URL_RE: RegExp;
/** Attributes that may contain relative asset paths. */
declare const PATH_ATTRS: readonly ["src", "href"];
/** Returns true for URLs/prefixes that should never be rewritten. */
declare function isNonRelativeUrl(val: string): boolean;
declare function isPathInside(childPath: string, parentPath: string): boolean;

declare function rewriteSrcsetUrls(srcset: string, rewriteUrl: (url: string) => string): string;

export { CSS_URL_RE, PATH_ATTRS, isNonRelativeUrl, isPathInside, rewriteSrcsetUrls };
