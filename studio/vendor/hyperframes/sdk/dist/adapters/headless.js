/** Null PreviewAdapter for headless use (agents, CI, server-side rendering). */
class HeadlessPreviewAdapter {
    elementAtPoint(_x, _y, _opts) {
        return null;
    }
    /**
     * Never provably empty: an adapter with no surface cannot establish that a point is
     * free of ink, and claiming otherwise would tell a host it is safe to click through a
     * composition nobody can see.
     */
    isProvablyEmptyAt(_x, _y, _opts) {
        return false;
    }
    applyDraft(_id, _props) { }
    commitPreview() { }
    cancelPreview() { }
    select(_ids, _opts) { }
    on(_event, _handler) {
        return () => { };
    }
    attachSync(_comp) {
        return () => { };
    }
}
export function createHeadlessAdapter() {
    return new HeadlessPreviewAdapter();
}
