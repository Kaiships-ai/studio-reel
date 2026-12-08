/** Minimal structural DOM shape the reference resolver needs. */
interface RefResolverEl {
    getAttribute(name: string): string | null;
    readonly parentElement?: RefResolverEl | null;
    closest?(selector: string): RefResolverEl | null;
    querySelectorAll?(selector: string): Iterable<RefResolverEl>;
}
interface RefResolverDoc {
    getElementById(id: string): RefResolverEl | null;
    querySelector(selector: string): RefResolverEl | null;
}
declare function resolveReferencedStart(doc: RefResolverDoc, el: RefResolverEl, startCache: Map<RefResolverEl, number>, visiting: Set<RefResolverEl>): number;
/** From `data-duration` or `data-end - start`; null when only the media's own length would settle it. */
declare function resolveReferencedDuration(doc: RefResolverDoc, el: RefResolverEl, startCache: Map<RefResolverEl, number>, visiting: Set<RefResolverEl>): number | null;

export { type RefResolverDoc, type RefResolverEl, resolveReferencedDuration, resolveReferencedStart };
