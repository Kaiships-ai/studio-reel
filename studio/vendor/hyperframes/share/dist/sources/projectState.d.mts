/** A predicate for the paths the project's render-outputs.json lists, and everything under them; none when the file
 * is missing or not version 1. @param {string} root @returns {Promise<(rel: string) => boolean>} */
export function readRenderOutputs(root: string): Promise<(rel: string) => boolean>;
/** An open agent turn (its history-turn.json exists) or a project lock whose holder still runs.
 * @param {string} root */
export function settledState(root: string): Promise<{
    agentTurnOpen: boolean;
    projectLocked: boolean;
}>;
