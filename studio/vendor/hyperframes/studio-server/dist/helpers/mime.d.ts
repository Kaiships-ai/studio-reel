declare const MIME_TYPES: Record<string, string>;
declare function getMimeType(path: string): string;
declare function isAudioFile(name: string): boolean;

export { MIME_TYPES, getMimeType, isAudioFile };
