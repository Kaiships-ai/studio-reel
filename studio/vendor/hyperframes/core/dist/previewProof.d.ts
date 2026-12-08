/** The address and port a preview accepted a connection on, or that the CLI dialed. */
export interface PreviewEndpoint {
    address: string;
    port: number;
}
/** The token's folder: always in the user's own home, never a cache folder another user may share. */
export declare function previewTokenDir(): string;
export declare const previewTokenPath: (dir?: string) => string;
/** This user's preview token, made on first use; null when the file is missing, unsafe or unreadable. */
export declare function previewToken(dir?: string): string | null;
export declare const newPreviewNonce: () => string;
/** Carries the CLI's challenge; a custom header also makes a browser preflight any cross-site probe. */
export declare const PREVIEW_NONCE_HEADER = "x-hyperframes-nonce";
/** The answer to `nonce` from the preview at `endpoint` serving `config`. It binds all three, so an answer
 * relayed from another preview, or with its config altered, does not check out. */
export declare function previewProof(nonce: unknown, endpoint: PreviewEndpoint, config: Record<string, unknown>, token?: string | null): string | null;
/** Whether `config`, read from `endpoint` in answer to `nonce`, carries this user's proof. */
export declare function provesPreviewOwner(nonce: string, endpoint: PreviewEndpoint, config: Record<string, unknown>, token?: string | null): boolean;
