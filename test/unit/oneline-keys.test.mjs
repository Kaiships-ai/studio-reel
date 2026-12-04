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

test('no flags: the format is ricksclips and the size is its own 720x1280, both logged as defaults', () => {
  const r = voiceRun({ formatArgs: [] });
  assert.ok(r.stages.includes('voice'), r.stderr);
  assert.equal(r.log.format, 'ricksclips');
  assert.deepEqual(r.log.size, [720, 1280]);
  assert.deepEqual(r.log.defaults, ['format', 'size']);
  const given = voiceRun({ args: ['--size', '360x640'] });
  assert.deepEqual(given.log.size, [360, 640]); assert.equal(given.log.defaults, undefined);
});
