import type { EditingElementHandle } from "../editingElement.js";
type Member = {
    handle: EditingElementHandle;
    group: string | null;
};
type GroupElement = {
    id: string;
    label: string | null;
    present: boolean;
};
export type AssignAudioGroupParams = {
    members: Member[];
    element: GroupElement | null;
};
export declare function parseAssignAudioGroup(params: unknown): AssignAudioGroupParams | null;
/** `previous` is each member's group before this write, null for none or a member that is gone. */
export declare function assignAudioGroup({ members, element }: AssignAudioGroupParams, elementForHandle: (handle: EditingElementHandle) => Element | null): {
    previous: Array<string | null>;
    changed: boolean;
};
export {};
