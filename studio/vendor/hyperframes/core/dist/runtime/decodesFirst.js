import { isAudioElement } from "./domRealm.js";
import { readElementPlaybackRate, readElementRateSpec } from "./media.js";
import { isWebKit } from "./mediaClock.js";
import { isLongSource } from "./preloadMedia.js";
export { bytesOfSource } from "./preloadMedia.js";
/** WebKit restarts a media element's audio 150 to 400 ms late; a decoded buffer on the context clock starts on time. */
export function decodesFirst(el, webAudio) {
    return (isWebKit() &&
        isAudioElement(el) &&
        !isLongSource(el) &&
        webAudio.fitsDecodeBudget(el) &&
        typeof readElementRateSpec(el) === "number" &&
        readElementPlaybackRate(el) === 1);
}
