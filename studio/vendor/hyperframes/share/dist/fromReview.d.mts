/** @typedef {{ read: (dir: string) => Promise<"yes" | "no" | null>,
 *   published: (dir: string, since: number) => Promise<void>, now: () => number }} FromReview */
/** @param {FromReview} host @param {string} dir */
export function readFromReview(host: FromReview, dir: string): Promise<{
    value?: "yes" | "no" | undefined;
    since: number;
}>;
/** Clear activity through the start of the successful share, keeping anything recorded later.
 * @param {FromReview | null} host @param {string} dir @param {number | undefined} since */
export function sharedFromReview(host: FromReview | null, dir: string, since: number | undefined): Promise<void>;
export type FromReview = {
    read: (dir: string) => Promise<"yes" | "no" | null>;
    published: (dir: string, since: number) => Promise<void>;
    now: () => number;
};
