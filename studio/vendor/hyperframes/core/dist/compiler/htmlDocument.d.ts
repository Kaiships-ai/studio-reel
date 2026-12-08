import { escapeInlineScriptSource, RUNTIME_BOOTSTRAP_ATTR } from "./htmlTokens.js";
export { escapeInlineScriptSource, RUNTIME_BOOTSTRAP_ATTR };
export interface SceneRootLookup {
    root: Element | null;
    hasTemplate: boolean;
    hasLiveRoot: boolean;
}
export declare function locateSceneRoot(html: string): SceneRootLookup;
export declare function isTemplateEntry(html: string): boolean;
export declare function isFullHtmlDocument(html: string): boolean;
/**
 * Parse a full HTML document or wrap a fragment so linkedom consistently puts
 * fragment content under document.body.
 */
export declare function parseHTMLContent(html: string): Document;
export declare function stripEmbeddedRuntimeScripts(html: string): string;
export declare function isRuntimeFileUrl(src: string | null | undefined): boolean;
export declare function mapStartTagsAndStyles(html: string, map: {
    tag: (tag: string) => string;
    style: (css: string) => string;
}): string;
export interface SourceTag {
    start: number;
    endAfterBracket: number;
    lowercaseName: string;
    closing: boolean;
}
export declare function tagsOutsideCommentsAndRawText(html: string): Generator<SourceTag>;
export declare function findStartTags(html: string, name: string): number[];
export declare function hasCompositionOutsideTemplates(html: string): boolean;
/** Insert markup before the document's own `</head>`, `</body>` or `</template>`; null if it has none. */
export declare function insertBeforeCloseTag(html: string, name: "head" | "body" | "template", markup: string): string | null;
export declare function insertRuntimeTag(html: string, tag: string, atHeadStart?: boolean): string;
export declare function markForAnotherSite(html: string): string;
/**
 * Insert raw tag markup at the very start of `<head>`, ahead of every author
 * script (inline or external). Falls back to just before `<body>`, then to the
 * top of the document, for fragments that carry neither.
 */
export declare function injectTagsAtHeadStart(html: string, tags: string): string;
export declare function headContentStart(html: string): number;
export declare function injectScriptsAtHeadStart(html: string, scripts: readonly string[]): string;
export declare function injectScriptsIntoHtml(html: string, headScripts: readonly string[], bodyScripts: readonly string[], stripEmbeddedRuntime?: boolean): string;
