/**
 * Grade groups: one colour grade for a whole lane. An inert `<hf-color-group>`
 * holds the grade in `data-color-grading`; each `<video>`, `<img>` or `<canvas>`
 * joins with `data-color-group` naming the group's id. Membership is held by the
 * member, as with audio groups, so a camera cut into hundreds of clips is graded
 * by editing one attribute.
 */
export declare const HF_COLOR_GROUP_TAG = "hf-color-group";
export declare const HF_COLOR_GROUP_ATTR = "data-color-group";
type GroupLookupRoot = Pick<Document, "getElementById"> | null | undefined;
/**
 * The group a gradable element belongs to, or null. `data-color-group=""` is no
 * group. Tolerant of partial `Element` doubles, as `audioGroupOf` is.
 */
export declare function colorGroupOf(el: Element): string | null;
/**
 * The `<hf-color-group>` for an id, or null. Ids are unique only per
 * composition file, so a member's own composition is searched first, as audio
 * groups pair per composition; then the document. Tag-checked so an unrelated
 * element sharing the id is never read as a lane's grade.
 */
export declare function resolveColorGroupElement(root: GroupLookupRoot, groupId: string, member?: Element): Element | null;
/**
 * The grade that applies to `el`: its own `data-color-grading` when present,
 * else its group element's, else null. A group id with no element is ungrouped.
 */
export declare function effectiveColorGrading(el: Element, root: GroupLookupRoot): string | null;
/**
 * Make `<hf-color-group>` inert, once per document: an unknown custom element
 * still makes a box, and a grade must not shift authored layout. `contents`, so
 * anything nested inside one still renders; `!important` because an author rule
 * can outrank a bare type selector.
 */
export declare function ensureColorGroupInertStyle(doc: Document): void;
export {};
