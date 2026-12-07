declare class HtmlReadUnlikeBrowserError extends Error {
    constructor();
}
/** linkedom's `parseHTML`, refusing HTML that a browser would read as a different tree. */
declare function parseHTML(html: string, globals?: unknown): Window & typeof globalThis;
/** linkedom's `DOMParser`, with the same refusal for `text/html`. */
declare const DOMParser: {
    new (): globalThis.DOMParser;
};

export { DOMParser, HtmlReadUnlikeBrowserError, parseHTML };
