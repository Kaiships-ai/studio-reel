export declare const MAX_GROUP_VALUE = 200000;
export type SetAudioGroupAttributeParams = {
    id: string;
    attr: string;
    value: string | null;
};
export declare const isGroupId: (value: unknown) => value is string;
export declare function parseSetAudioGroupAttribute(params: unknown): SetAudioGroupAttributeParams | null;
/** The group element `id` names; null when that id is not an `<hf-audio-group>`. */
export declare function audioGroupElement(id: string): Element | null;
export declare function setAudioGroupAttribute({ id, attr, value }: SetAudioGroupAttributeParams): {
    applied: boolean;
};
