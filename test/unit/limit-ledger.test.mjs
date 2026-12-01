// The limit ledger (styles/stick-man/tools/gates/ledger.mjs, limits.lock.json): every limit of handgrip.limits.json and
// kit/compat-limits.json is pinned, and judged against the lock as it is on the base branch, not in the working tree; a
// tighter value passes, a looser one fails unless Kai signed a row { limit, from, to, page, by: 'Kai' } naming a claude.ai
// page. Controls: GAP_CM 1.5 -> 2.4 (the #208 r3 mutant) fails, also with the tree's lock loosened with it; a missing lock
// or approvals file, an emptied lock, a dropped or a new accepted limit fail. A registry rule turned off is a loosening
// too (cutgate skips C1-C3 when too-many-cuts or low-camera is off): it fails without Kai's row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { ledgerFaults, treeFaults, baseLock, baseRef, codeFaults, current, relock, switches, FILES, LOCK_REL, LOCK, APPROVALS } from '../../styles/stick-man/tools/gates/ledger.mjs';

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

// A temp repo: main holds the limits files and their lock; a branch loosens GAP_CM and its lock together; main then moves on
// with the same 2.4 (approved there). The branch is judged at the merge base (1.5), never its own lock or main's tip.
test('a temp repo: limit and lock loosened together on a branch fail against the merge base; the base ref follows GITHUB_BASE_REF, LEDGER_BASE only outside CI', () => {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-')), ROOTDIR = path.resolve(import.meta.dirname, '../..');
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: box, encoding: 'utf8', env: noGitEnv() }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(box, f)), { recursive: true }); fs.writeFileSync(path.join(box, f), t); };
  const gap = v => { const f = FILES[0], j = JSON.parse(fs.readFileSync(path.join(box, f), 'utf8')); j.GAP_CM = v; put(f, JSON.stringify(j)); put(LOCK_REL, JSON.stringify(relock(current(box)))); };
  try {
    git('init', '-q', '-b', 'main');
    for (const f of FILES) put(f, fs.readFileSync(path.join(ROOTDIR, f), 'utf8'));
    gap(1.5); git('add', '-A'); git('commit', '-qm', 'base'); const first = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/release', first);
    git('checkout', '-qb', 'feature'); gap(2.4); git('commit', '-qam', 'limit and lock loosened together');
    git('checkout', '-q', 'main'); gap(2.4); put('other.txt', 'x'); git('add', '-A'); git('commit', '-qm', 'main moves on (2.4 approved there)');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD'); git('checkout', '-q', 'feature');
    const cur = current(box);
    assert.deepEqual(treeFaults(JSON.parse(fs.readFileSync(path.join(box, LOCK_REL), 'utf8')), cur, true), [], 'the branch\'s own lock matches its files');
    const b = baseLock('origin/main', box);
    assert.equal(b.at, first, 'judged at the merge base, not main\'s tip'); assert.equal(b.boot, undefined, 'read from the committed lock');
    assert.deepEqual(ids(ledgerFaults(b.lock, cur, [])), [GAP]);
    assert.equal(baseRef({}), 'origin/main');
    assert.equal(baseRef({ GITHUB_BASE_REF: 'release' }), 'origin/release');
    assert.deepEqual(ids(ledgerFaults(baseLock(baseRef({ GITHUB_BASE_REF: 'release' }), box).lock, cur, [])), [GAP]);
    assert.equal(baseRef({ LEDGER_BASE: 'HEAD', GITHUB_BASE_REF: 'release' }), 'HEAD', 'LEDGER_BASE overrides locally');
    assert.deepEqual(ledgerFaults(baseLock('HEAD', box).lock, cur, []), [], 'judged against itself a branch passes: why CI ignores LEDGER_BASE');
    assert.equal(baseRef({ CI: 'true', LEDGER_BASE: 'HEAD', GITHUB_BASE_REF: 'release' }), 'origin/release');
  } finally { fs.rmSync(box, { recursive: true, force: true }); }
});

test('a registry rule turned off is a loosening: it fails without Kai\'s row; back on, or its file gone (no entry is on), passes', () => {
  const SW = 'rules/too-many-cuts.json#/on';
  assert.equal(switches()[SW], true, 'every rule file pins its switch');
  assert.equal(tree.limits[SW]?.looser, 'off', 'the tree\'s lock pins it as a switch');
  const base = relock({ ...pinned, [SW]: true });
  assert.deepEqual(ids(ledgerFaults(base, { ...pinned, [SW]: false }, [])), [SW]);
  assert.match(ledgerFaults(base, { ...pinned, [SW]: false }, [])[0].why, /rule turned off/);
  assert.deepEqual(ledgerFaults(base, { ...pinned, [SW]: false }, [{ limit: SW, from: true, to: false, page, by: 'Kai' }]), []);
  assert.deepEqual(ids(ledgerFaults(base, { ...pinned, [SW]: false }, [{ limit: SW, from: true, to: false, page, by: 'agent' }])), [SW]);
  assert.deepEqual(ledgerFaults(relock({ ...pinned, [SW]: false }), { ...pinned, [SW]: true }, []), []);
  const gone = { ...pinned }; delete gone[SW];
  assert.deepEqual(ledgerFaults(base, gone, []), []);
});

test('a switch the base never pinned counts as on: turning a rule off and running --write still fails without Kai\'s row (review 2 probe)', () => {
  const SW = 'rules/low-camera.json#/on', noPin = { ...pinned }; delete noPin[SW];
  const base = relock(noPin);
  assert.deepEqual(ids(ledgerFaults(base, { ...noPin, [SW]: false }, [])), [SW], 'low-camera off on a branch whose base lacks the pin');
  assert.deepEqual(ledgerFaults(base, { ...noPin, [SW]: true }, []), [], 'a new rule that is on only adds a check');
  assert.deepEqual(ledgerFaults(base, { ...noPin, [SW]: false }, [{ limit: SW, from: true, to: false, page, by: 'Kai' }]), []);
});

test('a repo copy whose base pins no switch: low-camera on:false fails against the merge base, so --write (refused on a fault) cannot pin it', () => {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-off-'));
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: box, encoding: 'utf8', env: noGitEnv() }); assert.equal(r.status, 0, r.stderr); };
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(box, f)), { recursive: true }); fs.writeFileSync(path.join(box, f), t); };
  const ROOTDIR = path.resolve(path.dirname(LOCK), '../../../..');
  for (const f of [...FILES, LOCK_REL, 'styles/stick-man/tools/gates/limits.approvals.json']) put(f, fs.readFileSync(path.join(ROOTDIR, f), 'utf8'));
  const base = JSON.parse(fs.readFileSync(LOCK, 'utf8')); for (const k of Object.keys(base.limits)) if (k.startsWith('rules/')) delete base.limits[k];
  put(LOCK_REL, JSON.stringify(base));   // the base branch as on main before #251: no switch pinned
  put('styles/stick-man/rules/low-camera.json', JSON.stringify({ id: 'low-camera', on: true }));
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'base');
  put('styles/stick-man/rules/low-camera.json', JSON.stringify({ id: 'low-camera', on: false }));
  const cur = current(box);
  assert.equal(cur['rules/low-camera.json#/on'], false);
  const faults = ledgerFaults(baseLock('main', box).lock, cur, []);
  assert.deepEqual(ids(faults), ['rules/low-camera.json#/on'], '--write refuses while this fault stands, so the off switch never gets pinned');
});
