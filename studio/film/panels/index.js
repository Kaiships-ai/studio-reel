// The film studio's tabs. Loaded by the browser at runtime (import('/film/panels/index.js')): editing a panel needs no rebuild.
// Each lane adds one import and one entry: { id, title, mount(el, host) => dispose }. Host API: studio/vendor/hyperframes/README.md.
export const panels = [];
