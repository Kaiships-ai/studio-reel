/**
 * @typedef {{ id: string, domId: string, label: string, start: number, duration: number, track: number, data: Record<string, string> }} FilmSelection
 * @typedef {{ type: 'down' | 'move' | 'up', x: number, y: number, shift: boolean }} FilmPointer
 * @typedef {object} PanelHost
 * @property {(path: string) => Promise<string>} readFile
 * @property {(label: string, edits: Record<string, (before: string) => string>, opts?: { coalesceKey?: string }) => Promise<void>} edit
 * @property {(cb: (paths: string[]) => void) => () => void} onFilesRestored
 * @property {() => void} reloadPreview
 * @property {(message: string, tone?: string) => void} toast
 * @property {string} projectId
 * @property {() => number} frame
 * @property {(frame: number) => void} seek
 * @property {(cb: (frame: number) => void) => () => void} onFrame
 * @property {() => FilmSelection | null} selection
 * @property {(cb: (selection: FilmSelection | null) => void) => () => void} onSelect
 * @property {() => Window | null} preview
 * @property {(cb: () => void) => () => void} onPreviewReady
 * @property {(cb: (event: FilmPointer) => boolean | void) => () => void} onPointer
 * @typedef {{ id: string, title: string, zone?: 'left' | 'right', mount: (el: HTMLElement, host: PanelHost) => () => void }} PanelEntry
 */

/** @type {PanelEntry[]} */
export const panels = [];
