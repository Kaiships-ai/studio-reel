/** A video file's facts as ffprobe reports them, as far as its shown size needs. */
export interface MediaDisplayFacts {
    width: number;
    height: number;
    sampleAspectRatio?: number;
    rotation?: number;
}
/** The size a browser lays a video file out at: narrow pixels make it taller, wide ones wider, then it turns. */
export declare function naturalVideoSize(facts: MediaDisplayFacts): {
    width: number;
    height: number;
};
export declare function parseSampleAspectRatio(value: string | undefined): number | undefined;
/** The turn ffprobe reports for a stream, from its display matrix or its older `rotate` tag. */
export declare function streamRotation(stream: {
    side_data_list?: {
        rotation?: number | string;
    }[];
    tags?: Record<string, string | undefined>;
}): number | undefined;
