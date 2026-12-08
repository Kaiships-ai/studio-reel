/**
 * Regenerate .media/index.md — the agent-readable inventory table — after a
 * figma import, exactly the way media-use does after a resolve. Both writers
 * regenerate the SAME file from the manifest's current rows (all writers'), so the
 * output format AND row selection (every JSON-parseable row, no shape filtering) must stay
 * byte-identical with skills/media-use/scripts/lib/index-gen.mjs, or the file would flip-flop
 * depending on which writer ran last.
 */
type IndexRow = Record<string, unknown>;
export declare function indexPath(projectDir: string): string;
export declare function generateIndexContent(records: IndexRow[]): string;
/** Rebuild index.md from every writer's rows (media-use + figma), newest record per path. */
export declare function regenerateIndex(projectDir: string): string;
export {};
