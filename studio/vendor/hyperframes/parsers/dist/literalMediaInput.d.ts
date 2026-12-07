/** ffmpeg's image2 demuxer would open other files, folders included, than the one a project check approved. */
declare function assertLiteralMediaInput(input: string): void;
declare function assertLiteralMediaOutput(output: string): void;

export { assertLiteralMediaInput, assertLiteralMediaOutput };
