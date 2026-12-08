/** Studio edit marks only the preview's seek-reapply script keeps applied; a page loaded with none has no script. */
export declare const STUDIO_REAPPLIED_MARKS: readonly [{
    readonly name: "data-hf-studio-path-offset";
    readonly value: "true";
}, {
    readonly name: "data-hf-studio-box-size";
    readonly value: "true";
}, {
    readonly name: "data-hf-studio-rotation";
    readonly value: "true";
}, {
    readonly name: "data-hf-studio-motion";
    readonly value: null;
}];
/** Set on the page's window by that script once it has started keeping the marks applied. */
export declare const STUDIO_SEEK_REAPPLY_STARTED = "__hfStudioSeekReapplyStarted";
export declare const htmlHasStudioReappliedMark: (html: string) => boolean;
export declare const isStudioMotionMark: (name: string) => boolean;
