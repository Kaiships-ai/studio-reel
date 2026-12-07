import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { markSound, markVoice, isStale, rebuildMix } from '../../styles/stick-man/tools/run/mixstale.mjs';

const words = [{ line: 'L01', word: 'bang', t0: 1, t1: 1.3 }];
const mk = () => { const root = path.join(tmpdir(), `mixstale-${process.pid}-${Math.random().toString(36).slice(2)}`), src = path.join(root, 'films/t'), snap = path.join(root, 'snap');
  for (const d of [path.join(src, 'audio'), path.join(snap, 'audio')]) mkdirSync(d, { recursive: true });
  writeFileSync(path.join(src, 'audio/mix.wav'), 'old'); writeFileSync(path.join(snap, 'audio/mix.wav'), 'old');
  writeFileSync(path.join(src, 'audio/cues.json'), JSON.stringify([{ t: 0.5, name: 'step_l', strength: 0.7 }, { t: 1, name: 'thud', strength: 0.85 }]));
  return { root, src, snap }; };

test('an edited sound beat changes the audio Make sends: the old cue is out, the new one is in, the picture\'s other cues stay', () => {
  const { root, src, snap } = mk();
  markSound(src, { beats: [{ do: 'sound', name: 'thud', line: 'L01', on: 'bang', strength: 0.5 }], words }, { beats: [{ do: 'sound', name: 'whoosh', line: 'L01', on: 'bang', strength: 0.8 }] });
  assert.ok(isStale(src));
  let seen;
  assert.ok(rebuildMix(root, src, snap, (cmd, args) => { seen = args; writeFileSync(path.join(snap, 'audio/mix.wav'), 'new'); }));
  const cues = JSON.parse(readFileSync(path.join(snap, 'audio/cues.json'), 'utf8'));
  assert.deepEqual(cues.map(c => c.name), ['step_l', 'whoosh']);
  assert.equal(cues[1].t, 1);
  assert.match(seen[0], /mix\.py$/);
  assert.equal(readFileSync(path.join(src, 'audio/mix.wav'), 'utf8'), 'new');
  assert.ok(!isStale(src));
  rmSync(root, { recursive: true, force: true });
});

test('a line read again makes the saved mix stale, and Make mixes it again from the same cues', () => {
  const { root, src, snap } = mk();
  assert.ok(!isStale(src));
  markVoice(src);
  assert.ok(isStale(src));
  assert.ok(rebuildMix(root, src, snap, () => writeFileSync(path.join(snap, 'audio/mix.wav'), 'new')));
  assert.equal(JSON.parse(readFileSync(path.join(snap, 'audio/cues.json'), 'utf8')).length, 2);
  assert.equal(rebuildMix(root, src, snap, () => assert.fail('nothing stale')), false);
  rmSync(root, { recursive: true, force: true });
});

test('a film with no saved mix is never marked', () => {
  const { root, src } = mk(); rmSync(path.join(src, 'audio/mix.wav'));
  markVoice(src); markSound(src, { beats: [], words }, { beats: [{ do: 'sound', name: 'thud', f: 3 }] });
  assert.ok(!existsSync(path.join(src, 'audio/mix.stale.json')));
  rmSync(root, { recursive: true, force: true });
});
