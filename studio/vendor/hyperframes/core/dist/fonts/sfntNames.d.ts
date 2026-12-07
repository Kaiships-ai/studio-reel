/** One face of a font file: where it starts and the family names written inside it. */
export interface SfntFace {
    offset: number;
    families: string[];
    weight: string;
    style: "normal" | "italic";
}
/** Every face of a font file, with the family names inside it; a collection (.ttc) yields one per member. */
export declare function readSfntFaces(path: string): SfntFace[];
/** One face of a font file as a standalone font, which a browser can load; a collection cannot be loaded whole. */
export declare function extractSfntFace(path: string, faceOffset: number): {
    bytes: Buffer;
    format: "ttf" | "otf";
};
