let loading = null;
/** Every load() the runtime makes goes through here, so the sealed CORS handling can tell it from the composition's. */
export function runtimeLoad(media) {
    const outer = loading;
    loading = media;
    try {
        media.load();
    }
    finally {
        loading = outer;
    }
}
export const loadedByRuntime = (media) => loading === media;
