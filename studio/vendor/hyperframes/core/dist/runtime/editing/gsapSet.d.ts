import { type EditingElementHandle } from "../editingElement.js";
import type { EditingDraft } from "../editingPort.js";
export type GsapSetParams = {
    handle: EditingElementHandle;
    props: Record<string, number>;
    drafts?: EditingDraft[];
};
export declare function parseGsapSet(params: unknown): GsapSetParams | null;
export declare function gsapSet({ handle, props, drafts }: GsapSetParams): {
    applied: boolean;
};
