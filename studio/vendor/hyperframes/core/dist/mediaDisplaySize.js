/** The size a browser lays a video file out at: narrow pixels make it taller, wide ones wider, then it turns. */
export function naturalVideoSize(facts) {
    const ratio = facts.sampleAspectRatio ?? 1;
    const width = ratio > 1 ? Math.round(facts.width * ratio) : facts.width;
    const height = ratio < 1 ? Math.round(facts.height / ratio) : facts.height;
    return Math.abs(facts.rotation ?? 0) % 180 === 90
        ? { width: height, height: width }
        : { width, height };
}
export function parseSampleAspectRatio(value) {
    const [num, den] = (value ?? "").split(":").map(Number);
    if (!num || !den || !Number.isFinite(num) || !Number.isFinite(den))
        return undefined;
    const ratio = num / den;
    return Math.abs(ratio - 1) < 1e-3 ? undefined : ratio;
}
/** The turn ffprobe reports for a stream, from its display matrix or its older `rotate` tag. */
export function streamRotation(stream) {
    const turn = Number(stream.side_data_list?.find((data) => data.rotation !== undefined)?.rotation ??
        stream.tags?.rotate ??
        0);
    return Number.isFinite(turn) && turn % 360 !== 0 ? turn : undefined;
}
