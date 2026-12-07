/** Whether every code point is assigned in Unicode 15.1. @param {string} value */
export function allAssigned(value: string): boolean;
/** The spelling two names share on a case-insensitive, normalizing or HFS+ filesystem:
 * NFC(casefold(NFC(value))) once the code points HFS+ ignores are removed. @param {string} value */
export function comparisonKey(value: string): string;
export const UNICODE_VERSION: "15.1.0";
export function nfc(value: string): string;
export function withoutIgnorable(value: string): string;
export function v4ComparisonKey(value: string): string;
export type UnicodeTableFile = {
    unicode_version: string;
    casefold: Record<string, string>;
    combining: Record<string, number>;
    decomposition: Record<string, number[]>;
    composition: Record<string, number>;
    assigned_ranges: [number, number][];
};
