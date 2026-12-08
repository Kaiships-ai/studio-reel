import { parseSlideshowManifest, ResolvedSlideshow } from '@hyperframes/core/slideshow';

interface Hotspot {
    id: string;
    label: string;
    target: string;
    region?: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
}
interface ControllerLike {
    next(): void;
    prev(): void;
    onChange(cb: () => void): () => void;
    readonly counter: {
        index: number;
        total: number;
    };
    readonly breadcrumb: {
        id: string;
        label: string;
    }[];
    readonly currentSlide: {
        hotspots: Hotspot[];
        notes?: string;
        sceneId?: string;
    } | undefined;
    readonly nextSlide: {
        sceneId: string;
        notes?: string;
    } | null;
    readonly position: {
        sequenceId: string;
        slideIndex: number;
        fragmentIndex: number;
    };
    readonly canPrev?: boolean;
    readonly canNext?: boolean;
    goToSlide?(index: number): void;
    syncTo?(sequenceId: string, slideIndex: number, fragmentIndex: number): void;
    enterBranch?(id: string): void;
    back?(): void;
    backToMain?(): void;
    dispose?(): void;
}
type SlideshowManifest = NonNullable<ReturnType<typeof parseSlideshowManifest>>;
/** What init needs from the element's subtree, or why it cannot start yet. */
type SlideshowParts = {
    kind: "ready";
    player: HTMLElement;
    manifest: SlideshowManifest;
} | {
    kind: "incomplete";
    reason: "no-player" | "no-island" | "malformed-island";
};
/** Classify the subtree. Reads the DOM, decides nothing about timing. */
declare function locateSlideshowParts(root: Element): SlideshowParts;
/** Parser-inserted children are all present once the document leaves `loading`. */
declare function childrenMayStillArrive(readyState: DocumentReadyState): boolean;
declare class HyperframesSlideshow extends HTMLElement {
    private controller;
    private offChange;
    private chrome;
    private touchStartX;
    private touchStartY;
    private channel;
    private presenterStartMs;
    private presenterInterval;
    private presenterPositionTimers;
    private disconnected;
    private initTimer;
    private initRetry;
    private initInFlight;
    private initGeneration;
    private keyForwardFrame;
    private detachIframeKeys;
    private warnedIframeKeyForwardingUnavailable;
    private _muted;
    private mediaWireInterval;
    private playerObserver;
    private applyingRemoteMedia;
    private lastMediaTimeBroadcastMs;
    private audienceMutedPlaybackKeys;
    private blockedAudienceMedia;
    private audienceMediaUnlockButton;
    private autoplayToken;
    private readonly ownedMedia;
    /** Whether audio is currently muted. Reflects `data-hf-muted` attribute. */
    get muted(): boolean;
    /** Mode resolves from the `mode` attribute, falling back to the URL query
     *  (?mode=audience) so the audience tab opened by present() is detected. */
    private resolveMode;
    static get observedAttributes(): string[];
    attributeChangedCallback(): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** Test seam: inject a controller without a live player. */
    __setControllerForTest(c: ControllerLike): void;
    /**
     * Opens an audience tab and switches this element to presenter layout.
     * Audience tab URL: current page URL with `mode=audience` query param.
     */
    present(): void;
    private openAudienceTab;
    /**
     * Update only the elapsed readout. Re-rendering the whole chrome every second
     * (the old behavior) rebuilt the nav buttons' DOM on each tick — they
     * flickered and clicks landing mid-rebuild were dropped.
     */
    private updateElapsed;
    private initChannel;
    private init;
    /**
     * The macrotask in connectedCallback usually lets the parser append this
     * element's children before init runs, but with the bundle loaded from
     * <head> the timer can still fire while the parser is inside the element
     * (seen in headless Chromium), so init finds no player, or an island that is
     * only half streamed in, and would give up for good. While the document is
     * still loading, retry once at DOMContentLoaded: every parser-inserted child
     * exists by then. Once parsing is over there is nothing to wait for.
     */
    private retryInitWhenParsed;
    private renderInitialChrome;
    private bindController;
    private postCurrentPresenterPosition;
    private postCurrentPresenterPositionBurst;
    private clearPresenterPositionTimers;
    private startMediaSync;
    private mediaPlayerElements;
    /**
     * Inner `<hyperframes-player>` instances inside a slideshow need the
     * `interactive` attribute so clickable controls, links, native media
     * controls, and custom players inside the composition iframe receive
     * pointer events (the player's default is `pointer-events: none`).
     *
     * Set it mechanically so authors / agents don't have to remember.
     * Idempotent: if the host already declared `interactive` (any value,
     * including `interactive="false"`), it is preserved.
     */
    private ensureInteractivePlayers;
    /**
     * Watch for `<hyperframes-player>` children added after the initial mount
     * (dynamic templating, hydration, drag-drop authoring) and apply the
     * `interactive` attribute to those too.
     */
    private observeInteractivePlayers;
    /**
     * Forward keydown events from the composition iframe to onKey. Interactive
     * decks move focus into the iframe when the presenter clicks a slide, and
     * top-window keydown stops firing — without this, arrow keys stop controlling
     * the deck after any in-slide click. Same-origin frames only (cross-origin
     * access throws → warn once and leave top-window shortcuts working).
     * Re-attached on every iframe `load`,
     * because a navigation clears listeners the parent added to the content
     * window.
     */
    private attachIframeKeyForwarding;
    private warnIframeKeyForwardingUnavailable;
    private playerFrameDocument;
    private mediaKey;
    private mediaEntries;
    private wireSlideshowMedia;
    private publishMediaState;
    private onRemoteMedia;
    private applyRemoteMedia;
    private syncRemoteMediaState;
    private playAudienceMediaMuted;
    private retryBlockedAudienceMedia;
    private showAudienceMediaUnlock;
    private hideAudienceMediaUnlockIfClear;
    private onKey;
    private onMessage;
    private onTouchStart;
    private onTouchEnd;
    private render;
    /** Ensure the overlay chrome layer exists, set its content, and wire its buttons. */
    private paintChrome;
    private buildNavCluster;
    private wireChromeButtons;
    private wireChromeClick;
    private wirePresenterNotes;
    private wireHotspots;
    private onFsChange;
    private toggleFullscreen;
    private shouldShowPresentControl;
    private toggleMute;
    private applyGlobalMute;
    private stopDocumentMedia;
    /**
     * Play the `<video>` inside a given scene from its start — the runtime side of
     * a slide's `autoplay`. Reaches into the same-origin composition iframe (which
     * is pointer-events:none, so its own controls can't be clicked). The play()
     * fires a "play" event that wireSlideshowMedia() mirrors to any audience
     * window, so this runs on the presenter only — the audience drives its copy
     * from those mirrored events, never on its own.
     *
     * Robust against two timing hazards: (1) the clip may not be in the iframe DOM
     * yet at construction (first slide), and (2) the player drives clips during
     * bootstrap and seeks the timeline on enter — both pause the clip (and reject
     * an in-flight play() with AbortError), so a single play() loses the race. So
     * we poll on a short timer: locate the clip, then assert play() until it is
     * actually advancing across two ticks, then stop — leaving a later real user
     * pause (presenter media controls) alone. A user gesture within the window
     * (real browsers gate autoplay on one) lets the next tick's play() take.
     * Token-guarded, so leaving the slide or disconnecting cancels it.
     */
    private playSceneDocumentMedia;
    /** Locate the scene's clip in the composition iframe(s). */
    private findSceneVideo;
    /** One autoplay poll step. Returns true once the clip is confirmed playing. */
    private stepAutoplay;
    private presenterNotesDeckKey;
    private presenterNotesStorageKey;
    private readPresenterNotes;
    private writePresenterNotes;
    private renderPresenter;
}
/**
 * Returns a new ResolvedSlideshow with zero-duration (end <= start) slides
 * removed from the main slide list and every sequence's slide list.
 *
 * Valid manifests never produce zero-duration slides — this only drops
 * phantom slides created from partially-specified refs whose scene is absent.
 *
 * Exported as a seam for unit testing.
 */
declare function dropInvalidSlides(show: ResolvedSlideshow): ResolvedSlideshow;

export { HyperframesSlideshow, type SlideshowParts, childrenMayStillArrive, dropInvalidSlides, locateSlideshowParts };
