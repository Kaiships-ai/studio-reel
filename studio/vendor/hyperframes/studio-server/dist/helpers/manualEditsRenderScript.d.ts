interface StudioManualEditsRenderScriptOptions {
    activeCompositionPath?: string | null;
}
declare const STUDIO_MANUAL_EDITS_PATH = ".hyperframes/studio-manual-edits.json";
declare function createStudioManualEditsRenderBodyScript(manifestContent: string, options?: StudioManualEditsRenderScriptOptions): string | null;
/** A self-contained script that puts the page's committed Studio edits back after every seek. */
declare function createStudioPositionSeekReapplyScript(): string;
declare const htmlHasStudioPositionEdits: (html: string) => boolean;
/** The reapply for a preview frame Studio cannot script; Studio wraps one it can script itself. */
declare function createSealedPreviewSeekReapplyScript(): string;

export { STUDIO_MANUAL_EDITS_PATH, type StudioManualEditsRenderScriptOptions, createSealedPreviewSeekReapplyScript, createStudioManualEditsRenderBodyScript, createStudioPositionSeekReapplyScript, htmlHasStudioPositionEdits };
