/** Definitive refusals are per-call data, not the project's mutable last-issue lookup.
 * @param {unknown} error */
export function rejectedGrantRequest(error: unknown): boolean;
/** An explicit wire protocol survives Electron's Error-only serialization and the browser bridge.
 * @param {string} reason @param {string} message */
export function grantRefusalMessage(reason: string, message: string): string;
/** @param {unknown} error */
export function decodeGrantRefusal(error: unknown): unknown;
