import { parseHTML } from "@hyperframes/parsers/linkedom";
export type PageDocument = ReturnType<typeof parseHTML>["document"];
export declare function readPage(html: string): PageDocument;
/** The page's tree for a step that edits it: handed over, and no longer the page the readers share. */
export declare function takePage(html: string): PageDocument;
/** The tree handed out was edited: it no longer reads as the page it came from. */
export declare function forgetPage(): void;
