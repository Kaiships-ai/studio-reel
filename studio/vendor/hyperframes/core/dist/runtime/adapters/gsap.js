import { authoredOrderOf } from "./gsapAuthoredOrder.js";
/**
 * Re-renders a timeline already at `t`, silently, from just below (above at 0) so same-time steps apply in authored
 * order. That step skips a keyframed tween at its start and undoes from-values of tweens starting within it: redo both.
 */
export function rerenderGsapTimelineAt(timeline, t, structure) {
    timeline.totalDuration?.();
    const children = timeline.getChildren?.(false, true, true) ?? [];
    const marked = landingMarksOf(timeline, structure, t).map((child) => [child, child.ratio, child._zTime, child._act]);
    const skipped = childrenStartingAfter(children, t).map((child) => [child, child._ts]);
    const parents = new Set();
    for (const [child] of skipped) {
        for (let parent = child.parent; parent && !parents.has(parent); parent = parent.parent)
            parents.add(parent);
    }
    const lengths = [...parents].map((parent) => [parent, parent._dur, parent._tDur, parent._end, parent._dirty]);
    for (const [child] of skipped)
        child._ts = 0;
    try {
        renderOntoInAuthoredOrder(timeline, children, t, structure);
    }
    finally {
        for (const [child, timeScale] of skipped)
            child._ts = timeScale;
        for (const [parent, dur, tDur, end, dirty] of lengths) {
            Object.assign(parent, { _dur: dur, _tDur: tDur, _end: end, _dirty: dirty });
        }
    }
    for (const [child, ratio, zTime, active] of marked) {
        child.ratio = ratio;
        child._zTime = zTime;
        child._act = active;
    }
}
function renderOntoInAuthoredOrder(timeline, children, t, structure) {
    const below = t >= REDRAW_STEP;
    timeline.totalTime(below ? t - REDRAW_STEP : t + REDRAW_STEP, true);
    primeTweensStartingAt(children, t, below ? REDRAW_STEP : 0);
    timeline.totalTime(t, true);
    const own = structure ?? ownStructureOf(children);
    if (!below) {
        reapplyStepsInAuthoredOrder(timeline, own, t);
    }
    else if (own) {
        settleOverlapsEndedBetween(own.owner, t - REDRAW_STEP, t, own.version);
    }
}
function ownStructureOf(children) {
    const owner = children[0]?.parent;
    return owner ? { owner, version: "" } : undefined;
}
function reapplyStepsInAuthoredOrder(timeline, structure, t) {
    if (!structure)
        return;
    for (const step of stepsAt(timeline, structure, t)) {
        const { ratio, _zTime, _act } = step;
        step.render(0, true, true);
        Object.assign(step, { ratio, _zTime, _act });
    }
}
function gsapNeverRendered(timeline) {
    const own = timeline;
    const [child] = "_first" in own
        ? own._first
            ? [own._first]
            : []
        : (timeline.getChildren?.(false, true, true) ?? []);
    const rendered = child?.parent;
    return rendered !== undefined && !rendered._initted;
}
const lastRenderSeek = new WeakMap();
const sharedPropertySpans = new WeakMap();
const NOT_PROPERTIES = new Set([
    "duration",
    "ease",
    "delay",
    "repeat",
    "repeatDelay",
    "yoyo",
    "yoyoEase",
    "repeatRefresh",
    "stagger",
    "overwrite",
    "immediateRender",
    "lazy",
    "id",
    "paused",
    "reversed",
    "callbackScope",
    "runBackwards",
    "data",
    "inherit",
    "defaults",
    "parent",
]);
const EVERY_PROPERTY = new Set(["keyframes", "startAt", "transform"]);
const SAME_PROPERTY = {
    scaleX: "scale",
    scaleY: "scale",
    autoAlpha: "opacity",
    rotate: "rotation",
};
function propertiesWritten({ startAt, ...vars }) {
    const to = ownPropertiesWritten(vars);
    if (startAt === undefined)
        return to;
    const from = startAt && typeof startAt === "object"
        ? ownPropertiesWritten(startAt)
        : null;
    return to && from && new Set([...to, ...from]);
}
function ownPropertiesWritten(vars) {
    const properties = new Set();
    for (const key of Object.keys(vars)) {
        if (EVERY_PROPERTY.has(key))
            return null;
        if (!key.startsWith("on") && !NOT_PROPERTIES.has(key))
            properties.add(SAME_PROPERTY[key] ?? key);
    }
    return properties;
}
function spanOnParent([start, length], parent) {
    const speed = Number(parent._ts);
    if (!speed)
        return null;
    const [from, span] = parent._repeat || speed < 0
        ? [0, Number(parent.totalDuration?.() ?? Infinity)]
        : [start, length];
    return [Number(parent._start) + from / Math.abs(speed), span / Math.abs(speed)];
}
export function gsapTimelineOf(timeline) {
    return timeline.__hfReal ?? timeline;
}
function writeOf(tween, timeline) {
    const owner = gsapTimelineOf(timeline);
    let span = [Number(tween._start), Number(tween.totalDuration?.() ?? 0)];
    for (let parent = tween.parent; span && parent && parent !== owner; parent = parent.parent) {
        span = spanOnParent(span, parent);
    }
    return (span && {
        start: span[0],
        end: span[0] + span[1],
        properties: propertiesWritten(tween.vars ?? {}),
        order: authoredOrderOf(tween, owner),
    });
}
function spansWhereTweensShareAProperty(timeline) {
    const writes = new Map();
    for (const child of timeline.getChildren?.(true, true, false) ?? []) {
        const tween = child;
        const write = writeOf(tween, timeline);
        if (!write)
            continue;
        for (const target of tween.targets?.() ?? [])
            writes.set(target, [...(writes.get(target) ?? []), write]);
    }
    return [...writes.values()].flatMap(overlapsOnOneTarget);
}
function sharesAProperty(a, b) {
    return !a.properties || !b.properties || [...a.properties].some((p) => b.properties.has(p));
}
function writtenBefore(a, b) {
    return a.order !== undefined && b.order !== undefined && a.order < b.order;
}
function overlapsOnOneTarget(writes) {
    const spans = [];
    writes.sort((x, y) => x.start - y.start);
    writes.forEach((first, i) => {
        for (const second of writes.slice(i + 1)) {
            if (second.start >= first.end)
                break;
            if (sharesAProperty(first, second))
                spans.push({
                    laterStart: second.start,
                    sharedEnd: Math.min(first.end, second.end),
                    earlierEnd: first.end,
                    laterIsSet: second.end === second.start && !writtenBefore(second, first),
                });
        }
    });
    return spans;
}
function overlapSpansOf(timeline, version) {
    let cached = sharedPropertySpans.get(timeline);
    if (cached?.version !== version) {
        cached = { version, spans: spansWhereTweensShareAProperty(timeline) };
        sharedPropertySpans.set(timeline, cached);
    }
    return cached.spans;
}
const OVERLAP_RESTART = 1e-4;
function settleOverlapsEndedBetween(timeline, from, to, version) {
    if (!(to > from))
        return;
    let restart = Infinity;
    for (const { laterStart, earlierEnd, laterIsSet } of overlapSpansOf(timeline, version)) {
        if (laterIsSet && earlierEnd > from && earlierEnd <= to)
            restart = Math.min(restart, laterStart);
    }
    if (restart === Infinity || restart >= from)
        return;
    timeline.totalTime?.(Math.max(0, restart - OVERLAP_RESTART), true);
    timeline.totalTime?.(to, true);
}
function framesSkippedSinceLastSeek(timeline, t, fps, version = "") {
    const last = lastRenderSeek.get(timeline);
    lastRenderSeek.set(timeline, t);
    const skipped = last === undefined ? Math.floor(t * fps + 1e-6) : Math.ceil((t - last) * fps - 1e-6) - 1;
    if (skipped < 1)
        return [];
    const replay = new Set();
    for (const { laterStart: from, sharedEnd: to } of overlapSpansOf(timeline, version)) {
        const nearest = Math.max(1, Math.ceil((t - to) * fps - 1e-6) - 1);
        const farthest = Math.min(skipped, Math.floor((t - from) * fps + 1e-6) + 1);
        for (let back = nearest; back <= farthest; back++)
            replay.add(back);
    }
    return [...replay].sort((x, y) => y - x).map((back) => t - back / fps);
}
function landOn(timeline, t, suppressEvents, version) {
    const from = Number(timeline.totalTime?.());
    timeline.totalTime?.(t, suppressEvents);
    settleOverlapsEndedBetween(timeline, from, t, version);
    return from;
}
export function seekGsapTimeline(timeline, t, suppressEvents, structure, renderFps) {
    if (typeof timeline.totalTime !== "function") {
        if (typeof timeline.seek === "function")
            timeline.seek(t, suppressEvents);
        return false;
    }
    const version = structure?.version ?? "";
    if (renderFps) {
        for (const time of framesSkippedSinceLastSeek(timeline, t, renderFps, version)) {
            landOn(timeline, time, suppressEvents, version);
        }
    }
    const from = landOn(timeline, t, suppressEvents, version);
    if (t < from && structure)
        reapplyStepsInAuthoredOrder(timeline, structure, t);
    if (from !== t || !gsapNeverRendered(timeline))
        return false;
    redrawGsapTimelineAt(timeline, t, structure);
    return true;
}
export function redrawGsapTimelineAt(timeline, t, structure) {
    if (typeof timeline.totalTime !== "function")
        return;
    rerenderGsapTimelineAt({
        totalTime: timeline.totalTime.bind(timeline),
        totalDuration: timeline.totalDuration?.bind(timeline),
        getChildren: timeline.getChildren?.bind(timeline),
    }, t, structure);
}
const PLAYHEAD_FLOAT_NOISE = 1e-6;
function childrenStartingAfter(children, time, found = []) {
    for (const child of children) {
        if (child.startTime() > time + PLAYHEAD_FLOAT_NOISE)
            found.push(child);
        else if (child.getChildren && child.endTime() >= time)
            childrenStartingAfter(child.getChildren(false, true, true), child.time(), found);
    }
    return found;
}
function childrenWithLandingMarksIn(timeline) {
    return (timeline.getChildren?.(true, true, true) ?? []).filter((child) => {
        const animation = child;
        return typeof animation.getChildren === "function" || animation.totalDuration?.() === 0;
    });
}
const landingMarksCache = new WeakMap();
const LANDING_MARK_REACH = 0.05;
function startOnOwner(child, owner) {
    const timeline = gsapTimelineOf(owner);
    let at = Number(child._start);
    for (let parent = child.parent; parent && parent !== timeline; parent = parent.parent) {
        if (parent._repeat || !parent._ts)
            return null;
        at = Number(parent._start) + at / parent._ts;
    }
    return Number.isFinite(at) ? at : null;
}
function placeLandingMarks(timeline, structure) {
    const placed = { version: structure.version, always: [], points: [] };
    for (const mark of childrenWithLandingMarksIn(timeline)) {
        const child = mark;
        const at = typeof child.getChildren === "function" ? null : startOnOwner(child, structure.owner);
        if (at === null)
            placed.always.push(mark);
        else
            placed.points.push({ at, mark });
    }
    placed.points.sort((a, b) => a.at - b.at);
    return placed;
}
function firstPointFrom(points, time) {
    let lo = 0;
    let hi = points.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (points[mid].at < time)
            lo = mid + 1;
        else
            hi = mid;
    }
    return lo;
}
function placedLandingMarks(timeline, structure) {
    let placed = landingMarksCache.get(structure.owner);
    if (placed?.version !== structure.version) {
        placed = placeLandingMarks(timeline, structure);
        landingMarksCache.set(structure.owner, placed);
    }
    return placed;
}
function stepsAt(timeline, structure, t) {
    const { points } = structure.version
        ? placedLandingMarks(timeline, structure)
        : placeLandingMarks(timeline, structure);
    const steps = [];
    for (let i = firstPointFrom(points, t - PLAYHEAD_FLOAT_NOISE); i < points.length; i++) {
        if (points[i].at > t + PLAYHEAD_FLOAT_NOISE)
            break;
        steps.push(points[i].mark);
    }
    return steps;
}
export function holdLandingMarks(timeline, structure) {
    const placed = structure ? placedLandingMarks(timeline, structure) : null;
    const marks = placed
        ? [...placed.always, ...placed.points.map((point) => point.mark)]
        : childrenWithLandingMarksIn(timeline);
    const held = marks.map((mark) => [mark, mark.ratio, mark._zTime, mark._act]);
    return () => {
        for (const [mark, ratio, zTime, active] of held) {
            mark.ratio = ratio;
            mark._zTime = zTime;
            mark._act = active;
        }
    };
}
export function holdFrameMarks({ scenes, root, structureOf, }) {
    const rootLandsLast = root ? [...scenes, root] : scenes;
    const marks = rootLandsLast.map((timeline) => holdLandingMarks(timeline, structureOf(timeline)));
    return (landBack) => {
        landBack();
        for (const timeline of rootLandsLast) {
            if (timeline.totalTime && !structureOf(timeline)) {
                rerenderGsapTimelineAt({
                    totalTime: timeline.totalTime.bind(timeline),
                    totalDuration: timeline.totalDuration?.bind(timeline),
                    getChildren: timeline.getChildren?.bind(timeline),
                }, Number(timeline.totalTime()));
            }
        }
        for (const put of marks)
            put();
    };
}
const DISCRETE_CALLBACKS = ["onStart", "onComplete", "onReverseComplete", "onRepeat"];
const noOpInPlaceOfCallback = () => { };
function eachAnimationIn(animation, visit) {
    visit(animation);
    for (const child of (animation.getChildren?.(false, true, true) ?? []))
        eachAnimationIn(child, visit);
    if (animation.timeline)
        eachAnimationIn(animation.timeline, visit);
}
export function muteDiscreteCallbacks(timelines) {
    const held = [];
    for (const timeline of timelines) {
        eachAnimationIn(gsapTimelineOf(timeline), ({ vars }) => {
            if (!vars)
                return;
            for (const name of DISCRETE_CALLBACKS) {
                if (typeof vars[name] !== "function" || vars[name] === noOpInPlaceOfCallback)
                    continue;
                held.push([vars, name, vars[name]]);
                vars[name] = noOpInPlaceOfCallback;
            }
        });
    }
    return () => {
        for (const [vars, name, callback] of held)
            vars[name] = callback;
    };
}
function landingMarksOf(timeline, structure, t) {
    if (!structure)
        return childrenWithLandingMarksIn(timeline);
    const placed = placedLandingMarks(timeline, structure);
    const { points } = placed;
    const near = [...placed.always];
    const last = t + LANDING_MARK_REACH;
    for (let i = firstPointFrom(points, t - LANDING_MARK_REACH); i < points.length; i++) {
        if (points[i].at > last)
            break;
        near.push(points[i].mark);
    }
    return near;
}
const BELOW_GSAP_TIME_RESOLUTION = 2e-8;
const REDRAW_STEP = 0.001;
const playsForward = (value) => {
    const animation = value;
    return (typeof animation?.render === "function" &&
        typeof animation.startTime === "function" &&
        typeof animation.paused === "function" &&
        typeof animation.timeScale === "function" &&
        animation.timeScale() > 0 &&
        !animation.paused());
};
function primedAtItsStart(tween) {
    if (tween.vars?.keyframes) {
        tween.render(BELOW_GSAP_TIME_RESOLUTION, true);
        tween.render(-BELOW_GSAP_TIME_RESOLUTION, true);
    }
    if (tween._startAt)
        tween._startAt.render(BELOW_GSAP_TIME_RESOLUTION, true, true);
    return Boolean(tween.vars?.keyframes || tween._startAt);
}
function primeTweensStartingAt(children, time, stepBelowInTheirTime) {
    for (const child of children.filter(playsForward)) {
        const local = (time - child.startTime()) * child.timeScale();
        if (Math.abs(local) < 1e-9 && primedAtItsStart(child))
            continue;
        if (local > 0)
            primeStartedTween(child, local, stepBelowInTheirTime * child.timeScale());
    }
}
function primeStartedTween(child, local, stepBelow) {
    if (local < stepBelow && child._startAt)
        child._startAt.render(BELOW_GSAP_TIME_RESOLUTION, true, true);
    const nested = child.getChildren ? child : child.timeline;
    if (nested?.getChildren && local <= child.totalDuration()) {
        primeTweensStartingAt(nested.getChildren(false, true, true), local, stepBelow);
    }
}
export function createGsapAdapter(deps) {
    return {
        name: "gsap",
        discover: () => { },
        seek: (ctx) => {
            const timeline = deps.getTimeline();
            if (!timeline)
                return;
            timeline.pause();
            const safeTime = Math.max(0, Number(ctx.time) || 0);
            const suppressEvents = ctx.suppressEvents === true;
            if (typeof timeline.totalTime === "function") {
                timeline.totalTime(safeTime, suppressEvents);
                rerenderGsapTimelineAt({
                    totalTime: timeline.totalTime.bind(timeline),
                    totalDuration: timeline.totalDuration?.bind(timeline),
                    getChildren: timeline.getChildren?.bind(timeline),
                }, safeTime);
            }
            else {
                timeline.seek(safeTime, suppressEvents);
            }
        },
        pause: () => {
            const timeline = deps.getTimeline();
            if (!timeline)
                return;
            timeline.pause();
        },
    };
}
