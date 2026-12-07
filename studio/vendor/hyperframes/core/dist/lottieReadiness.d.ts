/**
 * Whether a registered Lottie animation has finished loading its JSON source.
 *
 * Handles both supported player shapes:
 * - `lottie-web` exposes a boolean `isLoaded` property on `AnimationItem`.
 * - `@dotlottie/player-component` doesn't have `isLoaded`; readiness is
 *   inferred from `totalFrames > 0` after manifest/animation JSON parsing.
 */
export declare function isLottieAnimationLoaded(anim: unknown): boolean;
/** Whether a preview still waits on a `<video>`/`<audio>` that cannot play through, or a Lottie still loading. */
export declare function previewAssetsUnloaded(doc: Document, lotties: readonly unknown[] | undefined): boolean;
