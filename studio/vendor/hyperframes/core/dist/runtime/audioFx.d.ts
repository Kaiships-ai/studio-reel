/**
 * Live audio FX in preview.
 *
 * The transport plays each track from a decoded AudioBuffer and mutes the
 * `<audio>` element to avoid doubling, so effects are spliced into that graph
 * rather than captured off the element — capturing it would process a stream
 * nothing is listening to.
 *
 * Preview and the offline render call the same graph builders, so what is heard
 * while scrubbing is what gets written.
 */
import { type HfAutomation } from "../audioAutomation.js";
import { type AutomationTiming } from "../audio/audioFxAutomation.js";
import type { FxParamTarget } from "../audio/audioFxGraph.js";
/**
 * An element's automation lanes, bound to whatever chain it carries.
 *
 * FX lanes need the chain to resolve their target's range, so they are dropped
 * for an element with no chain; a volume lane is always readable.
 */
export declare function readElementAutomation(el: {
    getAttribute?(name: string): string | null;
}): HfAutomation;
/**
 * Splice an element's FX chain between a decoded source and its gain stage.
 *
 * The transport plays audio from a decoded AudioBuffer rather than from the
 * `<audio>` element (the element is muted to avoid doubling), so this is the
 * point where effects belong — capturing the element would process a stream
 * nothing is listening to.
 *
 * A track with no chain is wired straight through, but still watched: adding its
 * first effect is then heard without rescheduling the source.
 *
 * With `timing`, the element's automation lanes are scheduled onto the built
 * effects as AudioParam ramps, and rescheduled when the attribute is edited or
 * `setRate` reports the transport changed speed.
 */
export interface ElementFxHandle {
    dispose(): void;
    /**
     * Re-book every envelope against a fresh reference frame.
     *
     * For a graph that OUTLIVES the source feeding it — a group bus, which is
     * built once and kept for the session — a replay or a seek starts a new pass
     * over the same chain. Without re-anchoring, the envelopes stay committed to
     * the first pass's absolute context times: past their last point that is a
     * stuck value, which for a fade-out is silence for the rest of the session.
     */
    reanchor(timing: AutomationTiming): void;
    /** Re-aim every booked envelope at `timing` without clearing effect state: the same pass, re-measured. */
    retime(timing: AutomationTiming): void;
    /**
     * Re-aim every booked envelope at a new playback rate.
     *
     * Lanes are committed to absolute context times, so a param scheduled at 1×
     * keeps its original wall-clock plan while the audio underneath runs at the
     * new speed: a lowpass sweeping over 10 clip-seconds, switched to 2×, eats
     * 20 s of material in 10 s of wall clock with the sweep unchanged.
     */
    setRate(rate: number): void;
}
/** The attribute a chain's lanes are read from; the master bus has none. */
export interface FxAttributes {
    automation: string | null;
}
/** Where a volume lane plays, and the `data-volume` it multiplies (`gainAhead`: played upstream). */
export interface VolumeTarget {
    param: AudioParam;
    gain?: () => number;
    gainAhead?: boolean;
}
/** The element's volume lane on `target`, as a target to cancel later; none when it has no lane. */
export declare function scheduleVolume(target: VolumeTarget, automation: HfAutomation, at: AutomationTiming): FxParamTarget[];
export declare function attachElementFxChain(ctx: BaseAudioContext, el: {
    getAttribute?(name: string): string | null;
}, source: AudioNode, destination: AudioNode, timing?: AutomationTiming, attrs?: FxAttributes, volume?: VolumeTarget): ElementFxHandle | null;
