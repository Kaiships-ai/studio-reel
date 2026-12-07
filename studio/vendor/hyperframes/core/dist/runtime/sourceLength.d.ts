export declare function rememberSourceLength(media: HTMLMediaElement): void;
/** The source length: the element's own, else the one measured for the same `src` before a reload emptied it; NaN. */
export declare function sourceLengthOf(media: {
    duration: number;
    src?: string;
}): number;
