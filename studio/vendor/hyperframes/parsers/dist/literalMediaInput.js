// src/literalMediaInput.ts
var PATTERN_IMAGE2_EXPANDS = /%\d*[d%*?[\]{}]/;
var WILDCARD_MAKES_ANY_PERCENT_A_PATTERN = /[*?[{]/;
var FORWARDED = /^https?:/i;
function refusePattern(path, use) {
  const pattern = PATTERN_IMAGE2_EXPANDS.test(path) || path.includes("%") && WILDCARD_MAKES_ANY_PERCENT_A_PATTERN.test(path);
  if (FORWARDED.test(path) || !pattern) return;
  throw new Error(
    `[FFmpeg] refused media path "${path.split(/[\\/]/).pop()}": a "%" followed by "d", another "%" or a wildcard, with or without digits between, or a "%" and a wildcard (*, ?, [ or {) anywhere in the path, would make ffmpeg ${use} it as a pattern of other files. Rename the file or folder.`
  );
}
function assertLiteralMediaInput(input) {
  refusePattern(input, "read");
}
function assertLiteralMediaOutput(output) {
  refusePattern(output, "write");
}
export {
  assertLiteralMediaInput,
  assertLiteralMediaOutput
};
