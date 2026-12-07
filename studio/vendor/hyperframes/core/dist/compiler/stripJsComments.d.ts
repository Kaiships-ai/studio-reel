export interface StrippedScriptProvenance {
    input: string;
    output: string;
    sourceMap: string;
    sourceURL: string;
}
/**
 * Whether `source` ends with an unterminated single-line comment (so appending `;`
 * on the same line would be swallowed by the comment).
 */
export declare function endsWithLineComment(source: string): boolean;
export declare function stripJsCommentsInProcess(source: string, provenance?: (script: StrippedScriptProvenance) => void): string;
