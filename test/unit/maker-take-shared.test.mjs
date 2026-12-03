import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { make, realKit, sub, edit, ALIAS, NEWPROP, snapshot, CAPE } from './maker-fixture.mjs';

const oldGrows = (before, after) => { const A = after.split('\n'); let i = 0;
  for (const l of before.split('\n').filter(l => l.trim())) { while (i < A.length && !A[i].startsWith(l.trimEnd())) i++; if (i++ >= A.length) return false; }
  return true; };


test('a shared file gains only whole new lines and no entry the kit has changes: review 1 M2 appended duplicate, its \\r line end, a later assignment, a list row put first (control: the old check takes the first two; whole new lines land)', async () => {
  const K = realKit(), before = () => Object.fromEntries([K.index, K.built, K.sizes].map(f => [f, fs.readFileSync(f, 'utf8')])), was = before();
  const T = "  'bulls/tablecloth': { size: [1.4, 0.2, 1.47], make: make(tablecloth) },", W = "// the crown and bow (12 o'clock) at the back: the dial reads upright from the front";
  const cases = [
    ['an appended duplicate', { [K.index]: edit(K.index, T, `${T} 'bulls/tablecloth': { size: [9, 9, 9], make: make(tablecloth) },`) }, /bulls\/index\.js: drops or changes a line it had/, true],
    ['a \\r line end', { [K.sizes]: edit(K.sizes, W, `${W}\r  'freeze/pocket-watch': ['card'],`) }, /sizes\.js: names 'freeze\/pocket-watch' again/, true],
    ['a new line naming it again', { [K.index]: edit(K.index, T, `${T}\n  'bulls/tablecloth': { size: [1.4, 0.2, 1.47], make: make(capote) },`) }, /bulls\/index\.js: names 'bulls\/tablecloth' again/],
    ['a later assignment through another name', { [K.index]: `${was[K.index]}${ALIAS}b[k].size[0] = 9;\n` }, /changed an entry the kit has, nothing taken: .*bulls\/index\.js BULLS\['bulls\/tablecloth'\] changed/],
    ['a list row put first', { [K.sizes]: edit(K.sizes, 'export const PROP_HEIGHT = [\n', "export const PROP_HEIGHT = [\n  ['anything', /^bulls\\//, [0, 9]],\n") }, /sizes\.js PROP_HEIGHT changed a row it had/],
  ];
  for (const [what, files, fault, old] of cases) {
    if (old) for (const [f, src] of Object.entries(files)) assert.ok(oldGrows(was[f], src), `control: the old check takes ${what}`);
    let checked = 0; const M = await make(K, files, { check: () => { checked++; return null; } });
    assert.match(M.fault || '', fault, what); assert.equal(checked, 0, `${what}: check never ran`); assert.deepEqual(M.took, [], what);
    assert.deepEqual(before(), was, `${what}: the checkout is as it was`);
  }
  const good = { [K.own]: CAPE, [K.index]: sub(edit(K.index, T, `${T}\n  'bulls/cape': { size: [1, 0.2, 1.1], make: make(cape) },`), "import { muleta } from './muleta.js';", "import { muleta } from './muleta.js';\nimport { cape } from './cape.js';"),
    [K.sizes]: sub(edit(K.sizes, W, `${W}\n  'bulls/cape': ['card'],`), '[3.2, 5]],\n];', "[3.2, 5]],\n  ['a cape', /^bulls\\/cape$/, [1, 1.2]],\n];") };
  const M = await make(K, good, { check: () => null });
  assert.equal(M.fault, null, 'control: whole new lines land'); assert.deepEqual(M.took.sort(), [K.own, K.index, K.sizes].map(K.rel).sort());
});

test('a maker\'s own file never changes a shared object it imports (review 2 m4): written by its own name, through another name, or a global (control: the same file without the write lands)', { timeout: 60000 }, async () => {
  const K = realKit(), was = snapshot(K), own = body => ({ ...NEWPROP(K), [K.own]: `import { INK } from '../craft/index.js';\n${body}export const cape = g => g.children.push(['cape', INK.c]);\n` });
  const cases = [
    ['its own name', 'INK.c = 2;\n', /bulls\/cape\.js: writes INK\.c \(a shared object/],
    ['another name', 'const ink = INK;\nink.c = 2;\n', /changed an entry the kit has, nothing taken: bulls\/tablecloth builds something else now; bulls\/capote builds something else now/],
    ['a global', 'Math.random = () => 0;\n', /bulls\/cape\.js: writes Math\.random/],
  ];
  for (const [what, body, fault] of cases) {
    const M = await make(K, own(body), { check: () => null });
    assert.match(M.fault || '', fault, what); assert.deepEqual(M.took, [], what); assert.deepEqual(snapshot(K), was, `${what}: the checkout is as it was`);
  }
  const M = await make(K, own(''), { check: () => null });
  assert.equal(M.fault, null, 'control'); assert.deepEqual(M.took.sort(), [K.own, K.index].map(K.rel).sort());
});
