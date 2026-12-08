import type { HfId } from "../types.js";
/** Link partners of `ids` that are not themselves in `ids`. */
export declare function linkedPartnerIds(document: Document, ids: readonly HfId[]): HfId[];
/** `ids` leaving their link groups: themselves, plus any partner left alone. */
export declare function idsToUnlink(document: Document, ids: readonly HfId[]): HfId[];
