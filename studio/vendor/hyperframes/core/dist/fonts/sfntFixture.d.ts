/** Points the locator's per-user font folder, on every platform, at an empty folder and returns it. */
export declare function fixtureFontDir(): string;
interface FaceSpec {
    families: string[];
    weight?: number;
    italic?: boolean;
    flavor?: "ttf" | "otf";
}
export declare function makeSfnt(spec: FaceSpec): Buffer;
export declare function makeTtc(specs: FaceSpec[]): {
    file: Buffer;
    offsets: number[];
};
export {};
