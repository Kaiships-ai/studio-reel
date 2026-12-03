// Preloaded (node --import) into every process that imports code a maker wrote (maker.mjs HARDENED): no function reaches
// the Function constructor through .constructor, so a property name a module builds at run time gets no code from a string.
for (const f of [function () {}, async function () {}, function* () {}, async function* () {}])
  Object.defineProperty(Object.getPrototypeOf(f), 'constructor', { value: undefined, writable: false, configurable: false });
