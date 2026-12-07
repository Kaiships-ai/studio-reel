const HEADER_TEXT_LIMIT = 32;
const REFUSAL_KINDS_LIMIT = 4;
const headerText = (headers, name) => (headers.get(name) ?? "-").replace(/[^A-Za-z0-9._/-]/g, "_").slice(0, HEADER_TEXT_LIMIT) || "-";
export class FontDiagCollector {
    families = [];
    current;
    refusals = new Map();
    noteRefusal(status, headers) {
        const kind = `${status}[server:${headerText(headers, "server")},via:${headerText(headers, "via")}]`;
        const known = this.refusals.has(kind) || this.refusals.size < REFUSAL_KINDS_LIMIT;
        const key = known ? kind : "other";
        this.refusals.set(key, (this.refusals.get(key) ?? 0) + 1);
    }
    refusalSummary() {
        return [...this.refusals].map(([kind, seen]) => `${kind}x${seen}`).join(";");
    }
    beginFamily(required) {
        this.current = { required, resolved: false, attempts: [] };
        this.families.push(this.current);
    }
    endFamily(resolved) {
        if (this.current)
            this.current.resolved = resolved;
        this.current = undefined;
    }
    startAttempt(path, urlSource, textParam) {
        const attempt = {
            path,
            urlSource,
            textParam,
            cssCache: "fresh",
            cssStatus: null,
            blocksTotal: 0,
            regexMatches: 0,
            assets: { total: 0, diskCacheHit: 0, fetchedOk: 0, nonOk: {}, errored: 0 },
        };
        this.current?.attempts.push(attempt);
        return attempt;
    }
    snapshot() {
        return { families: this.families };
    }
}
const usableFiles = (attempt) => attempt.assets.diskCacheHit + attempt.assets.fetchedOk;
const lookupFailed = ({ cssStatus }) => cssStatus === null || cssStatus < 200 || cssStatus >= 300;
const bundledFacesOnly = (family) => {
    const supplements = family.attempts.filter((attempt) => attempt.path === "bundled_supplement");
    return family.resolved && supplements.length > 0 && !supplements.some(usableFiles);
};
const count = (items, matches) => items.filter(matches).length;
const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
export function summarizeFontDiagnostics({ families }, mode, refusals = "") {
    const attempts = families.flatMap((family) => family.attempts);
    const fields = [
        ["mode", mode],
        ["families", families.length],
        ["resolved", count(families, (family) => family.resolved)],
        ["unresolved_required", count(families, (family) => !family.resolved && family.required)],
        ["unresolved_optional", count(families, (family) => !family.resolved && !family.required)],
        ["bundled_faces_only", count(families, bundledFacesOnly)],
        ["css_lookups", attempts.length],
        ["css_cache_hit", count(attempts, (attempt) => attempt.cssCache === "hit")],
        ["css_failed", count(attempts, lookupFailed)],
        ["files", sum(attempts, (attempt) => attempt.assets.total)],
        ["files_cache_hit", sum(attempts, (attempt) => attempt.assets.diskCacheHit)],
        ["files_fetched", sum(attempts, (attempt) => attempt.assets.fetchedOk)],
        [
            "files_failed",
            sum(attempts, (attempt) => sum(Object.values(attempt.assets.nonOk), (failed) => failed)),
        ],
        ["files_errored", sum(attempts, (attempt) => attempt.assets.errored)],
    ];
    if (refusals)
        fields.push(["refused", refusals]);
    return fields.map(([name, value]) => `${name}=${value}`).join(" ");
}
