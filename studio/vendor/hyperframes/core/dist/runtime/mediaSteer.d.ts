/** Drift a playing element may carry before sync pulls it back onto the playhead. */
export declare const MEDIA_SYNC_TOLERANCE_SECONDS = 0.04;
export declare const MEDIA_HARD_SYNC_SECONDS = 0.5;
export declare function markMediaRestarted(el: HTMLMediaElement): void;
/** Rate or seek for media `offset` s behind (+) or ahead (-); a lag still growing (`settled` false) never seeks. */
export declare function steerMedia(el: HTMLMediaElement, offset: number, baseRate: number, settled: boolean, audioOnly?: boolean): {
    rate: number;
    seek: boolean;
};
/** Drop `el`'s steering: it was seeked, paused or replaced, so its old offset says nothing. */
export declare function forgetSteering(el: HTMLMediaElement): void;
export declare function isSteering(el: HTMLMediaElement): boolean;
