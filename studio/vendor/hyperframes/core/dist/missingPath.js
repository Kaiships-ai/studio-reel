const quotedPath = (text) => /'([^']+)'/.exec(text)?.[1] ?? "";
function errorChain(error) {
    const chain = [];
    for (let seen = error; seen instanceof Error && chain.length < 5; seen = seen.cause)
        chain.push(seen);
    return chain;
}
/** The path an ENOENT in `error` (or its causes) names, or undefined when nothing was missing. */
export function missingPathOf(error) {
    const enoent = errorChain(error).find((seen) => seen.code === "ENOENT");
    if (enoent)
        return enoent.path ?? quotedPath(enoent.message);
    const message = error instanceof Error ? error.message : String(error);
    return /\bENOENT\b/.test(message) ? quotedPath(message) : undefined;
}
export function errnoMissingPathOf(error) {
    const enoent = errorChain(error).find((seen) => seen.code === "ENOENT");
    return enoent?.path;
}
