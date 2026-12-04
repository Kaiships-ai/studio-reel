import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceRun } from './oneline-voice-run.mjs';

test('no .env in the library root: the run goes on past the film stage and logs why the keyed voices fall back', () => {
  const r = voiceRun({ dotenv: false });
  assert.deepEqual(r.stages.slice(0, 4), ['film', 'script', 'places', 'voice'], r.stderr);
  assert.match(r.log.no_env, /no \.env in the library root/);
  assert.match(r.stderr, /no \.env in the library root/);
  assert.ok(r.vo['vo/words.json']);
  assert.equal(voiceRun().log.no_env, undefined, 'with a .env nothing is logged');
});
