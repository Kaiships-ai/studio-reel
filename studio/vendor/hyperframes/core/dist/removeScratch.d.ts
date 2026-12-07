/** Removes a scratch folder or file the mix is already done with. A refusal (Windows temp folders that deny
 * delete) leaves it for the render's own cleanup and never fails the audio it served. */
export declare function removeScratch(path: string): void;
/** Runs `run`; whatever removeScratch left behind inside it (this run's only) goes to `report` once it ends. */
export declare function collectScratchLeftovers<T>(run: () => Promise<T>, report: (left: string[]) => void): Promise<T>;
