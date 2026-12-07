import * as tokens from "./selectorIdTokens.js";
export const SVG_REFERENCE_ALIASES_ATTR = "data-hf-svg-reference-aliases";
const lower = (text) => text.replace(/[A-Z]/g, (char) => char.toLowerCase());
const namespacedKey = (localName, uri) => JSON.stringify([lower(localName), uri]);
// A scope's alias list is read once and then only passed around, so its index is built once per list.
const aliasIndexes = new WeakMap();
function addTo(map, key, alias) {
    let entry = map.get(key);
    if (!entry)
        map.set(key, (entry = { all: [], lookups: new Map() }));
    entry.all.push(alias);
}
function indexByAttribute(index, alias) {
    const { namespaceURI } = alias;
    if (namespaceURI === null)
        addTo(index.unprefixed, lower(alias.name), alias);
    addTo(index.anyNamespace, lower(alias.localName), alias);
    addTo(index.inNamespace, namespacedKey(alias.localName, namespaceURI), alias);
}
function aliasIndex(references) {
    let index = aliasIndexes.get(references);
    if (index)
        return index;
    index = {
        everyRecordedId: new Set(),
        renamedIdAlternatives: new Map(),
        unprefixed: new Map(),
        anyNamespace: new Map(),
        inNamespace: new Map(),
    };
    const ids = new Map();
    // Every element that references one symbol records the same alias; one copy is enough.
    const seen = new Set();
    for (const alias of references) {
        if (alias.name === "id")
            index.everyRecordedId.add(alias.before);
        if (alias.before === alias.after)
            continue;
        const key = JSON.stringify([
            alias.name,
            alias.localName,
            alias.namespaceURI,
            alias.before,
            alias.after,
        ]);
        if (seen.has(key))
            continue;
        seen.add(key);
        indexByAttribute(index, alias);
        if (alias.name !== "id")
            continue;
        let targets = ids.get(alias.before);
        if (!targets)
            ids.set(alias.before, (targets = new Set([`#${tokens.escapeCssIdentifier(alias.before)}`])));
        targets.add(`#${tokens.escapeCssIdentifier(alias.after)}`);
    }
    for (const [id, targets] of ids)
        index.renamedIdAlternatives.set(id, `:is(${[...targets].join(", ")})`);
    aliasIndexes.set(references, index);
    return index;
}
export function recordedSvgIds(references) {
    return aliasIndex(references).everyRecordedId;
}
const same = (text) => text;
const reversed = (text) => text.split("").reverse().join("");
const whitespace = /[ \t\r\n\f]+/;
function sortedKeys(entry, id, key) {
    let keys = entry.lookups.get(id);
    if (keys)
        return keys;
    const order = entry.all.map((alias, at) => [key(alias.before), at]);
    order.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    keys = { keys: order.map(([text]) => text), at: order.map(([, at]) => at) };
    entry.lookups.set(id, keys);
    return keys;
}
function keysFrom({ keys, at }, prefix, exact = false) {
    let low = 0;
    for (let high = keys.length; low < high;) {
        const mid = (low + high) >>> 1;
        if (keys[mid] < prefix)
            low = mid + 1;
        else
            high = mid;
    }
    const found = [];
    for (let i = low; i < keys.length && (exact ? keys[i] === prefix : keys[i].startsWith(prefix)); i++)
        found.push(at[i]);
    return found;
}
function withToken(entry, id, fold, token) {
    let tokens = entry.lookups.get(id);
    if (!tokens) {
        tokens = new Map();
        for (const [at, alias] of entry.all.entries())
            for (const each of new Set(fold(alias.before).split(whitespace))) {
                const list = tokens.get(each);
                if (list)
                    list.push(at);
                else
                    tokens.set(each, [at]);
            }
        entry.lookups.set(id, tokens);
    }
    return tokens.get(token) ?? [];
}
const starts = ({ entry, fold, id }) => sortedKeys(entry, id("^="), fold);
// Each lookup but `*=` costs only its matches, which are charged as alternatives; `*=` charges its scan.
const lookups = {
    "=": (lookup) => keysFrom(starts(lookup), lookup.value, true),
    "^=": (lookup) => keysFrom(starts(lookup), lookup.value),
    "$=": ({ entry, value, fold, id }) => keysFrom(sortedKeys(entry, id("$="), (text) => reversed(fold(text))), reversed(value)),
    "|=": (lookup) => [
        ...keysFrom(starts(lookup), lookup.value, true),
        ...keysFrom(starts(lookup), `${lookup.value}-`),
    ],
    "~=": ({ entry, value, fold, id }) => withToken(entry, id("~="), fold, value),
    "*=": ({ entry, value, fold, chargeScan }) => entry.all.flatMap((alias, at) => {
        chargeScan?.(alias.before.length);
        return fold(alias.before).includes(value) ? [at] : [];
    }),
};
function positionsFor(entry, { operator, value, flag }, chargeScan) {
    if (!value && operator !== "=" && operator !== "|=")
        return [];
    const folds = flag?.toLowerCase() === "i";
    const fold = folds ? lower : same;
    const id = (lookup) => (folds ? `${lookup} i` : lookup);
    return lookups[operator]({ entry, value: fold(value), fold, id, chargeScan });
}
function entryFor(index, { name, namespace }, namespaces) {
    if (namespace.kind === "none")
        return index.unprefixed.get(lower(name));
    if (namespace.kind === "any")
        return index.anyNamespace.get(lower(name));
    const uri = namespaces.get(namespace.prefix);
    return uri === undefined ? undefined : index.inNamespace.get(namespacedKey(name, uri));
}
function aliasesFor(index, parsed, namespaces, chargeScan) {
    const entry = entryFor(index, parsed, namespaces);
    if (!entry)
        return [];
    return positionsFor(entry, parsed, chargeScan)
        .sort((a, b) => a - b)
        .map((at) => entry.all[at]);
}
/**
 * With `namespaces` (a live sheet's bindings) only prefixed attribute selectors are
 * rewritten; without it they stay as authored and everything else is rewritten.
 */
export function rewriteSvgSelectors(selector, ids, references, namespaces, charge, chargeScan) {
    const index = aliasIndex(references);
    const rewriteAttribute = (predicate) => {
        const parsed = tokens.parseAttributeSelector(predicate);
        if (!parsed || (parsed.namespace.kind === "named") !== (namespaces !== undefined)) {
            return predicate;
        }
        const { rawName, flag } = parsed;
        const alternatives = new Set([predicate]);
        for (const alias of aliasesFor(index, parsed, namespaces, chargeScan)) {
            const alternative = `[${rawName}="${tokens.escapeCssAttributeValue(alias.after)}"${flag ? ` ${flag}` : ""}]`;
            if (alternatives.has(alternative))
                continue;
            charge?.(alternative.length + (alternatives.size === 1 ? ":is(, )".length : ", ".length));
            alternatives.add(alternative);
        }
        return alternatives.size === 1 ? predicate : `:is(${[...alternatives].join(", ")})`;
    };
    if (namespaces)
        return tokens.replaceSelectorAttributeTokens(selector, rewriteAttribute);
    const replacements = new Map(ids.map(({ id, replacement }) => [id, replacement]));
    const namedIds = tokens
        .selectorIdTokens(selector)
        .filter((id) => replacements.has(id) || index.renamedIdAlternatives.has(id));
    const rewrittenIds = tokens.replaceSelectorIdTokens(selector, namedIds, (id, token) => {
        const replacement = replacements.get(id) ?? index.renamedIdAlternatives.get(id);
        charge?.(replacement.length - token.length);
        return replacement;
    });
    return tokens.replaceSelectorAttributeTokens(rewrittenIds, rewriteAttribute);
}
export function dropAuthoredSvgReferenceAliases(root) {
    let dropped = false;
    const pending = [root];
    for (let node = pending.pop(); node; node = pending.pop()) {
        for (const el of Array.from(node.children)) {
            if (el.hasAttribute(SVG_REFERENCE_ALIASES_ATTR)) {
                el.removeAttribute(SVG_REFERENCE_ALIASES_ATTR);
                dropped = true;
            }
            const html = el.localName === "template" && !el.firstElementChild && "content" in el;
            pending.push(html ? el.content : el);
        }
    }
    return dropped;
}
/** Metadata records actual writes; selectors still match current native attribute values. */
export function readSvgReferenceAliases(root, attribute, includeDescendants = true) {
    const aliases = [];
    const nodes = includeDescendants ? [...root.querySelectorAll(`[${attribute}]`)] : [];
    const texts = nodes.map((node) => node.getAttribute(attribute));
    const own = root.getAttribute?.(attribute);
    if (own)
        texts.unshift(own);
    for (const text of texts) {
        let value;
        try {
            value = JSON.parse(text);
        }
        catch {
            continue; // authored HTML can carry this attribute; a bad value must not stop boot
        }
        if (!Array.isArray(value))
            continue;
        const entries = value;
        for (const entry of entries) {
            if (!isSvgReferenceAlias(entry))
                continue;
            const { name, localName, namespaceURI, before, after } = entry;
            aliases.push({ name, localName, namespaceURI, before, after });
        }
    }
    return aliases;
}
function isSvgReferenceAlias(entry) {
    if (!entry || typeof entry !== "object")
        return false;
    const { name, localName, namespaceURI, before, after } = entry;
    return (typeof name === "string" &&
        typeof localName === "string" &&
        (namespaceURI === null || typeof namespaceURI === "string") &&
        typeof before === "string" &&
        typeof after === "string");
}
function installSvgSelectorAliases(win) {
    let ids = [];
    let references = [];
    let installed = false;
    let validateSyntax;
    const ruleSelectors = new WeakMap();
    const repairRules = (rules, namespaces) => {
        for (const rule of rules) {
            if ("selectorText" in rule) {
                const styleRule = rule;
                const record = ruleSelectors.get(styleRule);
                const current = styleRule.selectorText;
                const authored = record?.applied === current ? record.authored : current;
                const next = rewriteSvgSelectors(authored, [], references, namespaces);
                if (next !== current)
                    styleRule.selectorText = next;
                if (next === authored)
                    ruleSelectors.delete(styleRule);
                else
                    ruleSelectors.set(styleRule, { authored, applied: styleRule.selectorText });
            }
            if ("cssRules" in rule)
                repairRules(rule.cssRules, namespaces);
        }
    };
    // Only the browser knows which @namespace rules a sheet kept, so prefixed attribute
    // selectors are repaired in the live CSSOM; compiled CSS text leaves them as authored.
    const repairNamespacedSelectors = () => {
        if (!references.length)
            return;
        for (const sheet of win.document.styleSheets) {
            let rules;
            try {
                rules = sheet.cssRules;
            }
            catch {
                continue; // cross-origin sheets are unreadable by design
            }
            const namespaces = new Map();
            for (const rule of rules) {
                if (!("namespaceURI" in rule))
                    continue;
                const { prefix, namespaceURI } = rule;
                if (prefix)
                    namespaces.set(prefix, namespaceURI || null);
            }
            if (namespaces.size)
                repairRules(rules, namespaces);
        }
    };
    const aliases = {
        rewrite: (selector, additional = []) => {
            if (typeof selector !== "string" || (!selector.includes("#") && !selector.includes("[")))
                return selector;
            const rewritten = rewriteSvgSelectors(selector, additional.length ? [...additional, ...ids] : ids, references);
            if (rewritten !== selector) {
                if (!validateSyntax) {
                    const syntaxProbe = win.document.createElement("div");
                    validateSyntax = syntaxProbe.matches.bind(syntaxProbe);
                }
                validateSyntax(selector);
            }
            return rewritten;
        },
        refresh() {
            references = readSvgReferenceAliases(win.document, SVG_REFERENCE_ALIASES_ATTR).filter((alias) => alias.before !== alias.after);
            const recordedIds = new Set(references.filter((alias) => alias.name === "id").map((alias) => alias.before));
            const seen = new Set();
            ids = [];
            for (const node of win.document.querySelectorAll("[data-hf-authored-id][id]")) {
                const authored = node.getAttribute("data-hf-authored-id");
                if (!authored || authored === node.id || seen.has(authored) || recordedIds.has(authored))
                    continue;
                seen.add(authored);
                const value = tokens.escapeCssAttributeValue(authored);
                ids.push({
                    id: authored,
                    replacement: `:is(#${tokens.escapeCssIdentifier(authored)}, [data-hf-authored-id="${value}"])`,
                });
            }
            repairNamespacedSelectors();
            if (installed || (!ids.length && !references.length))
                return;
            const proto = win.Element.prototype;
            proto.querySelector = new Proxy(proto.querySelector, {
                apply(target, thisArg, args) {
                    return Reflect.apply(target, thisArg, [aliases.rewrite(args[0])]);
                },
            });
            proto.querySelectorAll = new Proxy(proto.querySelectorAll, {
                apply(target, thisArg, args) {
                    return Reflect.apply(target, thisArg, [aliases.rewrite(args[0])]);
                },
            });
            installed = true;
        },
    };
    win.__hfSvgSelectorAliases = aliases;
    aliases.refresh();
}
export function refreshSvgSelectorAliases() {
    const win = window;
    if (win.__hfSvgSelectorAliases)
        win.__hfSvgSelectorAliases.refresh();
    else
        installSvgSelectorAliases(win);
}
/** Compiled scene scripts install once; refreshes stay with the runtime's lifecycle. */
export function ensureSvgSelectorAliases() {
    const win = window;
    if (!win.__hfSvgSelectorAliases)
        installSvgSelectorAliases(win);
}
