/**
 * The editing channel between a preview frame and its parent: a MessagePort the
 * runtime hands the parent once, carrying typed requests and replies. The
 * runtime side is `editingAgent.ts`; `createEditingPortClient` is the parent
 * side. Both import their wire types from here, so they cannot drift apart.
 *
 * Playback transport (play, pause, seek, rate, mute, play range) stays on the
 * control protocol in `bridge.ts`. This channel carries the reads a parent
 * otherwise takes straight off the frame's window, which an opaque-origin
 * preview does not allow.
 */
import type { RestoreAttributesParams } from "./editing/restoreAttributes.js";
import { type EditingGeometryEvent, type WatchGeometryParams } from "./editing/watchGeometry.js";
import { type EditingPointerEvent, type WatchPointerParams } from "./editing/watchPointer.js";
import { MAX_DRAFT_PX, type EditingElementDescription, type EditingElementHandle, type EditingElementHit, type EditingElementMatch } from "./editingElement.js";
import type { EditingElementBox, EditingElementGeometry } from "./editingGeometry.js";
import type { EditingGestureBase, EditingGestureStart } from "./editingGestureStart.js";
import type { GsapSnapshot } from "./editing/gsapSnapshot.js";
import type { MotionPathFrameHome } from "./editing/motionPathHome.js";
import type { EditingLayer, EditingStackingSibling } from "./editingLayers.js";
import { type GsapSetParams } from "./editing/gsapSet.js";
import { type PatchTweensParams } from "./editing/patchTween.js";
import { type EditingDraftEnd, type EditingDraftReply } from "./editingDraftEnd.js";
import { type EditingDragChrome } from "./editing/dragChrome.js";
import { type SoftReloadParams, type SoftReloadResult } from "./editing/softReload.js";
import { type HoldScenesParams, type MarkScenesStaleParams, type SwapScenesParams, type SwapScenesResult } from "./editing/scenes.js";
import { type LiveRetimeParams, type LiveRetimeResult } from "./editing/liveRetime.js";
import type { RuntimeTimelineMessage } from "./types.js";
import { type CaptionWordBox, type CaptionWordsParams } from "./editing/captionWords.js";
import { type CaptionTransformParams, type CaptionWordState } from "./editing/captionTransform.js";
import { type ColorGradingStatusRequest } from "./editing/color-grading-status.js";
import { type ColorGradingPreviewsRequest } from "./editing/color-grading-previews.js";
import { type ColorGradingPlaybackRequest } from "./editing/color-grading-playback.js";
import { type AssignAudioGroupParams } from "./editing/assignAudioGroup.js";
import { type AudioMeterLevels } from "./editing/audioMeter.js";
import { type SetAudioGroupAttributeParams } from "./editing/setAudioGroupAttribute.js";
import { type EditElementParams, type EditElementResult } from "./editing/editElement.js";
import { type StageMeasureParams, type StageMeasureResult } from "./editing/stageMeasure.js";
import { type StageActParams, type StageActReadyEvent, type StageActResult, type StageInputEvent } from "./editing/stageAct.js";
import { type TextEditAwayEvent, type TextEditEndedEvent, type TextEditSelectionEvent, type TextEditParams, type TextEditResult } from "./editing/textEdit.js";
import { type ArmCanvasKeysParams, type ArmCanvasKeysResult, type CanvasKeyActionEvent, type ResolveCanvasKeyActionParams, type ResolveCanvasKeyActionResult } from "./editing/canvasKeys.js";
export { buildStableSelector, escapeCssString, getPreferredClassSelector, isEditableTextLeaf, readElementSource, readTextLayer, EDITING_ELEMENT_HANDLE, MAX_DESCRIBE_HANDLES, MAX_ELEMENT_ENTRIES, MAX_ELEMENT_TEXT, MAX_ELEMENT_VALUE, MAX_TIMELINE_TEXT, MAX_POINT_STACK, MAX_QUERY_MATCHES, MAX_SOURCE_GROUPS, isStableSelector, type EditingElementDescription, type EditingElementHandle, type EditingElementHit, type EditingElementMatch, type EditingElementSource, type EditingRect, type TextLayerRead, } from "./editingElement.js";
export { elementCornerPoints, isElementVisibleThroughAncestors, readElementTransformSnapshot, rotationDegreesFromMatrix, snapCandidates, MAX_GEOMETRY_CHILDREN, MAX_SNAP_TARGETS, ROTATION_GATE_EPSILON_DEG, type EditingCorner, type EditingCorners, type EditingElementBox, type EditingElementGeometry, type ElementTransformSnapshot, } from "./editingGeometry.js";
export type { EditingGestureBase, EditingGestureStart } from "./editingGestureStart.js";
export { MAX_CAPTION_TRANSFORM } from "./editing/captionTransform.js";
export { MAX_EDIT_ENTRIES } from "./editing/editElement.js";
export { MAX_DRAG_CHROME_BYTES, MAX_DRAG_CHROME_NODES, parseDragChrome, type EditingDragChrome, type EditingDragChromeNode, } from "./editing/dragChrome.js";
export { MAX_FONT_FACES } from "./editing/textStyleReads.js";
export { MAX_STAGE_CLIP_KEYS, MAX_STAGE_ITEMS, type StageMeasuredItem, type StageMeasureParams, type StageMeasureResult, type StageTextStart, } from "./editing/stageMeasure.js";
export { isStageColour, MAX_STAGE_ACTS, readStageActHeld, readStageRect, STAGE_ACT_BORROWS, STAGE_ACT_STYLES, type StageActBorrow, type StageActDraw, type StageActElementHold, type StageActGhostHold, type StageActHeld, type StageActHold, type StageActParams, type StageActReadyEvent, type StageActRect, type StageActResult, type StageActStyle, type StageActTarget, type StageInputEvent, } from "./editing/stageAct.js";
export { MAX_STAGE_GHOST_MARKUP, type StageActGhost } from "./editing/stageGhost.js";
export { rotateBy, scaleBy, translateBy } from "./editing/transformValues.js";
export { MAX_SNAPSHOT_CHANNELS, MAX_SNAPSHOT_FIELDS, MAX_SNAPSHOT_TARGETS, MAX_SNAPSHOT_TEXT, MAX_SNAPSHOT_TWEENS, MAX_VARS_DEPTH, TARGET_FIELDS, TIMELINE_FIELDS, } from "./editing/gsapSnapshotLimits.js";
export { compositionPoint, coversComposition, isDomLayerElement, isInspectableLayerElement, pointerTarget, pointerTargets, resolveAllVisualDomEditTargets, resolveLayerSelector, type EditingLocalPointer, type EditingViewport, } from "./editingTargets.js";
export { elementZIndex, hasOnlyFormattingChildren, NON_PAINTING_TAGS, isCompositionHost, layerKindOf, type EditingLayer, type EditingStackingSibling, type LayerKind, } from "./editingLayers.js";
export declare const EDITING_PROTOCOL_VERSION: 1;
export declare const DRAFT_CHROME = "draft-chrome";
/** Parent to frame, on the window: the ask every released editor sends; the runtime answers with a fresh port. */
export declare const EDITING_CONNECT = "editing-connect";
/** Frame to parent, on the window, once per page as the runtime loads: carries its port in the transfer list. */
export declare const EDITING_PORT = "editing-port";
export declare const EDITING_REQUEST_KINDS: readonly ["hello", "runtime-snapshot", "wait-for-seek", "set-loop-start", "computed-styles", "authored-styles", "font-faces", "elements-at-point", "pointer-targets", "describe", "ancestors", "query", "geometry", "layers", "draft", "gesture-start", "gesture-base", "console-errors", "watch-keys", "restore-attributes", "caption-words", "caption-transform", "color-grading-status", "color-grading-previews", "color-grading-playback", "watch-geometry", "watch-pointer", "audio-meter", "document-markup", "set-audio-group-attribute", "assign-audio-group", "gsap-snapshot", "motion-path-home", "max-z-index", "crop-lift", "edit-element", "remove-elements", "stacking-family", "gsap-set", "patch-tweens", "soft-reload", "hold-scenes", "mark-scenes-stale", "swap-scenes", "live-retime", "rebind-timing", "assets-unloaded", "text-edit", "serve-paused-frames", "frame-presented", "arm-canvas-keys", "resolve-canvas-key-action", "stage-measure", "stage-act"];
export type EditingRequestKind = (typeof EDITING_REQUEST_KINDS)[number];
export interface EditingRuntimeSnapshot {
    /** The runtime has installed its player API. */
    playerReady: boolean;
    /** Why the runtime failed to start, when it did. */
    startupError: string | null;
    /** The clip manifest the runtime last posted as its `timeline` message. */
    clipManifest: RuntimeTimelineMessage | null;
    /** `[childId, parentId]` for each nested clip in the runtime's clip tree. */
    clipParents: Array<[string, string]>;
}
export { MAX_DRAFT_PX };
export declare const EDITING_REQUEST_TIMEOUT_MS = 5000;
export declare const MAX_DRAFT_DEG = 36000;
export declare const MAX_WATCHED_KEYS = 32;
/** A keystroke the frame forwards for `watch-keys`, as an unasked port message with no id. */
export interface EditingKeyEvent {
    type: "keydown" | "keyup";
    key: string;
    code: string;
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    repeat: boolean;
}
export type EditingKeyMessage = {
    v: typeof EDITING_PROTOCOL_VERSION;
    event: "key";
    key: EditingKeyEvent;
};
/** The `rotate` property's whole value in degrees, or GSAP's rotation; null takes the drawn turn back. */
export type EditingDraftRotate = {
    angle: number;
    route: "css" | "gsap";
} | {
    angle: number;
    route: "transform";
    value: string;
};
export type { EditingDraftEnd };
export declare const DRAFT_GSAP_PROPS: string[];
export type EditingDraftProps = {
    seconds: number;
    values: Record<string, number>;
};
/** A gesture's draft on one element: null puts that part back; an end keeps what is drawn or restores. */
export type EditingDraft = {
    handle: EditingElementHandle;
    translate: {
        x: number;
        y: number;
        route?: "gsap";
    } | null;
    size: {
        width: number;
        height: number;
    } | null;
    rotate?: EditingDraftRotate | null;
    props?: EditingDraftProps | null;
} | EditingDraftEnd;
type NoParams = Record<string, never>;
export type FramePresentedParams = {
    waitMs?: number;
};
export interface EditingRequests {
    hello: {
        params: NoParams;
        result: {
            version: typeof EDITING_PROTOCOL_VERSION;
            kinds: string[];
            accepts?: string[];
        };
    };
    "runtime-snapshot": {
        params: NoParams;
        result: EditingRuntimeSnapshot;
    };
    /** `waited` is false when the runtime has no seek-completion hook. */
    "wait-for-seek": {
        params: NoParams;
        result: {
            waited: boolean;
        };
    };
    /** Where a looping playback wraps to; null stops looping from a custom start. */
    "set-loop-start": {
        params: {
            seconds: number | null;
        };
        result: {
            applied: boolean;
        };
    };
    /** The element `selector` first matches, or `handle` names. `styles` is null for none; empty values are left out. */
    "computed-styles": {
        params: ({
            selector: string;
        } | {
            handle: EditingElementHandle;
        } | {
            selector: string;
            every: true;
        }) & {
            properties: string[];
        };
        result: {
            styles: Record<string, string> | null;
            matches?: Array<Record<string, string> | null>;
            truncated?: boolean;
        };
    };
    "authored-styles": {
        params: {
            handle: EditingElementHandle;
            properties: string[];
        };
        result: {
            styles: Record<string, string> | null;
        };
    };
    "font-faces": {
        params: NoParams;
        result: {
            families: string[];
            ownFaces: Array<{
                family: string;
                src: string;
            }>;
        };
    };
    /** The stack under a viewport point, topmost first, up to MAX_POINT_STACK. Describe one to keep. */
    "elements-at-point": {
        params: {
            x: number;
            y: number;
        };
        result: {
            elements: EditingElementHit[];
        };
    };
    /** The pick at fractions `x`, `y` of the root's box, and the stack a press cycles, MAX_POINT_STACK. */
    "pointer-targets": {
        params: {
            x: number;
            y: number;
        };
        result: {
            target: EditingElementHit | null;
            stack: EditingElementHit[];
        };
    };
    /** One entry per handle, in order; null for an unknown or removed element. */
    describe: {
        params: {
            handles: EditingElementHandle[];
        };
        result: {
            elements: Array<EditingElementDescription | null>;
        };
    };
    /** Each handle's ancestors, parent first, up to MAX_DESCRIBE_HANDLES; null as in `describe`. */
    ancestors: {
        params: {
            handles: EditingElementHandle[];
        };
        result: {
            ancestors: Array<EditingElementHandle[] | null>;
        };
    };
    /** The matches of `selector` in document order, up to MAX_QUERY_MATCHES; an invalid one fails. */
    query: {
        params: {
            selector: string;
        };
        result: {
            matches: EditingElementMatch[];
            truncated: boolean;
        };
    };
    /** Each handle's overlay geometry, null as in `describe`; `children` names whose descendant boxes to add. */
    geometry: {
        params: {
            handles: EditingElementHandle[];
            children?: EditingElementHandle;
        };
        result: {
            elements: Array<EditingElementGeometry | null>;
            children: EditingElementBox[] | null;
        };
    };
    /** The Layers walk from `offset`, MAX_QUERY_MATCHES at a time, scoped to a drilled-into `group`;
     * `missingGroup` says this page has no such group, and lists nothing. */
    layers: {
        params: {
            group?: EditingElementHandle;
            offset?: number;
        };
        result: {
            layers: EditingLayer[];
            truncated: boolean;
            missingGroup: boolean;
        };
    };
    /** Gesture drafts in order, up to MAX_DESCRIBE_HANDLES, and the chrome painted with them (null clears it). */
    draft: {
        params: {
            drafts: EditingDraft[];
            chrome?: EditingDragChrome;
        };
        result: EditingDraftReply & {
            gsapSetTakesDrafts?: true;
        };
    };
    "gesture-start": {
        params: {
            handles: EditingElementHandle[];
        };
        result: {
            elements: Array<EditingGestureStart | null>;
            snap: EditingElementBox[];
        };
    };
    "gesture-base": {
        params: {
            handles: EditingElementHandle[];
        };
        result: {
            elements: Array<EditingGestureBase | null>;
        };
    };
    "console-errors": {
        params: {
            from: number;
        };
        result: {
            errors: string[];
            truncated: boolean;
        };
    };
    /** The frame cancels these combos outside the elements that own keys, and forwards them and their
     * keyups to this port; an empty list stops. */
    "watch-keys": {
        params: {
            combos: string[];
        };
        result: {
            watching: number;
        };
    };
    "restore-attributes": {
        params: RestoreAttributesParams;
        result: {
            applied: boolean;
            reran?: boolean;
        };
    };
    /** Boxes of the words of visible caption groups; a group written as plain text is split into word spans. */
    "caption-words": {
        params: CaptionWordsParams;
        result: {
            boxes: CaptionWordBox[];
        };
    };
    "caption-transform": {
        params: CaptionTransformParams;
        result: {
            words: CaptionWordState[];
        };
    };
    "color-grading-status": ColorGradingStatusRequest;
    "color-grading-previews": ColorGradingPreviewsRequest;
    "color-grading-playback": ColorGradingPlaybackRequest;
    "watch-geometry": {
        params: WatchGeometryParams;
        result: {
            watching: number;
        };
    };
    "watch-pointer": {
        params: WatchPointerParams;
        result: {
            watching: boolean;
        };
    };
    "audio-meter": {
        params: {
            on: boolean;
        };
        result: {
            levels: AudioMeterLevels | null;
        };
    };
    "document-markup": {
        params: NoParams;
        result: {
            html: string;
            baseURI: string;
        };
    };
    "set-audio-group-attribute": {
        params: SetAudioGroupAttributeParams;
        result: {
            applied: boolean;
        };
    };
    "assign-audio-group": {
        params: AssignAudioGroupParams;
        result: {
            previous: Array<string | null>;
            changed: boolean;
        };
    };
    "gsap-snapshot": {
        params: NoParams;
        result: GsapSnapshot;
    };
    "motion-path-home": {
        params: {
            selector: string;
        };
        result: MotionPathFrameHome;
    };
    "max-z-index": {
        params: NoParams;
        result: {
            zIndex: number;
        };
    };
    "crop-lift": {
        params: {
            handle: EditingElementHandle;
            lift: boolean;
        };
        result: {
            lifted: boolean;
            clipPath: string | null;
        };
    };
    "edit-element": {
        params: EditElementParams;
        result: EditElementResult;
    };
    "remove-elements": {
        params: {
            handles: EditingElementHandle[];
        };
        result: {
            removed: number;
        };
    };
    "stacking-family": {
        params: {
            handle: EditingElementHandle;
        };
        result: {
            family: EditingStackingSibling[] | null;
            locked: boolean;
        };
    };
    "gsap-set": {
        params: GsapSetParams;
        result: {
            applied: boolean;
        };
    };
    "patch-tweens": {
        params: PatchTweensParams;
        result: {
            patched: boolean;
        };
    };
    "soft-reload": {
        params: SoftReloadParams;
        result: {
            result: SoftReloadResult;
        };
    };
    "hold-scenes": {
        params: HoldScenesParams;
        result: {
            held: boolean;
        };
    };
    "mark-scenes-stale": {
        params: MarkScenesStaleParams;
        result: {
            marked: true;
        };
    };
    "swap-scenes": {
        params: SwapScenesParams;
        result: SwapScenesResult;
    };
    "live-retime": {
        params: LiveRetimeParams;
        result: {
            result: LiveRetimeResult;
        };
    };
    "rebind-timing": {
        params: {
            time: number;
        };
        result: {
            rebound: boolean;
        };
    };
    "assets-unloaded": {
        params: NoParams;
        result: {
            unloaded: boolean;
        };
    };
    "text-edit": {
        params: TextEditParams;
        result: TextEditResult;
    };
    /** Studio's paused-frame decoding port (`editing/pausedFrames.ts`); false when no runtime can use it. */
    "serve-paused-frames": {
        params: {
            channel: MessagePort;
        };
        result: {
            served: boolean;
        };
    };
    "frame-presented": {
        params: FramePresentedParams;
        result: {
            presented: boolean;
        };
    };
    "arm-canvas-keys": {
        params: ArmCanvasKeysParams;
        result: ArmCanvasKeysResult;
    };
    "resolve-canvas-key-action": {
        params: ResolveCanvasKeyActionParams;
        result: ResolveCanvasKeyActionResult;
    };
    "stage-measure": {
        params: StageMeasureParams;
        result: StageMeasureResult;
    };
    /** Holds, draws and gives back Studio's stage acts inside the frame (`editing/stageAct.ts`). */
    "stage-act": {
        params: StageActParams;
        result: StageActResult;
    };
}
export type EditingParams<K extends EditingRequestKind> = EditingRequests[K]["params"];
export type EditingResult<K extends EditingRequestKind> = EditingRequests[K]["result"];
export type EditingErrorCode = "malformed" | "unsupported-version" | "unknown-kind" | "invalid-params" | "failed" | "timeout" | "disposed";
export type EditingReply = {
    v: typeof EDITING_PROTOCOL_VERSION;
    id: number;
    ok: true;
    result: unknown;
} | {
    v: typeof EDITING_PROTOCOL_VERSION;
    id: number | null;
    ok: false;
    error: {
        code: EditingErrorCode;
        message: string;
    };
};
export type ParsedEditingRequest = {
    ok: true;
    id: number;
    kind: EditingRequestKind;
    params: EditingParams<EditingRequestKind>;
} | {
    ok: false;
    id: number | null;
    code: EditingErrorCode;
    message: string;
};
export declare function isPlainRecord(value: unknown): value is Record<string, unknown>;
export declare function isTransformList(value: unknown): value is string;
/** Validates one request off the wire. Never throws: anything unusable becomes a typed error. */
export declare function parseEditingRequest(data: unknown): ParsedEditingRequest;
export declare class EditingPortError extends Error {
    readonly code: EditingErrorCode;
    constructor(code: EditingErrorCode, message: string);
}
export interface EditingPortClient {
    /** Settles when the frame's runtime serves the port this client sent it. */
    readonly ready: Promise<void>;
    request<K extends EditingRequestKind>(kind: K, params: EditingParams<K>, options?: {
        timeoutMs?: number;
        transfer?: Transferable[];
    }): Promise<EditingResult<K>>;
    /** Calls `listener` with each key the frame forwards for `watch-keys`; returns the unsubscribe. */
    onKey(listener: (key: EditingKeyEvent) => void): () => void;
    onGeometry(listener: (event: EditingGeometryEvent) => void): () => void;
    onPointerTargets(listener: (event: EditingPointerEvent) => void): () => void;
    onTextEditEnded(listener: (event: TextEditEndedEvent) => void): () => void;
    onTextEditAway(listener: (event: TextEditAwayEvent) => void): () => void;
    onTextEditSelection(listener: (event: TextEditSelectionEvent) => void): () => void;
    onCanvasKeyAction(listener: (event: CanvasKeyActionEvent) => void): () => void;
    onStageActReady(listener: (event: StageActReadyEvent) => void): () => void;
    onStageInput(listener: (event: StageInputEvent) => void): () => void;
    /** Rejects every pending request with `disposed` and closes the port. */
    dispose(): void;
}
/**
 * The parent's end of the editing channel for one preview frame load: `port` is the runtime's own, which the
 * parent took from the frame's load, or null when that load has none. Replies are data from the frame, so
 * callers validate results.
 */
export declare function createEditingPortClient(options: {
    port: Promise<MessagePort | null>;
    timeoutMs?: number;
}): EditingPortClient;
export { elementHome, transformWDivisor, type MotionPathHome } from "./editing/motionPathHome.js";
export { MAX_CANVAS_KEY_COMBOS, type ArmCanvasKeysParams, type ArmCanvasKeysResult, type CanvasKeyActionEvent, type CanvasKeyNudgeCombo, type ResolveCanvasKeyActionParams, type ResolveCanvasKeyActionResult, } from "./editing/canvasKeys.js";
export { caretRangeAt, takePlainTextOnly, textEditResult, type TextEditAwayEvent, type TextEditEndedEvent, type TextEditCaret, type TextEditResult, type TextEditSelection, type TextEditSelectionEvent, } from "./editing/textEdit.js";
export { caretBoxIn, caretColorOf, caretSideAfterKey, placeCaretAtEnd, type CaretBox, type CaretSide, } from "./editing/textCaret.js";
export { parsePausedFrameAsk, PAUSED_FRAME_BYTES, PAUSED_FRAME_PARAMS, PAUSED_FRAME_SOURCES, type PausedFrameAsk, type PausedFrameAskMessage, type PausedFrameImage, type PausedFrameReply, } from "./editing/pausedFrames.js";
