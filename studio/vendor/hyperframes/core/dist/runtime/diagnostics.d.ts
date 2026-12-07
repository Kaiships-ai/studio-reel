/** The named error readiness waits fail with once start-up or the render-ready publish throws; it stays set. */
export declare function recordStartupError(error: unknown): void;
/** Starts the warning for a scene callback that threw; the render log shows it once per render. */
export declare const SCENE_CALLBACK_ERROR_PREFIX = "[hyperframes] scene timeline callback threw:";
/**
 * A rejected `window.__hf.buildReady[key]` is the composition saying its own setup failed, so
 * readiness waits (render, snapshot, check) fail with the key and reason instead of capturing an
 * unbuilt scene. Returns the recorded message so a teardown can clear exactly this error.
 */
export declare function recordBuildReadyRejection(key: string, error: unknown): string;
export declare function swallow(label: string, error?: unknown): void;
