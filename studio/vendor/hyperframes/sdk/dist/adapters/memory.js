class MemoryAdapter {
    store = new Map();
    history = new Map();
    errorListeners = [];
    versionCounter = 0;
    faultMessage = null;
    async read(path) {
        return this.store.get(path);
    }
    async write(path, content) {
        if (this.faultMessage !== null) {
            const msg = this.faultMessage;
            this.faultMessage = null;
            this.errorListeners.forEach((l) => l({ error: { message: msg } }));
            return;
        }
        this.store.set(path, content);
        const hist = this.history.get(path) ?? [];
        const entry = {
            key: `v${++this.versionCounter}`,
            content,
        };
        hist.unshift(entry);
        this.history.set(path, hist);
    }
    async flush() {
        // Memory adapter writes are synchronous — nothing to drain.
    }
    async listVersions(path) {
        return [...(this.history.get(path) ?? [])];
    }
    async loadFrom(path, versionKey) {
        const hist = this.history.get(path) ?? [];
        return hist.find((v) => v.key === versionKey)?.content;
    }
    async listFiles() {
        return [...this.store.keys()];
    }
    on(event, handler) {
        if (event !== "persist:error")
            return () => { };
        this.errorListeners.push(handler);
        return () => {
            const idx = this.errorListeners.indexOf(handler);
            if (idx !== -1)
                this.errorListeners.splice(idx, 1);
        };
    }
    /** Test helper — next write fires persist:error instead of committing */
    injectFault(message) {
        this.faultMessage = message;
    }
}
export function createMemoryAdapter() {
    return new MemoryAdapter();
}
