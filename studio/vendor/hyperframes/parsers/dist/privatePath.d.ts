/**
 * Segments as a case-insensitive file system or Windows opens them: any case or Unicode form (a long s, a ligature or a
 * full-width letter reads as its plain letters, an invisible character is dropped), no trailing dots or spaces, no
 * `:stream` suffix.
 */
declare function projectPathSegments(relPath: string): string[];
declare const portablePrivatePattern: string;
declare function isVcsOrSecretPath(relPath: string): boolean;
/** Credential files and tool or agent state, for a project-relative path in any spelling Windows opens. */
declare function isCredentialOrToolStatePath(relPath: string): boolean;
/** Files no composition loads, in any spelling Windows opens: git, env, credentials, tool state, app records. */
declare function isStudioPrivatePath(relPath: string): boolean;
/** Whether `isPrivate` holds for a file under `projectDir`, spelled as given or with its links resolved. */
declare function isPrivateFileUnder(projectDir: string, filePath: string, isPrivate: (relPath: string) => boolean): boolean;

export { isCredentialOrToolStatePath, isPrivateFileUnder, isStudioPrivatePath, isVcsOrSecretPath, portablePrivatePattern, projectPathSegments };
