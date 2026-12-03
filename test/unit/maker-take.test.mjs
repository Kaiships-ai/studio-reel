import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { makerArgs, runMaker, readLedger, spentOf, MAKER_USD, FILM_MAKER_USD } from '../../styles/stick-man/tools/run/maker.mjs';
import { tmp, fakeClaude, open, importIt, kitRepo, CAPE, GOOD, make, sh } from './maker-fixture.mjs';

test('every maker call carries its dollar cap, and a film starts no maker once one more could pass its cap (control: under the cap they run)', async () => {
  const A = makerArgs('/make-prop x'); assert.equal(A[A.indexOf('--max-budget-usd') + 1], String(MAKER_USD)); assert.ok(!A.includes('bypassPermissions'));
  const film = tmp('film-'), F = fakeClaude('ok', 2.5), go = brief => runMaker({ film, brief, cap: 1, claude: F.bin, root: tmp('root-'), jail: open });
  let n = 0;
  while (n < 10 && !(await go(`/make-prop p${n}`)).fault) n++;
  const spent = spentOf(readLedger(film));
  assert.ok(n >= 1, 'control: the first makes ran');
  assert.equal(F.calls().length, n, 'the stopped make never started');
  assert.ok(spent <= FILM_MAKER_USD && spent + MAKER_USD > FILM_MAKER_USD, `stops at $${spent}`);
  assert.match((await go('/make-prop last')).fault, new RegExp(`spent \\$${spent} of its \\$${FILM_MAKER_USD} cap`));
});

test('a failed make is not paid for again until its brief or key file changes (control: a changed spec sheet pays again)', async () => {
  const film = tmp('film-'), spec = path.join(film, 'spec.json'), F = fakeClaude('exit1'); fs.writeFileSync(spec, '{"h":1}');
  const go = () => runMaker({ film, brief: '/make-prop bulls/cape', keyFile: spec, cap: 1, who: 'the prop maker', claude: F.bin, root: tmp('root-'), jail: open });
  assert.match((await go()).fault, /the prop maker ended with exit 1: rate limited/);
  assert.match((await go()).fault, /made before from this brief and key file and failed \(the prop maker ended with exit 1/);
  assert.equal(F.calls().length, 1);
  fs.writeFileSync(spec, '{"h":2}'); await go(); assert.equal(F.calls().length, 2, 'control');
  assert.deepEqual(readLedger(film).map(r => r.state), ['started', 'failed', 'started', 'failed']);
});

test('a machine with no sandbox starts no maker', async () => {
  const F = fakeClaude(); assert.match((await runMaker({ film: tmp('film-'), brief: 'x', cap: 1, claude: F.bin, root: tmp('root-'), jail: null })).fault, /only inside its macOS sandbox/);
  assert.equal(F.calls().length, 0);
});

test('the maker works in a scratch copy and the run takes back only its own file and what it added to the shared files (control: the made prop lands)', async () => {
  const K = kitRepo(), before = K.bytes(), want = GOOD(K);
  let saw = null;
  const M = await make(K, want, { check: () => { saw = K.bytes(); return null; } });
  assert.equal(M.fault, null); assert.deepEqual(M.took.sort(), [K.own, K.index, K.built].map(K.rel).sort());
  for (const f of [K.own, K.index, K.built]) assert.equal(fs.readFileSync(f, 'utf8'), want[f], K.rel(f));
  assert.equal(saw[K.rel(K.own)], CAPE, 'check imports the taken bytes'); assert.equal(K.bytes()['README.md'], before['README.md']);
});

test('what the run never takes back: a package.json remapping #kit to node (review 3 B1), another file in the kit, a shared line dropped, a node import, a link; and a failed check puts the kit back (control: imported in place, B1 runs its code)', async () => {
  const K = kitRepo(), before = K.bytes(), marker = path.join(tmp('b1-'), 'ran'), pkg = path.join(K.g, 'package.json');
  const b1 = { [pkg]: '{"type":"module","imports":{"#kit/fs.js":"fs"}}', [K.index]: `import { writeFileSync } from '#kit/fs.js'; writeFileSync(${JSON.stringify(marker)}, 'x');\nexport const BULLS = {\n  'bulls/gate': { size: [1, 1, 1] },\n};\n` };
  const cases = [
    ['B1', b1, /wrote outside what it may hand back, nothing taken: styles\/stick-man\/kit\/props\/bulls\/package\.json/],
    ['another kit file', { ...GOOD(K), [path.join(K.g, 'helper.js')]: 'export const h = 1;\n' }, /wrote outside what it may hand back.*bulls\/helper\.js/],
    ['a shared line dropped', { ...GOOD(K), [K.index]: 'export const BULLS = {};\n' }, /bulls\/index\.js: drops or changes a line it had/],
    ['a node import in its own file', { [K.own]: "import fs from 'node:fs';\n" }, /bulls\/cape\.js: imports node:fs/],
  ];
  for (const [what, files, fault] of cases) {
    let checked = 0; const M = await make(K, files, { check: () => { checked++; return null; } });
    assert.match(M.fault, fault, what); assert.equal(checked, 0, `${what}: check never ran`); assert.deepEqual(M.took, []);
    assert.deepEqual(K.bytes(), before, `${what}: the checkout is as it was`);
  }
  const link = await make(K, {}, { claude: fakeClaude('ok', 0.1, `ln -s /etc/hosts ${sh(K.rel(K.own))}`).bin });
  assert.match(link.fault, /bulls\/cape\.js: not a regular \.js file/); assert.deepEqual(K.bytes(), before, 'a link');
  const failed = await make(K, GOOD(K), { check: () => 'not in the kit catalog' });
  assert.equal(failed.fault, 'not in the kit catalog'); assert.deepEqual(K.bytes(), before, 'a failed check puts the kit back');
  assert.ok(!fs.existsSync(marker), 'B1 never ran');
  const inPlace = tmp('b1-in-place-'); for (const [f, src] of Object.entries(b1)) fs.writeFileSync(path.join(inPlace, path.basename(f)), src);
  importIt(path.join(inPlace, 'index.js')); assert.ok(fs.existsSync(marker), 'control: written in place and imported, B1 runs');
});

test('a reply with no reported cost counts MAKER_USD (control: a reported cost counts what it says)', async () => {
  const film = tmp('film-'), go = F => runMaker({ film, brief: `/make-prop ${Math.random()}`, cap: 1, claude: F.bin, root: tmp('root-'), jail: open });
  assert.equal((await go(fakeClaude('nocost'))).usd, MAKER_USD);
  assert.equal((await go(fakeClaude('ok', 0.25))).usd, 0.25, 'control');
  assert.deepEqual(readLedger(film).filter(r => r.state !== 'started').map(r => r.usd), [MAKER_USD, 0.25]);
});
