import test from 'node:test';
import assert from 'node:assert/strict';
import { blockers } from '../../tools/run/projob.mjs';
import { check, mixes, story, sweep } from './projob-model.mjs';

test('ExclusiveAlone and AllFinish hold for every mix of 1-3 jobs in every order of steps', () => {
  const r = sweep(3);
  assert.ok(r.ok, r.ok || story(r));
  assert.ok(r.states > 20000, `only ${r.states} states: the model stopped exploring`);
});

const GATED = ['gpu', 'cpu', 'exclusive'];
const blockersWith = ({ pair = (me, t) => me.group === 'exclusive' || t.group === 'exclusive', first = (t, me, go) => go(t) || t.id < me.id } = {}) =>
  (me, st, go) => !GATED.includes(me.group) ? [] : Object.values(st.tasks)
    .filter(t => t.id !== me.id && t.status === 'Running' && GATED.includes(t.group) && pair(me, t) && first(t, me, go)).map(t => t.label);

test('the copy of blockers() decides like the real one on every mix of 1-3 jobs (1-2 with pauses)', () => {
  for (const [n, pauses] of [[1, false], [2, false], [3, false], [1, true], [2, true]]) for (const m of mixes(n))
    assert.deepEqual(check(m, { decide: blockersWith(), pauses }), check(m, { decide: blockers, pauses }), m.join());
});

test('seeded bug: a gpu job that does not wait for a running exclusive job (ExclusiveAlone fails)', () => {
  const r = sweep(3, { decide: blockersWith({ pair: me => me.group === 'exclusive' }) });
  assert.equal(r.property, 'ExclusiveAlone', r.ok ? 'the check passed' : story(r));
});

test('seeded bug: no task-id tie break, two runners that start together wait on each other forever (AllFinish fails)', () => {
  const r = sweep(3, { decide: blockersWith({ first: () => true }) });
  assert.equal(r.property, 'AllFinish', r.ok ? 'the check passed' : story(r));
});

test('seeded bug: the lower id waits instead of the higher one (a check that can fail on order, not only on pairs)', () => {
  const r = sweep(3, { decide: blockersWith({ first: (t, me, go) => go(t) || t.id > me.id }) });
  assert.equal(r.ok, false, 'the check passed');
});

test('known finding, flip to expect a pass once blockers() counts Paused tasks: pausing a group lets an exclusive job start beside a job that resumes later', () => {
  const r = sweep(2, { pauses: true });
  assert.equal(r.property, 'ExclusiveAlone', r.ok ? 'the finding is gone: flip this test' : story(r));
  assert.match(r.trace.join('\n'), /pueue pause -g/);
});
