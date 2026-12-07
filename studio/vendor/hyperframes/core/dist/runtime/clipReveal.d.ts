import { CLIP_HIDDEN_ATTR } from "../studioPreviewMark.js";
export { CLIP_HIDDEN_ATTR };
/** Shows a clip the visibility pass hid, contents included; returns a function that puts the mark back. */
export declare function revealClip(el: Element & ElementCSSInlineStyle, priority?: string): () => void;
/** Called by shader-transitions builds on load: their revealers go through revealClip. */
export declare function declareClipRevealAware(): void;
/** A shader-transitions build is on the page whose revealers predate revealClip. */
export declare function olderShaderBuildOnPage(): boolean;
