import { type ElementFxHandle } from "./audioFx.js";
import { type AutomationTiming } from "../audio/audioFxAutomation.js";
import { type StereoLevel } from "./levelTap.js";
type BookedFades = {
    node: GainNode;
    rebook(timing: AutomationTiming): void;
};
type ScheduledSourceBase = {
    el: HTMLMediaElement;
    gainNode: GainNode;
    /** The clip's volume lane, between its FX and `gainNode`; unity when it has none. */
    laneNode: GainNode;
    /** `data-volume` as clip gain, between the source and its FX. */
    clipGainNode: GainNode;
    /** FX chain spliced between source and gain, when the element carries one. */
    fx?: ElementFxHandle | null;
    /** The clip's fades booked on the audio clock, between the source and its clip gain; absent without a fade. */
    fades?: BookedFades | null;
    /** Stops re-aiming the lane and fades at a routed element's own position. */
    unfollow?: () => void;
    /** A routed element's first stage: unity except while `seekUnderDip` hides a seek. */
    dipNode?: GainNode;
    dipping?: boolean;
    compositionStart: number;
    mediaStart: number;
    scheduledAt: number;
    priorMuted: boolean;
    priorVolume: number;
    mediaPlaybackRate: number;
    bounded: boolean;
};
export type ScheduledSource = ScheduledSourceBase & ({
    sourceKind: "buffer";
    sourceNode: AudioBufferSourceNode;
} | {
    sourceKind: "media-element";
    sourceNode: MediaElementAudioSourceNode;
});
export declare class WebAudioTransport {
    /** Request options for every decode fetch, over `cache: "no-store"`. */
    private readonly _fetchInit;
    /** Aborted by `destroy()`, so a fetch or decode still in flight reports and keeps nothing for a gone player. */
    private _fetches;
    private readonly _busDocument;
    private _givenContext;
    private _ctx;
    private _bufferCache;
    private _decoding;
    private _pendingDecodeBytes;
    private _failedSrcs;
    private _mediaElementSources;
    private _handedOver;
    private _activeSources;
    private _masterGain;
    /** Where the master bus chain lands; the program meter taps here. */
    private _busOut;
    /** The chain on the composition root, built on first schedule and kept for the session. */
    private _master;
    /** Preview volume and mute. Downstream of `_masterGain`; meters tap the program. */
    private _monitorGain;
    private _masterVolume;
    private _masterMuted;
    private _groups;
    private _metering;
    private _masterTap;
    private _groupTaps;
    private _rateAnchorCtx;
    private _rateAnchorComp;
    private _rate;
    private _paused;
    private _playGeneration;
    private _playingCaptured;
    private _suspendPending;
    private _restTimer;
    init(): Promise<boolean>;
    /** `context`: one the caller opened inside a tap, which Safari only lets sound when made there. */
    constructor(opts?: {
        fetchInit?: RequestInit;
        busDocument?: Document | null;
        context?: AudioContext;
    });
    /** Builds the context on the calling thread: on Windows that opens the audio device and can block seconds. */
    open(): boolean;
    private wake;
    private rest;
    private suspendIfIdle;
    get context(): AudioContext | null;
    getTime(): number;
    /** Drops decoded audio no listed element still points at. A playing source holds its own buffer. */
    releaseDecodedExcept(els: readonly HTMLMediaElement[]): void;
    /** One fetch and decode per source at a time: a play and a seek scheduling together share it. */
    decodeAudioElement(el: HTMLMediaElement): Promise<AudioBuffer | null>;
    fitsDecodeBudget(el: HTMLMediaElement): boolean;
    private estimateDecodedBytes;
    private decodedBytes;
    /** Whether its length was read, for a source that has not failed for good and is not too long to decode. */
    private mayDecode;
    private fetchBytes;
    private fetchAndDecode;
    private decode;
    startGeneration(): number;
    currentGeneration(): number;
    /**
     * The element's cached MediaElementAudioSourceNode, building it on first use
     * — or `null` when this element must not be captured at all.
     *
     * That second outcome is the whole point. `createMediaElementSource` cannot
     * report that it produced a silent node: over a CORS-cross-origin resource
     * the Web Audio spec asks the node for SILENCE rather than an exception, so
     * the caller's `try/catch` never fires and the composition plays through
     * with no audio and no error (#3458). The call also permanently reroutes the
     * element away from its native output, so the question has to be settled
     * before it, and there is no undo afterwards.
     *
     * `init.ts` routes on the same verdict before ever calling in, and
     * `AudioRow.tsx`'s standalone preview player classifies over its own
     * throwaway `AudioContext` before its own `createMediaElementSource` call —
     * this method is A enforcement point, not THE enforcement point; every
     * caller that can reach `createMediaElementSource` is expected to classify
     * first. What this method DOES own is the cache below: `_mediaElementSources`
     * is keyed by element identity, not by asset, so a cache hit alone says
     * nothing about the element's CURRENT resource. Reclassifying on every call
     * — cache hit included — means a `src` mutation an outer caller missed (a
     * pooled element swapped from a same-origin clip to a cross-origin one
     * without going through a fresh generation) can't leave a stale
     * `web-audio` verdict silently attached to the new resource.
     */
    private acquireMediaElementSource;
    /**
     * Route the browser's pitch-preserving HTMLMediaElement transport through the
     * same FX, automation, element-gain, and master graph used by final audio.
     * The media element remains the source-time/rate owner; Web Audio is strictly
     * downstream and therefore never resamples it for Studio global speed.
     */
    scheduleMediaElementPlayback(el: HTMLMediaElement, compositionStart: number, mediaStart: number, compositionTime: number, volume: number, generation: number, rate?: number, clipDuration?: number): Promise<ScheduledSource | null>;
    /**
     * A routed element keeps its own time: it starts late, is seeked and is steered by rate. Its lane and fades were
     * booked against the context clock, so each time it starts or moves they are re-aimed at where it actually is.
     */
    private followElement;
    /**
     * Seek a sounding routed element under a short gain dip: down, seek, and back up once it has landed, so the jump
     * is neither a click nor a tempo change. False when the element is not routed and has no dip to hide it under.
     */
    seekUnderDip(el: HTMLMediaElement, target: number): boolean;
    /**
     * The gain a grouped member's signal should land on, building it on first
     * use. A group's clock is COMPOSITION time (design doc §1.3) — it has no
     * `data-start`, and a missing start parses as 0, which is exactly
     * composition time — so its chain and volume lane are scheduled once here
     * against that zero-offset timing, not the member's own clip-local timing.
     * A group id with no matching `<hf-audio-group>` element still gets a bus
     * (flat, no chain) so a hand-authored `data-audio-group` degrades to a
     * plain sum rather than losing the member's audio.
     */
    private groupInput;
    startMetering(): void;
    stopMetering(): void;
    readLevels(): {
        master: StereoLevel;
        groups: Record<string, StereoLevel>;
    };
    private attachMasterTap;
    private attachGroupTap;
    /**
     * Group mute, preview side — a separate gain from `input`'s volume fader
     * so a mute toggle never fights `scheduleVolume`'s ramps on the
     * same param (the same hazard the design doc flags for §2.1). A no-op
     * until the group has an active member: at that point `groupInput` reads
     * the element's own `data-hidden` for its initial value, so there is
     * nothing to catch up on here.
     */
    setGroupMuted(groupId: string, muted: boolean): void;
    /**
     * The master bus chain, between the sum of every clip and group and the monitor.
     * A seek re-anchors it once per play generation; no root yet is retried next schedule.
     */
    private ensureMasterBus;
    /** Master, unless `el` belongs to a group — then that group's bus (built on
     *  first use, per `groupInput`). */
    private resolveDestination;
    /**
     * The graph goes with it. Splicing alone left the FX handle alive and then
     * UNREACHABLE — `stopAll()` disposes by walking `_activeSources`, which the
     * splice just emptied of this entry. Every clip that finished naturally
     * leaked its MutationObserver for the session, and each one still answered
     * later `data-fx-chain` edits by rebuilding a whole graph (impulse response,
     * chorus/phaser oscillators started and never stopped) around a dead
     * source. Not disposed when the index is already -1: `stopAll()` has
     * already done it, and `stop()` is what fired this event.
     */
    private handleSourceEnded;
    schedulePlayback(el: HTMLMediaElement, buffer: AudioBuffer, compositionStart: number, mediaStart: number, readCompositionTime: () => number, volume: number, generation: number, rate?: number, clipDuration?: number, windowStart?: number): Promise<ScheduledSource | null>;
    /** Drops the routed element's source once a decoded buffer plays in its place; it stays silent until a stop. */
    releaseRouted(el: HTMLMediaElement): void;
    /** A decoded buffer plays what an element carried: it cannot hold pitch through a speed change. */
    hasHandedOverSources(): boolean;
    /**
     * Rebases the composition-time reference frame before swapping rate so
     * `getTime()` stays continuous across the change. Sources scheduled to
     * start in the future keep their original wallclock start time — callers
     * that need rate-correct future starts should `stopAll()` and reschedule.
     *
     * Each decoded source's FX automation is re-aimed too. Lanes are committed to
     * absolute context times when the source is scheduled, so bumping only
     * `playbackRate` left every automated parameter running its original plan
     * over audio moving at a different speed. The `stopAll()`+reschedule recovery
     * in the runtime is no help here: it only fires for bounded sources, and a
     * project-level music bed with no `data-duration` is unbounded, so it never
     * recovered at all.
     */
    setRate(rate: number): boolean;
    private setBusRate;
    hasBoundedActiveSources(): boolean;
    stopAll(): void;
    private reconnectHandedOver;
    /** Stops what plays from media gone from the page, without sending it to the destination as a stop does. */
    releaseDetached(): void;
    private dispose;
    setVolume(volume: number): void;
    /**
     * The per-element gain carries the clip's AUTHOR gain, which reaches
     * MAX_AUDIO_GAIN — so it is clamped against that ceiling, not the spec's
     * [0,1]. `setVolume` above is the opposite case and stays spec-clamped: the
     * user's master volume is a fader, not a gain.
     *
     * Clamping this one at unity capped every static above-unity `data-volume` on
     * the preview path while the render honoured it — the exact preview/render
     * divergence this ceiling exists to close. Automation lanes hid it, because
     * they schedule ramps onto the param directly and never pass through here.
     */
    setElementVolume(el: HTMLMediaElement, volume: number, clipGain?: number, unfadedVolume?: number): void;
    setMuted(muted: boolean): void;
    private applyMasterGain;
    ownsClock(): boolean;
    /** Whether the transport currently plays THIS element (the runtime mutes it to
     *  avoid double audio; an unclaimed track stays audible). */
    ownsElement(el: HTMLMediaElement): boolean;
    /** Whether this element's native signal currently flows through the WebAudio graph. */
    routesElement(el: HTMLMediaElement): boolean;
    destroy(): void;
}
export {};
