/** Case-insensitive HTML token scans, with no DOM: the player inlines scripts with these too. */
export declare const RUNTIME_BOOTSTRAP_ATTR = "data-hyperframes-preview-runtime";
/** ASCII-only chunks bound match arrays; starting at uppercase preserves unchanged spans. */
export declare function lowerAscii(text: string): string;
export declare function startsWithLower(text: string, token: string, at: number): boolean;
export declare function indexOfLower(text: string, token: string, from: number): number;
export declare function escapeInlineScriptSource(source: string): string;
