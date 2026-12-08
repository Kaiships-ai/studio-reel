/** A host keeps one picker per interactive session. Project files cannot nominate a destination.
 * @param {{projectPath:string, access:import("../signedInRequest.mjs").SignedInAccess,
 * workspace:(requested?:string)=>Promise<{id:string,name:string} | null>,
 * store?:import("./adapterTypes.js").SourceStore, fetchImpl?:typeof fetch}} options */
export function sourceReconnect(options: {
    projectPath: string;
    access: import("../signedInRequest.mjs").SignedInAccess;
    workspace: (requested?: string) => Promise<{
        id: string;
        name: string;
    } | null>;
    store?: import("./adapterTypes.js").SourceStore;
    fetchImpl?: typeof fetch;
}): {
    available: () => Promise<boolean>;
    list: (requested: string | undefined) => Promise<{
        token: `${string}-${string}-${string}-${string}-${string}`;
        id: string;
        title: string;
        workspace: {
            id: string;
            name: string;
        };
    }[]>;
    confirm: (token: string) => Promise<{
        confirmLocalFiles: `${string}-${string}-${string}-${string}-${string}`;
    } | null>;
};
