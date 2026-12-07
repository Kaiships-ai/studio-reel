/** @param {string} path */
export function directoryIdentity(path: string): Promise<string>;
/** Default sync destinations belong to this install. Never import a binding from a project.
 * @returns {import("./adapterTypes.js").SourceStore} */
export function createProjectShareSourceStore(): import("./adapterTypes.js").SourceStore;
