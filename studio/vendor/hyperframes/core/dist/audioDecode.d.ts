/** A whole decode in a page peaks at ~2x the file as stereo 48 kHz, whatever the context's rate (90 min: 4 GB). */
export declare const DECODE_PEAK_BUDGET_BYTES: number;
export declare const decodePeakBytes: (seconds: number) => number;
/** Analysis PCM rate: 48 kHz up to 20 minutes, 24 kHz past it, so a long file holds half the samples. */
export declare const pcmRateFor: (seconds: number) => 48000 | 24000;
export declare class AudioTooLong extends Error {
    readonly seconds: number | null;
    constructor(seconds: number | null);
}
/** The length a media element reads from the file's header (metadata only, no audio decoded); null when unread. */
export declare function headerSeconds(url: string): Promise<number | null>;
/** An unread length (a recorded blob reads Infinity): its bytes alone keep the peak in budget even at 8 kbps. */
export declare const UNREAD_LENGTH_MAX_BYTES: number;
/** Throws AudioTooLong when `url`'s length, from `knownSeconds` (the caller's own element) or the file's header, is
 * past DECODE_PEAK_BUDGET_BYTES. Resolves "unread" when neither gives a length: unreadFits judges its bytes. */
export declare function assertDecodeFits(url: string, knownSeconds?: number): Promise<"read" | "unread">;
export declare const unreadFits: (byteLength: number) => boolean;
/** `url` decoded whole into `context` within the budget: a read length past it is never fetched. */
export declare function decodeAudioWithin(context: BaseAudioContext, url: string, options?: {
    fetch?: (url: string) => Promise<Response>;
    knownSeconds?: number;
}): Promise<AudioBuffer>;
