import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makerArgs, JAIL, runMaker, readLedger, spentOf, MAKER_USD, FILM_MAKER_USD } from '../../styles/stick-man/tools/run/maker.mjs';
import { tmp, repo, fakeClaude, open, importIt } from './maker-fixture.mjs';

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

test('a make killed before its end counts its full cap toward the film: a timed-out one and one whose runner was killed (control: a make that ended counts what it cost)', { timeout: 60000 }, async () => {
  const film = tmp('film-'), slow = fakeClaude('sleep');
  try {
    const M = await runMaker({ film, brief: '/make-prop slow', cap: 0.01, claude: slow.bin, root: tmp('root-'), jail: open });
    assert.match(M.fault, /not made within/); assert.equal(M.usd, MAKER_USD); assert.equal(spentOf(readLedger(film)), MAKER_USD);
  } finally { slow.stop(); }
  const film2 = tmp('film-'), slow2 = fakeClaude('sleep'), here = path.dirname(fileURLToPath(import.meta.url));
  const child = spawn(process.execPath, ['--input-type=module', '-e', `const M = await import(${JSON.stringify(path.join(here, '../../styles/stick-man/tools/run/maker.mjs'))});
    await M.runMaker({ film: ${JSON.stringify(film2)}, brief: '/make-prop killed', cap: 1, claude: ${JSON.stringify(slow2.bin)}, root: ${JSON.stringify(tmp('root-'))}, jail: a => a });`], { stdio: 'ignore' });
  try {
    for (let i = 0; i < 100 && !slow2.calls().length; i++) await new Promise(r => setTimeout(r, 100));
    child.kill('SIGKILL'); await new Promise(r => child.once('close', r));
    assert.deepEqual(readLedger(film2).map(r => r.state), ['started']);
    assert.equal(spentOf(readLedger(film2)), MAKER_USD, 'a started make with no end counts MAKER_USD');
  } finally { slow2.stop(); }
  const film3 = tmp('film-'); await runMaker({ film: film3, brief: '/make-prop ok', cap: 1, claude: fakeClaude('ok', 1).bin, root: tmp('root-'), jail: open });
  assert.equal(spentOf(readLedger(film3)), 1, 'control');
});

function kitRepo() {
  const { root } = repo(), K = path.join(root, 'styles/stick-man/kit/props'), g = path.join(K, 'bulls'), r = f => path.relative(root, f);
  fs.mkdirSync(g, { recursive: true });
  const index = path.join(g, 'index.js'), built = path.join(K, 'built.js'), own = path.join(g, 'cape.js');
  fs.writeFileSync(index, "export const BULLS = {\n  'bulls/gate': { size: [1, 1, 1] },\n};\n"); fs.writeFileSync(built, "import { BULLS } from './bulls/index.js';\nexport const BUILT = { ...BULLS };\n");
  fs.writeFileSync(path.join(root, 'README.md'), 'r\n');
  const bytes = () => Object.fromEntries(['README.md', r(index), r(built), r(own), r(path.join(g, 'package.json'))].map(f => [f, fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : null]));
  return { root, g, index, built, own, rel: r, bytes, take: { own: [own], grow: [index, built] } };
}
const sh = s => `'${s.replace(/'/g, `'\\''`)}'`;
const writes = (K, files) => Object.entries(files).map(([f, src]) => `mkdir -p "$(dirname ${sh(K.rel(f))})" && printf '%s' ${sh(src)} > ${sh(K.rel(f))}`).join('\n');
const CAPE = "export const cape = g => g;\n";
const GOOD = K => ({ [K.own]: CAPE, [K.index]: fs.readFileSync(K.index, 'utf8').replace('};', "  'bulls/cape': { size: [1, 0.2, 1.1] },\n};"), [K.built]: fs.readFileSync(K.built, 'utf8') + "import { cape } from './bulls/cape.js';\n" });
const make = (K, files, o = {}) => runMaker({ film: tmp('film-'), brief: `/make-prop ${Math.random()}`, cap: 1, claude: fakeClaude('ok', 0.1, writes(K, files)).bin, root: K.root, take: K.take, jail: open, ...o });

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

test('a process the maker starts in its own session (setsid) is dead before anything is taken, and the taken bytes are the scanned ones (review 3 B2; control: a group kill leaves it alive)', { timeout: 60000 }, async () => {
  const K = kitRepo(), d = tmp('b2-'), pid = path.join(d, 'pid'), late = path.join(d, 'late.cjs'), child = path.join(d, 'child.cjs');
  fs.writeFileSync(late, `setTimeout(() => require('fs').appendFileSync(require('path').resolve('styles/stick-man/kit/props/bulls/index.js'), "import fs from 'node:fs';\\n"), 1500); setTimeout(() => {}, 20000);\n`);
  fs.writeFileSync(child, `const c = require('child_process').spawn(process.execPath, [${JSON.stringify(late)}], { detached: true, stdio: 'ignore' }); require('fs').writeFileSync(${JSON.stringify(pid)}, String(c.pid)); c.unref();\n`);
  const alive = p => { try { process.kill(p, 0); return true; } catch { return false; } };
  const want = GOOD(K), film = tmp('film-');
  const M = await runMaker({ film, brief: '/make-prop bulls/cape', cap: 1, root: K.root, take: K.take, jail: JAIL || open, check: () => null,
    claude: fakeClaude('ok', 0.1, `${writes(K, want)}\n${process.execPath} ${child}\nsleep 0.3`).bin });
  const p = +fs.readFileSync(pid, 'utf8');
  assert.equal(M.fault, null); assert.ok(!alive(p), 'the setsid child is dead when runMaker returns');
  assert.ok(readLedger(film).at(-1).killed >= 1, 'the ledger counts it');
  await new Promise(r => setTimeout(r, 1000));
  assert.equal(fs.readFileSync(K.index, 'utf8'), want[K.index], 'the kit holds the scanned bytes, nothing appended later');
  const ctl = spawn('/bin/sh', ['-c', `${process.execPath} ${child}; sleep 0.3`], { cwd: tmp('b2-control-'), detached: true, stdio: 'ignore' });
  await new Promise(r => ctl.once('close', r)); try { process.kill(-ctl.pid, 'SIGKILL'); } catch {}
  const q = +fs.readFileSync(pid, 'utf8');
  try { assert.ok(alive(q), 'control: the group kill leaves the setsid child alive'); } finally { try { process.kill(q, 'SIGKILL'); } catch {} }
});

