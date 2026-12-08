// src/helpers/mediaExtensions.ts
import { assertLiteralMediaInput } from "@hyperframes/parsers/literal-media-input";
var VIDEO_EXTS = /* @__PURE__ */ new Set([
  ".mp4",
  ".m4v",
  ".mov",
  ".webm",
  ".mkv",
  ".avi",
  ".mpg",
  ".mpeg",
  ".ts",
  ".m2ts",
  ".mts",
  ".flv",
  ".wmv",
  ".ogv",
  ".3gp"
]);
var AUDIO_EXTS = /* @__PURE__ */ new Set([
  ".wav",
  ".mp3",
  ".m4a",
  ".aac",
  ".ogg",
  ".oga",
  ".opus",
  ".flac",
  ".aif",
  ".aiff",
  ".wma"
]);
var CONVERTIBLE_IMAGE_EXTS = /* @__PURE__ */ new Set([".gif", ".avif", ".bmp", ".tif", ".tiff"]);
var NOT_MEDIA = "not a media file";
var MEDIA_INPUT_ARGS = [
  "-protocol_whitelist",
  "file",
  "-format_whitelist",
  "mov,matroska,mxf,avi,mpeg,mpegts,mpegvideo,flv,asf,ogg,wav,mp3,aac,flac,aiff,gif,image2,png_pipe,jpeg_pipe,webp_pipe,bmp_pipe,tiff_pipe"
];
function mediaInputArgs(input) {
  assertLiteralMediaInput(input);
  return MEDIA_INPUT_ARGS;
}
var PLAYLIST_START = /^(?:\xEF\xBB\xBF)?\s*(?:#EXTM3U|ffconcat)/;
var MARKUP_START = /^(?:\xEF\xBB\xBF)?\s*</;
var isControlByte = (byte) => byte < 9 || byte > 13 && byte < 32;
function startsAsMediaPlaylist(head) {
  const text = head.toString("latin1");
  return PLAYLIST_START.test(text) || MARKUP_START.test(text) && !head.some(isControlByte);
}

export {
  VIDEO_EXTS,
  AUDIO_EXTS,
  CONVERTIBLE_IMAGE_EXTS,
  NOT_MEDIA,
  MEDIA_INPUT_ARGS,
  mediaInputArgs,
  isControlByte,
  startsAsMediaPlaylist
};
