/** One match as `matchAll` reports it: where it starts, then the full text and each group. */
interface ScanMatch<G extends Array<string | undefined>> {
    index: number;
    parts: [string, ...G];
}
type UrlParts = [quote: string, url: string];
type ImportParts = [
    urlQuote: string | undefined,
    url: string | undefined,
    quote: string | undefined,
    path: string | undefined,
    media: string
];
type HashRefParts = [pre: string, quote: string, id: string, post: string];
type SceneUrlParts = [
    urlQuote: string | undefined,
    url: string | undefined,
    quote: string | undefined,
    path: string | undefined
];
/** Matches of `/\burl\(\s*(["']?)([^)"'\s](?:[^)"']*[^)"'\s])?)\1\s*\)/g`. */
declare const cssUrlMatches: (source: string) => Generator<ScanMatch<UrlParts>, any, any>;
/** Matches of `/\burl\(\s*(["']?)([^)"']+)\1\s*\)/g`. */
declare const rawCssUrlMatches: (source: string) => Generator<ScanMatch<UrlParts>, any, any>;
type Replacer<M> = M extends ScanMatch<infer G> ? (full: string, ...groups: G) => string : never;
/** `source.replace(pattern, replace)` for the matches a scan found in `source`. */
declare function replaceMatches<M extends ScanMatch<Array<string | undefined>>>(source: string, matches: Iterable<M>, replace: Replacer<M>): string;
/** Matches of `/@import\s+(?:url\(\s*(["']?)([^)"']+)\1\s*\)|(["'])([^"']+)\3)\s*([^;]*);\s*\/g`. */
declare function cssImportMatches(source: string): Generator<ScanMatch<ImportParts>>;
/** Matches of `/(url\(\s*)(["']?)#([^"')\s]+)\2(\s*\))/gi`. */
declare function urlHashRefMatches(source: string): Generator<ScanMatch<HashRefParts>>;
/** Matches of `/url\(\s*(['"]?)(.*?)\1\s*\)|@import\s+(['"])(.*?)\3/gi`. */
declare function sceneCssUrlMatches(source: string): Generator<ScanMatch<SceneUrlParts>>;
/** Matches of `/@import\s+url\([^)]*\)\s*;|@import\s+["'][^"']+["']\s*;/gi`. */
declare function importRuleMatches(source: string): Generator<ScanMatch<[]>>;
/** `/(?:^|;|\{)\s*background(?:-image)?\s*:[^;}]*(?:\bgradient\s*\(|url\s*\()/i.test(source)`. */
declare function hasBackgroundImageDeclaration(source: string): boolean;
/** Matches of `/background(?:-image)?\s*:\s*[^;}"']*?url\(\s*["']?(https?:\/\/[^"')]+)["']?\s*\)/gi`. */
declare function remoteBackgroundUrlMatches(source: string): Generator<ScanMatch<[url: string]>>;
/** Matches of `/url\(["']?(https?:\/\/[^"')]+)["']?\)/gi`. */
declare const remoteFontFaceUrlMatches: (source: string) => Generator<ScanMatch<[url: string]>, any, any>;
/** Matches of `/url\(["']?(?!data:|file:|https?:\/\/)([^"')]+)["']?\)/gi`. */
declare const localFontFaceUrlMatches: (source: string) => Generator<ScanMatch<[url: string]>, any, any>;
type BareOrQuotedParts = [
    double: string | undefined,
    single: string | undefined,
    bare: string | undefined
];
/** Matches of `/\burl\(\s*(?:"([^"]+)"|'([^']+)'|([^"')\s]+))\s*\)/gi`. */
declare function bareOrQuotedCssUrlMatches(source: string): Generator<ScanMatch<BareOrQuotedParts>>;
/** Matches of `/\b(?:-webkit-)?mask-image\s*:\s*[^;{}]*url\(\s*(?:"([^"]+)"|'([^']+)'|([^"')\s]+))\s*\)/gi`. */
declare function maskImageUrlMatches(source: string): Generator<ScanMatch<BareOrQuotedParts>>;
/** Matches of `/<style\b[^>]*>([\s\S]*?)<\/style>/gi`. */
declare function styleBlockMatches(source: string): Generator<ScanMatch<[css: string]>>;
/** Matches of `/@font-face\s*\{([^}]*)\}/gi`. */
declare function fontFaceBlockMatches(source: string): Generator<ScanMatch<[body: string]>>;
/** Matches of `/\/\*[\s\S]*?\*\//g`. */
declare function blockCommentMatches(source: string): Generator<ScanMatch<[]>>;
/** Matches of `/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi`. */
declare function stylesheetLinkMatches(source: string): Generator<ScanMatch<[]>>;
/** Matches of `/([^{}]+)\{([^}]*)\}/g`. */
declare function cssRuleMatches(source: string): Generator<ScanMatch<[selector: string, declarations: string]>>;

export { type ScanMatch, bareOrQuotedCssUrlMatches, blockCommentMatches, cssImportMatches, cssRuleMatches, cssUrlMatches, fontFaceBlockMatches, hasBackgroundImageDeclaration, importRuleMatches, localFontFaceUrlMatches, maskImageUrlMatches, rawCssUrlMatches, remoteBackgroundUrlMatches, remoteFontFaceUrlMatches, replaceMatches, sceneCssUrlMatches, styleBlockMatches, stylesheetLinkMatches, urlHashRefMatches };
