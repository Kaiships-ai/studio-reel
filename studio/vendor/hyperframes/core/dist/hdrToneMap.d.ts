export interface ToneMapSourceColour {
    colorSpace?: string;
    colorPrimaries?: string;
    colorTransfer?: string;
}
export interface ToneMapFrameColour extends ToneMapSourceColour {
    keyframeTransfers?: readonly string[];
}
/** One zscale serves a stream: only an all-HLG one takes HLG's white, so a mixed one's PQ stays as is. */
export declare const toneMapReferenceNits: (keyframeTransfers: readonly string[] | undefined) => number;
export declare const readsKeyframeTransfers: ({ colorTransfer }: ToneMapSourceColour) => boolean;
/**
 * HDR to SDR BT.709 with zscale and hable. zscale reads each frame's own tags, so only those the
 * first frame lacks are set: from ffprobe, which may see the container's, else BT.2020.
 */
export declare function hdrToSdrToneMapFilter(probed: ToneMapSourceColour, firstFrame: ToneMapFrameColour, size?: {
    width: string;
    height: string;
}): string;
/** ffmpeg args printing the first shown frame's tags; ffprobe's packet-bounded reads miss edit-list pre-roll. */
export declare function firstFrameColourArgs(videoPath: string): string[];
/** ffmpeg args tracing the transfer of each SPS, in the header and in keyframes, without decoding a picture. */
export declare function keyframeTransferArgs(videoPath: string, codec?: string): string[];
export declare const parseKeyframeTransfers: (stderr: string) => string[];
export declare function parseFirstFrameColour(stderr: string): ToneMapSourceColour;
