/** Keep reachable hidden dependencies and the hashes of the exact bytes used for discovery.
 * @param {string} root @param {Walk} walk @param {typeof import("./capture.mjs").openListed} openListed */
export function retainReferencedFiles(root: string, walk: Walk, openListed: typeof import("./capture.mjs").openListed): Promise<Map<string, string>>;
export type Mount = import("./assetReferences.mjs").Host & {
    ordinal: number;
};
export type AssetReference = {
    value: string;
    base: URL;
    mount?: Mount;
};
export type Scanned = {
    references: AssetReference[];
    html: ReturnType<typeof collectAssetReferences>;
};
export type Found = import("./types.js").Found;
export type Walk = import("./types.js").Walk;
import { collectAssetReferences } from "./assetReferences.mjs";
