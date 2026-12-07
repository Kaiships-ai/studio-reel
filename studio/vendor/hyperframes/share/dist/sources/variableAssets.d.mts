/** @param {string | null} raw @returns {Record<string,unknown>} */
export function overrides(raw: string | null): Record<string, unknown>;
/** @param {MediaSlots | undefined} slots @param {string} id @param {string} key @param {unknown} value */
export function mountedAsset(slots: MediaSlots | undefined, id: string, key: string, value: unknown): string | null;
/** @param {string} source @param {(url:string)=>void} add @returns {MediaSlots|undefined} */
export function variableReferences(source: string, add: (url: string) => void): MediaSlots | undefined;
export type AssetKey = "url" | "source";
export type MediaSlots = {
    first: string | null;
    scopes: Map<string, Map<string, AssetKey>>;
};
