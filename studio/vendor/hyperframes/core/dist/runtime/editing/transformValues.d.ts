/** The element's own inline translate (a Studio manual offset is one) moved by `dx dy`, not replaced. */
export declare function translateBy(own: string, dx: number, dy: number): string;
/** The element's own scale (inline, else its stylesheet's) grown by `k`, not replaced. */
export declare function scaleBy(own: string, k: number): string;
/** The element's own rotate (inline, else its stylesheet's) turned `deg` further; a rotate about an axis is kept. */
export declare function rotateBy(own: string, deg: number): string;
