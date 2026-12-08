/** Content identity for sharing, including portable hidden render inputs. The Desktop watch inventory stays separate.
 * @param {string} projectPath @param {{ignoreSyntax?: import("./sourceIgnore.mjs").SourceIgnoreSyntax}} [options]
 * @returns {Promise<string | null>} */
export function shareSourceFingerprint(projectPath: string, { ignoreSyntax }?: {
    ignoreSyntax?: import("./sourceIgnore.mjs").SourceIgnoreSyntax;
}): Promise<string | null>;
/** Prepare source explicitly before adding the video version. No unexpected network or filesystem failure is
 * converted to video-only. `filesForExport` revalidates the prepared bytes and never starts another upload.
 * @param {import("./sources/adapterTypes.js").SourceOptions} options */
export function shareSources(options: import("./sources/adapterTypes.js").SourceOptions): {
    prepare: (projectPath: string, rendered: string | null) => Promise<SourceResult>;
    filesForExport: (projectPath: string, rendered: string | null) => Promise<import("./types/reviewWire.js").SnapshotRef | null>;
};
export { createProjectShareSourceStore } from "./sources/store.mjs";
export type Preparation = {
    binding: Binding;
    own: boolean;
    readOnly: boolean;
    api: import("./sources/api.mjs").SourceApi;
    store: import("./sources/adapterTypes.js").SourceStore;
    options: import("./sources/adapterTypes.js").SourceOptions;
    ignoreSyntax?: import("./sourceIgnore.mjs").SourceIgnoreSyntax;
    signal: AbortSignal;
    fingerprint: (path: string) => Promise<string | null>;
    rendered: string;
};
export type SourceResult = import("./sources/adapterTypes.js").SourceResult;
export type Binding = import("./sources/types.js").Binding;
