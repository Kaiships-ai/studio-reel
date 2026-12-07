// ─── Origin model (F4) ────────────────────────────────────────────────────────
/**
 * Reserved origin tag for applyPatches().
 * Host listeners MUST skip this origin to prevent undo loops:
 *   comp.on('patch', ({ origin }) => { if (origin === ORIGIN_APPLY_PATCHES) return; ... })
 *
 * A namespaced string (not a unique symbol) so the sentinel survives realm
 * boundaries — postMessage, structured clone, JSON — which T3 embedded hosts
 * may forward patch events across. The namespace prefix keeps collision risk
 * with host-chosen origins negligible.
 */
export const ORIGIN_APPLY_PATCHES = "@hyperframes/sdk:applyPatches";
/** Default origin when none specified — UI-driven dispatch. */
export const ORIGIN_LOCAL = "local";
