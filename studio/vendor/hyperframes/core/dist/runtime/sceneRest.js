// The local time each scene timeline was last drawn at: a seek that would draw it there again skips it.
const restingAt = new WeakMap();
const redrawDue = new WeakSet();
export function restSceneAt(timeline, time) {
    restingAt.set(timeline, time);
}
export const sceneRestingAt = (timeline) => restingAt.get(timeline);
export function takeSceneRedrawDue(timeline) {
    return redrawDue.delete(timeline);
}
export function markRestingScenesForRedraw(timelines) {
    for (const timeline of timelines)
        if (restingAt.has(timeline))
            redrawDue.add(timeline);
}
