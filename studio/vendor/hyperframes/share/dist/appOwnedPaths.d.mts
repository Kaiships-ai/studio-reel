/** A file the film can never load, so no change report counts it: the app's own folders, anything hidden
 * (a dot file or folder: .git, .DS_Store), installed packages, and temporary editor or download files.
 * @param {string} relativePath */
export function isOutsideFilm(relativePath: string): boolean;
export const APP_OWNED_DIRS: string[];
export function isAppOwned(relativePath: string): boolean;
