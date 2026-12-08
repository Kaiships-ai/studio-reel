/** @param {string} path @param {string} source @param {URL} url @param {URL} documentUrl @param {Reference} add */
export function collectAssetReferences(path: string, source: string, url: URL, documentUrl: URL, add: Reference): {
    base: URL;
    mediaSlots: import("./variableAssets.mjs").MediaSlots | undefined;
} | undefined;
export type Host = {
    id: string;
    values: Record<string, unknown>;
};
export type Reference = (value: string, base: URL, host?: Host) => void;
