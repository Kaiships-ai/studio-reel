/** A private-file route may serve this one project font from the descriptor checked against the
 * source inventory. A caller must never use the result to authorize a second open by pathname.
 * @param {string} projectDir @param {string | URL} requested @param {string} method */
export function referencedFontResponse(projectDir: string, requested: string | URL, method: string): Promise<Response | null>;
