import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JAIL, runMaker, readLedger, spentOf, MAKER_USD } from '../../styles/stick-man/tools/run/maker.mjs';
import { tmp, fakeClaude, open, kitRepo, writes, GOOD } from './maker-fixture.mjs';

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
