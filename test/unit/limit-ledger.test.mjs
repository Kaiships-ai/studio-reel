// The limit ledger (styles/stick-man/tools/gates/ledger.mjs, limits.lock.json): every gate limit is pinned; a tighter
// value passes, a looser one fails unless Kai signed a row { limit, from, to, page, by: 'Kai' } naming a claude.ai page.
// Controls: GAP_CM 1.5 -> 2.4 (the #208 r3 mutant) fails, a hand-edited lock fails, a dropped or a new accepted limit fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ledgerFaults, codeFaults, current, relock, shaOf, LOCK, APPROVALS } from '../../styles/stick-man/tools/gates/ledger.mjs';

const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8')), approvals = JSON.parse(fs.readFileSync(APPROVALS, 'utf8')), cur = current();
const GAP = 'handgrip.limits.json#/GAP_CM', page = 'https://claude.ai/artifact/example';
// the cases start from the pinned values, so they hold on a branch that tightened a limit
const pinned = Object.fromEntries(Object.entries(lock.limits).map(([k, e]) => [k, e.value]));
const with_ = (id, v) => ({ ...pinned, [id]: v });
const ids = fs => fs.map(f => f.limit);

test('the repo: every limit is pinned, none looser, the gates read their limits from their files', async () => {
  assert.deepEqual(ledgerFaults(lock, cur, approvals), []);
  assert.deepEqual(await codeFaults(cur), []);
  assert.deepEqual(Object.keys(lock.limits).sort(), Object.keys(cur).sort(), 'the lock covers every limit leaf');
});

test('loosening GAP_CM 1.5 -> 2.4 fails and says what Kai must sign', () => {
  const f = ledgerFaults(lock, with_(GAP, 2.4), approvals);
  assert.deepEqual(ids(f), [GAP]);
  assert.match(f[0].why, /loosening 1\.5 -> 2\.4 needs a row \{ limit, from, to, page, by: 'Kai' \}/);
});

test('tightening passes; a limit with no tighter side fails on any change', () => {
  assert.deepEqual(ledgerFaults(lock, with_(GAP, 1.2), approvals), []);
  assert.deepEqual(ledgerFaults(lock, with_('compat-limits.json#/clip/AREA/0', 0.7), approvals), [], 'AREA min raised: tighter');
  assert.deepEqual(ids(ledgerFaults(lock, with_('compat-limits.json#/clip/AREA/0', 0.6), approvals)), ['compat-limits.json#/clip/AREA/0']);
  const f = ledgerFaults(lock, with_('compat-limits.json#/clip/TRIM_MM', 4), approvals);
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

test('the lock edited by hand fails, its value or its direction', () => {
  const edited = structuredClone(lock); edited.limits[GAP].value = 2.4;
  assert.match(ledgerFaults(edited, with_(GAP, 2.4), approvals)[0].why, /edited by hand/);
  const turned = structuredClone(lock), e = turned.limits[GAP]; e.looser = 'lower'; e.sha = shaOf(GAP, e);
  assert.match(ledgerFaults(turned, with_(GAP, 2.4), approvals)[0].why, /direction changes only with Kai/);
});

test('a dropped limit, a new accepted clip and an unpinned limit fail; --write pins what passes', () => {
  const { [GAP]: _, ...dropped } = pinned;
  assert.match(ledgerFaults(lock, dropped, approvals)[0].why, /dropped \(was 1\.5\)/);
  assert.deepEqual(ledgerFaults(lock, dropped, [{ limit: GAP, from: 1.5, to: null, page, by: 'Kai' }]), []);
  const acc = 'compat-limits.json#/accepted/clips/Move_Run_Loop/cm';
  assert.match(ledgerFaults(lock, with_(acc, 9), approvals)[0].why, /lets more pass/);
  assert.match(ledgerFaults(lock, with_('compat-limits.json#/clip/NEW_MM', 1), approvals)[0].why, /not in the ledger/);
  assert.deepEqual(ledgerFaults(relock(with_(GAP, 1.2)), with_(GAP, 1.2), []), [], 'relocked at the tighter value');
  assert.deepEqual(ids(ledgerFaults(relock(with_(GAP, 1.2)), with_(GAP, 1.5), [])), [GAP], 'back to 1.5 from a pinned 1.2 is a loosening');
});

test('a gate whose in-code limit is not its file\'s fails', async () => {
  const f = await codeFaults({ ...cur, [GAP]: cur[GAP] + 0.9 });
  assert.equal(f.length, 3); assert.match(f[0].why, /handgrip\.mjs GAP_CM is [\d.]+, the file says [\d.]+: a gate reads its limits/);
});
