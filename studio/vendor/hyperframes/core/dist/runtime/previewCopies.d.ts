type CopyState = {
    state: "making" | "ready" | "failed";
    progress: number | null;
    light: boolean;
};
/** Starts counting the lighter copies wanted at a level; at full quality none are wanted. */
export declare function setCopyReportingLevel(level: number): void;
export declare function resetCopyReporting(): void;
export declare function noteCopy(el: HTMLMediaElement, state: CopyState["state"], progress?: number | null, light?: boolean): void;
export declare function dropCopy(el: HTMLMediaElement): void;
export declare function failedCopyElements(): HTMLMediaElement[];
/** True when every lighter copy wanted at this level is ready; true when none are wanted. */
export declare function copiesReady(): boolean;
export {};
