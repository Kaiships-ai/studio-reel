import type { WebAudioTransport } from "./webAudioTransport.js";
export { bytesOfSource } from "./preloadMedia.js";
/** WebKit restarts a media element's audio 150 to 400 ms late; a decoded buffer on the context clock starts on time. */
export declare function decodesFirst(el: HTMLMediaElement, webAudio: WebAudioTransport): boolean;
