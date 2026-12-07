export interface Combo {
    mod: boolean;
    meta: boolean;
    ctrl: boolean;
    shift: boolean;
    alt: boolean;
    key: string;
    named: boolean;
}
/** "mod+shift+z", "Space", "b": mod is Cmd or Ctrl; Ctrl+Alt is refused because Windows sends AltGr as Ctrl+Alt. */
export declare function parseCombo(text: string): Combo | null;
/** The one string a combo is stored and compared as. */
export declare function comboText(c: Combo): string;
export type ComboEvent = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey"> & {
    code?: string;
};
export declare function matchCombo(e: ComboEvent, c: Combo): boolean;
export declare const isMacPlatform: () => boolean;
type Modifiers = Partial<Pick<Combo, "mod" | "meta" | "ctrl" | "alt" | "shift">>;
export declare function formatModifiers(m: Modifiers): string;
export declare function formatCombo(c: Combo): string;
/** Two combos clash when one press could satisfy both; Cmd and Ctrl both count as mod. */
export declare const comboClashKey: (c: Combo) => string;
export {};
