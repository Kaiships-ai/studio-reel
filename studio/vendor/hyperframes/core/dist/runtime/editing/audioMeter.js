export function parseAudioMeter(params) {
    if (Object.prototype.toString.call(params) !== "[object Object]")
        return null;
    const { on, ...rest } = params;
    return typeof on === "boolean" && Object.keys(rest).length === 0 ? { on } : null;
}
/** `levels` is null while the taps are off, or when this runtime has no audio graph. */
export function audioMeter({ on }, meter) {
    if (!meter)
        return { levels: null };
    if (!on) {
        meter.stop();
        return { levels: null };
    }
    meter.start();
    return { levels: meter.read() };
}
