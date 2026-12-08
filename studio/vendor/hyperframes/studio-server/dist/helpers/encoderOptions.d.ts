declare const VIDEO_FRAME_FORMATS: readonly ["auto", "jpg", "png"];
declare const HDR_MODES: readonly ["auto", "force-hdr", "force-sdr"];
declare const PRORES_PROFILES: readonly ["4444", "hq", "422", "lt", "proxy"];
declare const CHROMA_SUBSAMPLINGS: readonly ["420", "444"];
interface EncoderOptions {
    gifLoop?: number;
    crf?: number;
    videoBitrate?: string;
    videoFrameFormat?: (typeof VIDEO_FRAME_FORMATS)[number];
    hdrMode?: (typeof HDR_MODES)[number];
    proresProfile?: (typeof PRORES_PROFILES)[number];
    keyframeIntervalSeconds?: number;
    maxBitrate?: string;
    bufferSize?: string;
    chromaSubsampling?: (typeof CHROMA_SUBSAMPLINGS)[number];
}
interface EncoderOptionsBody {
    gifLoop?: unknown;
    crf?: unknown;
    videoBitrate?: unknown;
    videoFrameFormat?: unknown;
    hdrMode?: unknown;
    proresProfile?: unknown;
    keyframeIntervalSeconds?: unknown;
    maxBitrate?: unknown;
    bufferSize?: unknown;
    chromaSubsampling?: unknown;
    gpu?: unknown;
}
type Parsed = {
    ok: true;
    options: EncoderOptions;
} | {
    ok: false;
    error: string;
};
/** Explicit encoder overrides from a render request. MOV (ProRes) takes no rate control. */
declare function parseEncoderOptions(body: EncoderOptionsBody, format: string): Parsed;
declare function encoderJobOptions(opts: EncoderOptions): Omit<EncoderOptions, "gifLoop">;

export { type EncoderOptionsBody, encoderJobOptions, parseEncoderOptions };
