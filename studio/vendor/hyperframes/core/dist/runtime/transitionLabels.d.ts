export declare const TRANSITION_LABEL_PREFIX = "hf:transition:";
export declare function transitionLabelsForDocument(doc: Document, timelines: Readonly<Record<string, object | undefined>> | undefined): ReadonlyMap<Element, string>;
