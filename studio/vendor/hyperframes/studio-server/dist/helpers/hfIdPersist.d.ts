/** True when `html`, read as a browser with scripting on reads it, has an element whose
 * `data-composition-id` attribute has a value; a template's content counts. The marker's text alone
 * is not enough, since Studio runs a composition's scripts on its own origin. A page past a limit
 * above is refused. */
declare function isCompositionSource(html: string): boolean;
declare const isCompositionPath: (relPath: string) => boolean;
/** Pins hf-ids into every composition in the project. A host runs it once before it serves or
 * watches the project: an id write during a session reaches Studio as an outside edit and reloads it.
 * A file whose content hash matches the last run's (kept in `.hyperframes`) is not parsed again. */
declare function stampProjectHfIds(projectDir: string): void;
/** stampProjectHfIds for a host whose event loop must keep answering: every file call runs on fs/promises, so a
 * project drive that stops answering holds a pool thread, never the caller's, and it yields after each file. */
declare function stampProjectHfIdsAsync(projectDir: string): Promise<void>;
/**
 * Read `filePath`, mint any missing `data-hf-id`s, write the stamped content
 * back if new ids were added, and return the stamped content. Every open of the path is
 * no-follow (POSIX) and the write renames a sibling temp file over it, so a symlink swapped
 * in at the path is never read or written through (CodeQL js/file-system-race).
 *
 * Falls back to read-only stamping when the file isn't writable (read-only
 * fs, sandbox) — serving stamped content without persisting is still correct;
 * ids are content-keyed so the SDK mints the same ones from the same bytes.
 *
 * Returns null when the file is missing, unreadable, or not a regular file.
 *
 * A write that lands while ids are minted is kept: the file is replaced only if
 * it still holds the bytes that were stamped, else it is left for the next open or save.
 */
declare function stampFileHfIds(filePath: string): string | null;

export { isCompositionPath, isCompositionSource, stampFileHfIds, stampProjectHfIds, stampProjectHfIdsAsync };
