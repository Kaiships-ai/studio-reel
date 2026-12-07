/** Asks for one byte of a `?hf-proxy=` URL until it is served, after each Retry-After: while the
 * server answers 202 (copy being made) or 503 (queue full), after up to 3 failed asks; a throw is not served. */
export declare function waitForServedProxy(href: string, live: () => boolean, onProgress?: (fraction: number) => void, atPlayhead?: () => boolean, background?: boolean, onAsk?: () => void, playing?: () => boolean): Promise<boolean>;
