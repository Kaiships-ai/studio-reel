// The Mac Pro queue's exclusive rule, model-checked (test/unit/projob-model.mjs; .claude/skills/pro-queue-model/SKILL.md):
// every interleaving of pueue and the job runners, for every mix of up to 3 gpu, cpu and exclusive jobs, with the real
// blockers() from tools/run/projob.mjs deciding. Each seeded bug below must make the same check fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockers } from '../../tools/run/projob.mjs';
import { check, mixes, story, sweep } from './projob-model.mjs';

test('ExclusiveAlone and AllFinish hold for every mix of 1-3 jobs in every order of steps', () => {
  const r = sweep(3);
  assert.ok(r.ok, r.ok || story(r));
  assert.ok(r.states > 20000, `only ${r.states} states: the model stopped exploring`);
});

// A copy of blockers() with one clause swappable. It must decide like the real one, or its mutants test nothing.
const GATED = ['gpu', 'cpu', 'exclusive'];
const variant = ({ pair = (me, t) => me.group === 'exclusive' || t.group === 'exclusive', first = (t, me, go) => go(t) || t.id < me.id } = {}) =>
  (me, st, go) => !GATED.includes(me.group) ? [] : Object.values(st.tasks)
    .filter(t => t.id !== me.id && t.status === 'Running' && GATED.includes(t.group) && pair(me, t) && first(t, me, go)).map(t => t.label);

test('the copy of blockers() decides like the real one on every mix of 1-3 jobs (1-2 with pauses)', () => {
  for (const [n, pauses] of [[1, false], [2, false], [3, false], [1, true], [2, true]]) for (const m of mixes(n))
    assert.deepEqual(check(m, { decide: variant(), pauses }), check(m, { decide: blockers, pauses }), m.join());
});

test('seeded bug: a gpu job that does not wait for a running exclusive job (ExclusiveAlone fails)', () => {
  const r = sweep(3, { decide: variant({ pair: me => me.group === 'exclusive' }) });
  assert.equal(r.property, 'ExclusiveAlone', r.ok ? 'the check passed' : story(r));
});

test('seeded bug: no task-id tie break, two runners that start together wait on each other forever (AllFinish fails)', () => {
  const r = sweep(3, { decide: variant({ first: () => true }) });
  assert.equal(r.property, 'AllFinish', r.ok ? 'the check passed' : story(r));
});

test('seeded bug: the lower id waits instead of the higher one (a check that can fail on order, not only on pairs)', () => {
  const r = sweep(3, { decide: variant({ first: (t, me, go) => go(t) || t.id > me.id }) });
  assert.equal(r.ok, false, 'the check passed');
});

// Known finding, kept visible: `pueue pause -g` stops a running job and pueue then reports it Paused, which blockers()
// does not count, so an exclusive job starts; `pueue start -g` resumes the paused job beside it. When projob counts
// Paused jobs (or refuses pauses), this test fails: flip it to assert.ok(r.ok).
test('known finding: pausing a group lets an exclusive job start beside a job that resumes later', () => {
  const r = sweep(2, { pauses: true });
  assert.equal(r.property, 'ExclusiveAlone', r.ok ? 'the finding is gone: flip this test' : story(r));
  assert.match(r.trace.join('\n'), /pueue pause -g/);
});
