// The contract the lanes code against. Entry: { id, title, zone?: 'left' | 'right' (default right), mount(el, host) => dispose }.
// host (all frames are film frames; fps comes from the composition):
//   readFile(path) -> text                      edit(label, { path: before => after }, { coalesceKey }) = the one undoable write
//   onFilesRestored(cb(paths)) -> off           reloadPreview(), toast(message, tone), projectId
//   frame() -> number                           current frame
//   seek(frame)                                 through HF's player store: HF's playhead and timeline move too
//   onFrame(cb(frame)) -> off                   frame changed (playing, scrubbing, seek)
//   selection() -> { id, domId, label, start, duration, track, data } | null     data = the element's data-* attributes
//   onSelect(cb(selection|null)) -> off         HF's selected element changed
//   preview() -> Window | null                  the preview frame's window (window.__film = { fps, want, drawn, ... })
//   onPointer(cb({ type: 'down'|'move'|'up', x, y, shift }) => true?) -> off   pointer on the canvas in film pixels (1080x1920 space);
//                                               return true to claim the event (HF's own selection does not see it)
// This panel page has no importmap: a panel that needs kit modules imports them inside the preview,
//   const kit = await host.preview().eval('import("/kit/<file>.js")')   (bare specifiers resolve there).
export const panels = [];
