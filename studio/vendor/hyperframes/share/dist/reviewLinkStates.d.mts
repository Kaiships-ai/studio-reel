/** @param {import("./types/reviewWire.js").ShareDTO} share @returns {LinkStateRead} */
export function linkStateOf(share: import("./types/reviewWire.js").ShareDTO): LinkStateRead;
/** Each project's link, read a few at a time; a read that fails leaves that project out, so its row shows no state.
 * @param {{ client: { share: (id: string) => Promise<import("./types/reviewWire.js").ShareDTO> },
 *   projectIds: string[] }} request
 * @returns {Promise<Record<string, LinkStateRead>>} */
export function reviewLinkStates({ client, projectIds }: {
    client: {
        share: (id: string) => Promise<import("./types/reviewWire.js").ShareDTO>;
    };
    projectIds: string[];
}): Promise<Record<string, LinkStateRead>>;
export type LinkState = "on" | "off" | "paused" | "taken-down";
export type LinkStateRead = {
    state: LinkState;
    access: import("./types/share.js").AccessMode;
    pausedFor?: "report" | "plan";
};
