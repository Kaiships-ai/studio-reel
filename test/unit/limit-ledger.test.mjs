// The limit ledger (styles/stick-man/tools/gates/ledger.mjs, limits.lock.json): every limit of handgrip.limits.json and
// kit/compat-limits.json is pinned, and judged against the lock as it is on the base branch, not in the working tree; a
// tighter value passes, a looser one fails unless Kai signed a row { limit, from, to, page, by: 'Kai' } naming a claude.ai
// page. Controls: GAP_CM 1.5 -> 2.4 (the #208 r3 mutant) fails, also with the tree's lock loosened with it; a missing lock
// or approvals file, an emptied lock, a dropped or a new accepted limit fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ledgerFaults, treeFaults, baseLock, codeFaults, current, relock, LOCK, APPROVALS } from '../../styles/stick-man/tools/gates/ledger.mjs';

const tree = JSON.parse(fs.readFileSync(LOCK, 'utf8')), approvals = JSON.parse(fs.readFileSync(APPROVALS, 'utf8')), cur = current();
const GAP = 'handgrip.limits.json#/GAP_CM', page = 'https://claude.ai/artifact/example';
// the cases start from the tree's pinned values and no approval rows, so they hold on a branch that tightened a limit or carries a row
const pinned = Object.fromEntries(Object.entries(tree.limits).map(([k, e]) => [k, e.value]));
const lock = relock(pinned), with_ = (id, v) => ({ ...pinned, [id]: v });
const ids = fs => fs.map(f => f.limit);

test('the repo: no limit looser than the base branch\'s lock, the tree\'s lock is --write\'s, the gates read their files', async () => {
  const base = baseLock();
  assert.equal(base.error, undefined, base.error);
  assert.deepEqual(ledgerFaults(base.lock, cur, approvals), []);
  assert.deepEqual(treeFaults(tree, cur, true), []);
  assert.deepEqual(await codeFaults(cur), []);
});

test('loosening GAP_CM 1.5 -> 2.4 fails and says what Kai must sign', () => {
  const f = ledgerFaults(lock, with_(GAP, 2.4), []);
  assert.deepEqual(ids(f), [GAP]);
  assert.match(f[0].why, /loosening 1\.5 -> 2\.4 needs a row \{ limit, from, to, page, by: 'Kai' \}/);
});

test('the limit and the tree\'s lock loosened together still fail: the base branch\'s lock judges', () => {
  const loose = with_(GAP, 2.4), forged = relock(loose);
  assert.deepEqual(treeFaults(forged, loose, true), [], 'the forged lock matches its files');
  assert.deepEqual(ids(ledgerFaults(lock, loose, [])), [GAP], 'judged against the base lock it fails');
});

test('a missing lock, a missing approvals file, an emptied lock or a lock out of step with the files fail', () => {
  assert.deepEqual(ids(treeFaults(null, pinned, true)), ['limits.lock.json']);
  assert.deepEqual(ids(treeFaults(lock, pinned, false)), ['limits.approvals.json']);
  assert.deepEqual(ids(treeFaults({ ...lock, limits: {} }, pinned, true)), ['limits.lock.json']);
  assert.deepEqual(ids(treeFaults(lock, with_(GAP, 1.2), true)), ['limits.lock.json'], 'a tighter value is pinned with --write');
  assert.match(ledgerFaults({ limits: {} }, pinned, [])[0].why, /pins nothing/);
  assert.match(baseLock('no-such-ref-for-the-ledger').error, /no merge base/);
});

test('tightening passes; a limit with no tighter side fails on any change', () => {
  assert.deepEqual(ledgerFaults(lock, with_(GAP, 1.2), []), []);
  assert.deepEqual(ledgerFaults(lock, with_('compat-limits.json#/clip/AREA/0', 0.7), []), [], 'AREA min raised: tighter');
  assert.deepEqual(ids(ledgerFaults(lock, with_('compat-limits.json#/clip/AREA/0', 0.6), [])), ['compat-limits.json#/clip/AREA/0']);
  const f = ledgerFaults(lock, with_('compat-limits.json#/clip/TRIM_MM', 4), []);
  assert.match(f[0].why, /no tighter side/);
});

test('a loosening passes only with a row signed by Kai that names a claude.ai page and chains from the pinned value', () => {
  const row = { limit: GAP, from: 1.5, to: 2.4, page };
  assert.deepEqual(ledgerFaults(lock, with_(GAP, 2.4), [{ ...row, by: 'Kai' }]), []);
  assert.deepEqual(ledgerFaults(lock, with_(GAP, 2.4), [{ ...row, from: 1.5, to: 2, by: 'Kai' }, { ...row, from: 2, to: 2.4, by: 'Kai' }]), [], 'a chain of rows');
  for (const bad of [row, { ...row, by: 'agent' }, { ...row, by: 'Kai', page: '' }, { ...row, by: 'Kai', page: 'https://example.com/artifact/x' },
    { ...row, by: 'Kai', from: 1.2 }, { ...row, by: 'Kai', to: 2.5 }, { ...row, by: 'Kai', limit: 'compat-limits.json#/clip/FOLD' }])
    assert.deepEqual(ids(ledgerFaults(lock, with_(GAP, 2.4), [bad])), [GAP], JSON.stringify(bad));
});

test('a limit\'s direction changed in the lock fails', () => {
  const turned = structuredClone(lock); turned.limits[GAP].looser = 'lower';
  assert.match(ledgerFaults(turned, with_(GAP, 2.4), [])[0].why, /direction changes only with Kai/);
});

test('a dropped limit or a new accepted clip fails; a new limit elsewhere only adds a check', () => {
  const { [GAP]: _, ...dropped } = pinned;
  assert.match(ledgerFaults(lock, dropped, [])[0].why, /dropped \(was 1\.5\)/);
  assert.deepEqual(ledgerFaults(lock, dropped, [{ limit: GAP, from: 1.5, to: null, page, by: 'Kai' }]), []);
  assert.match(ledgerFaults(lock, with_('compat-limits.json#/accepted/clips/Move_Run_Loop/cm', 9), [])[0].why, /lets more pass/);
  assert.deepEqual(ledgerFaults(lock, with_('compat-limits.json#/clip/NEW_MM', 1), []), []);
  assert.deepEqual(ids(ledgerFaults(relock(with_(GAP, 1.2)), with_(GAP, 1.5), [])), [GAP], 'back to 1.5 from a pinned 1.2 is a loosening');
});

test('a gate whose in-code limit is not its file\'s fails', async () => {
  const f = await codeFaults({ ...cur, [GAP]: cur[GAP] + 0.9 });
  assert.equal(f.length, 3); assert.match(f[0].why, /handgrip\.mjs GAP_CM is [\d.]+, the file says [\d.]+: a gate reads its limits/);
});
