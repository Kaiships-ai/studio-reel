// src/mediaStreams.ts
function misstatesPcmByteRate(stream) {
  const declared = Number(stream.bit_rate);
  const { channels, bits_per_sample: bits } = stream;
  const rate = Number(stream.sample_rate);
  if (!stream.codec_name?.startsWith("pcm_") || !declared || !channels || !bits || !rate) {
    return false;
  }
  return declared !== rate * channels * bits;
}
function decodableAudioStream(streams) {
  const index = streams.filter((stream) => stream.codec_type === "audio").findIndex((stream) => stream.codec_name !== void 0);
  return index < 0 ? null : index;
}
var BT601_UNTAGGED_CODECS = /* @__PURE__ */ new Set(["vp9", "av1"]);
function untaggedVideoMatrix(codec, codedHeight) {
  return codedHeight >= 720 && !BT601_UNTAGGED_CODECS.has(codec) ? "bt709" : "smpte170m";
}
export {
  decodableAudioStream,
  misstatesPcmByteRate,
  untaggedVideoMatrix
};
