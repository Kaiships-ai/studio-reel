import { type MediaLoadStage } from "./protocol.js";
/** Tells the host once per element and stage that its media failed to load. `code` is the HTTP status of a fetch
 * that answered or the element's MediaError code; `bytes` the size fetched before a decode failed. */
export declare function reportMediaLoadFailure(el: HTMLMediaElement, stage: MediaLoadStage, code: number | null, bytes?: number | null): void;
/** Reports each `<audio>` that fails to load; returns the cleanup. `error` does not bubble, so this listens in capture.
 * A `<source>` child gets the error instead of its `<audio>`.
 * Video is left out: mediaProxy answers a video's load error with a lighter copy, so it is not yet a failure. */
export declare function watchAudioLoadErrors(doc: Document): () => void;
