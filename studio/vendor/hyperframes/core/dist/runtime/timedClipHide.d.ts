import { CLIP_HIDDEN_ATTR } from "./clipReveal.js";
export { CLIP_HIDDEN_ATTR };
export declare const SKIPPED_CLIP = "[data-start]:not(video, audio, img, [data-hf-upcoming], [data-hf-autostamped])[data-hf-clip-hidden]";
export declare function showHiddenClips(only?: (el: HTMLElement) => boolean): () => void;
export declare function showClips(hidden: Array<Element & ElementCSSInlineStyle>): () => void;
export declare function defersMedia(): boolean;
/** True in Studio's preview, where hidden clips' images are neither fetched nor decoded until due. */
export declare function skipsHiddenImages(): boolean;
export declare function hideTimedClipsUntilFirstPass(): void;
/** True when this call lifted the rule; callers then re-register what skipped hidden elements (grading). */
export declare function revealTimedClipsAfterFirstPass(): boolean;
export declare function keepInlineHideRulesForOlderShaders(): void;
