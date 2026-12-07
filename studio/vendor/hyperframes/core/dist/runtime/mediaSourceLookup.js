export function currentSrcValue(el) {
    return el.currentSrc || el.src;
}
/** The decoded, query-free pathname the server's maps are keyed by; null with no src or a cross-origin one. */
export function deriveCodecMapKey(el) {
    return codecMapKeyOf(currentSrcValue(el));
}
function codecMapKeyOf(raw) {
    if (!raw)
        return null;
    let url;
    try {
        url = new URL(raw, document.baseURI);
    }
    catch {
        return null;
    }
    if (url.origin !== window.location.origin)
        return null;
    try {
        return decodeURIComponent(url.pathname);
    }
    catch {
        return url.pathname;
    }
}
/** The keys carry no route prefix, so the longest key that ends the pathname wins. */
function lookupLongestExactSuffix(pathname, map) {
    let bestKey = null;
    for (const key of Object.keys(map)) {
        if (!pathname.endsWith(key))
            continue;
        if (bestKey === null || key.length > bestKey.length)
            bestKey = key;
    }
    return bestKey ? (map[bestKey] ?? null) : null;
}
function lookupNormalizedSuffix(pathname, map) {
    // Exact stays authoritative; a case or Unicode spelling difference matches only when one longest key is unambiguous.
    const normalizedPathname = pathname.normalize("NFC").toLowerCase();
    let normalizedBestLength = -1;
    let normalizedBest = null;
    let ambiguous = false;
    for (const [key, entry] of Object.entries(map)) {
        const normalizedKey = key.normalize("NFC").toLowerCase();
        if (!normalizedPathname.endsWith(normalizedKey))
            continue;
        if (normalizedKey.length > normalizedBestLength) {
            normalizedBestLength = normalizedKey.length;
            normalizedBest = entry;
            ambiguous = false;
        }
        else if (normalizedKey.length === normalizedBestLength) {
            ambiguous = true;
        }
    }
    return ambiguous ? null : normalizedBest;
}
export function lookupCodecMapEntry(pathname, map) {
    return (map[pathname] ??
        lookupLongestExactSuffix(pathname, map) ??
        lookupNormalizedSuffix(pathname, map));
}
export function sourceFactsOf(el) {
    return sourceFactsOfSrc(currentSrcValue(el));
}
export function sourceFactsOfSrc(src) {
    const facts = window.__HF_MEDIA_SOURCE_FACTS__;
    const key = codecMapKeyOf(src);
    return facts && key !== null ? lookupCodecMapEntry(key, facts) : null;
}
