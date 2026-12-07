interface FfprobeStreamCodec {
    codec_type?: string;
    codec_name?: string;
}
interface FfprobePcmFields extends FfprobeStreamCodec {
    sample_rate?: string;
    channels?: number;
    bit_rate?: string;
    bits_per_sample?: number;
}
/** PCM whose header byte rate is not sample rate x channels x sample size: a seek by it lands wrong. */
declare function misstatesPcmByteRate(stream: FfprobePcmFields): boolean;
/** The audio track ffmpeg can decode, as N in `-map 0:a:N`; ffprobe names no codec for one it cannot. */
declare function decodableAudioStream(streams: readonly FfprobeStreamCodec[]): number | null;
declare function untaggedVideoMatrix(codec: string, codedHeight: number): "bt709" | "smpte170m";

export { type FfprobePcmFields, type FfprobeStreamCodec, decodableAudioStream, misstatesPcmByteRate, untaggedVideoMatrix };
