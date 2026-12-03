import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { make, realKit, ALIAS, NEWPROP, snapshot, ROOT, clean, tmp } from './maker-fixture.mjs';

const oldNamesAgain = async (prior, after, names) => {
  const [{ parse }, { full }] = await Promise.all([import('acorn'), import('acorn-walk')]);
  const count = src => { const C = new Map(); full(parse(src, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
    const k = n.type === 'Property' && !n.computed && (n.key.type === 'Identifier' ? n.key.name : n.key.value); if (names.has(k)) C.set(k, (C.get(k) || 0) + 1); }); return C; };
  const B = count(prior); return [...count(after)].filter(([k, n]) => n > (B.get(k) || 0)).map(([k]) => k);
};
const oldFingerprint = (K, index) => {
  const d = tmp('old-fp-'); fs.cpSync(path.dirname(K.g), d, { recursive: true }); fs.writeFileSync(path.join(d, 'bulls/index.js'), index);
  return execFileSync(process.execPath, ['--input-type=module', '-e', `const { BULLS } = await import(${JSON.stringify(path.join(d, 'bulls/index.js'))});
    process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(BULLS).map(([n, e]) => [n, Object.keys(e).map(k => k + String(e[k]))]))));`], { cwd: ROOT, env: clean(), encoding: 'utf8' });
};

test('a maker never changes what an accepted prop builds: the review 2 swap, a computed key, writes through another name, a getter that flips on the second build, a hidden key (control: the f0ada617 checks see none of them; a new prop still lands)', { timeout: 60000 }, async () => {
  const K = realKit(), was = snapshot(K), base = was[K.index], names = new Set(['bulls/tablecloth', 'bulls/capote', 'bulls/muleta']);
  const swap = `${base}BULLS['bulls/tablecloth'].make = make(capote);\n`;
  assert.deepEqual(await oldNamesAgain(base, swap, names), [], 'control: the old name count misses the swap');
  assert.equal(oldFingerprint(K, swap), oldFingerprint(K, base), 'control: the old String(fn) fingerprint is the same after the swap');
  const hidden = `${base}${ALIAS}Object.defineProperty(b[k], Symbol.for('y'), { value: 1 });\nObject.defineProperty(b[k], 'hidden', { value: 1 });\n`;
  assert.equal(oldFingerprint(K, hidden), oldFingerprint(K, base), 'control: the old fingerprint misses a symbol key and a hidden one');
  const cases = [
    ['the review 2 swap', swap, /bulls\/index\.js: names 'bulls\/tablecloth' again.*bulls\/index\.js: writes BULLS\['bulls\/tablecloth'\]\.make \(a shared object/],
    ['a computed key', `${base}BULLS['bulls/' + 'tablecloth'].make = make(capote);\n`, /bulls\/index\.js: writes BULLS\['bulls\/'\+'tablecloth'\]\.make/],
    ['Object.assign into an entry', `${base}Object.assign(BULLS[\`bulls/tablecloth\`], { make: make(capote) });\n`, /names 'bulls\/tablecloth' again.*writes BULLS\[`bulls\/tablecloth`\]/],
    ['the swap through another name', `${base}${ALIAS}b[k].make = make(capote);\n`, /changed an entry the kit has, nothing taken: bulls\/tablecloth builds something else now/],
    ['a getter that flips on the second build', `${base}${ALIAS}let n = 0;\nObject.defineProperty(b[k], 'make', { get: () => n++ ? make(capote) : make(tablecloth), enumerable: true });\n`,
      /BULLS\['bulls\/tablecloth'\] changed.*bulls\/tablecloth builds something else when built again/],
    ['a symbol key and a hidden key', hidden, /changed an entry the kit has, nothing taken: styles\/stick-man\/kit\/props\/bulls\/index\.js BULLS\['bulls\/tablecloth'\] changed/],
  ];
  for (const [what, index, fault] of cases) {
    let checked = 0; const M = await make(K, { [K.index]: index }, { check: () => { checked++; return null; } });
    assert.match(M.fault || '', fault, what); assert.equal(checked, 0, `${what}: check never ran`); assert.deepEqual(M.took, [], what);
    assert.deepEqual(snapshot(K), was, `${what}: the checkout is as it was`);
  }
  const M = await make(K, NEWPROP(K), { check: () => null });
  assert.equal(M.fault, null, 'control: a new prop added by its own line lands'); assert.deepEqual(M.took.sort(), [K.own, K.index].map(K.rel).sort());
});
