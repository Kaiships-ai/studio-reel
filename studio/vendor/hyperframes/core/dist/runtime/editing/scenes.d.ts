export declare const MAX_SWAP_HTML = 50000000;
/** Each preview file is inlined under a host marked with it; clearing a scene's hash makes the next swap redo it. */
export declare function markScenesStaleIn(doc: Document, files: readonly string[]): void;
export type HoldScenesParams = {
    names: string[];
};
export type MarkScenesStaleParams = {
    files: string[];
};
export type SwapScenesParams = {
    html: string;
    timeoutMs: number;
};
export type SwapScenesResult = {
    swapped: true;
} | {
    swapped: false;
    reason: string;
};
export declare function parseHoldScenes(params: unknown): HoldScenesParams | null;
export declare function parseMarkScenesStale(params: unknown): MarkScenesStaleParams | null;
export declare function parseSwapScenes(params: unknown): SwapScenesParams | null;
/** Waits until the named scenes are mounted; false when this preview mounts every scene anyway. */
export declare function holdScenes({ names }: HoldScenesParams): Promise<{
    held: boolean;
}>;
export declare function markScenesStale({ files }: MarkScenesStaleParams): {
    marked: true;
};
/** Swaps the edited scenes from the preview document Studio fetched; a swap past its time is aborted. */
export declare function swapScenes({ html, timeoutMs }: SwapScenesParams): Promise<SwapScenesResult>;
