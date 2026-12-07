import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const name = `_lanetest-${process.pid}`, film = `films/${name}`, dir = path.join(ROOT, film, 'lanes');
const lane = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'tools/run/lane.mjs'), ...a], { encoding: 'utf8' });
const item = (id, status, t) => JSON.stringify({ id, t, stage: 4, text: id, status });
const setup = () => { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, '4.jsonl'), [item('4-1', 'done', 1), item('4-2', 'open', 2), item('4-3', 'open', 3)].join('\n') + '\n'); };
const cleanup = () => rmSync(path.join(ROOT, film), { recursive: true, force: true });

test('lane.mjs: listing, --next, --done and bad input', () => {
  try {
    setup();
    const ids = lane(film, '4').stdout.trim().split('\n').map(l => JSON.parse(l).id);
    assert.deepEqual(ids, ['4-2', '4-3', '4-1'], 'open items first');
    assert.equal(JSON.parse(lane(film, '4', '--next').stdout).id, '4-2', 'the oldest open item');
    assert.equal(JSON.parse(lane(film, '4', '--next').stdout).id, '4-3', 'a taken item is not handed out again');
    assert.equal(lane(film, '4', '--next').stdout.trim(), 'none');
    const done = lane(film, '4', '--done', '4-3');
    assert.equal(JSON.parse(done.stdout).status, 'done');
    const saved = readFileSync(path.join(dir, '4.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.deepEqual(saved.map(x => x.status), ['done', 'taken', 'done']);
    assert.equal(lane(film, 'x').status, 2, 'a bad stage');
    assert.equal(lane(film, '4', '--done', 'nope').status, 1, 'an unknown id');
  } finally { cleanup(); }
});

test('lane.mjs: a film path outside films/<name> is refused', () => {
  for (const bad of ['films/..', '../x', 'films/../..', 'tools']) assert.equal(lane(bad, '1').status, 2, bad);
});

test('lane.mjs --next from many processes at once: every item is taken exactly once', async () => {
  const { spawn } = await import('node:child_process');
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, '4.jsonl'), Array.from({ length: 8 }, (_, i) => item(`4-${i + 1}`, 'open', i)).join('\n') + '\n');
    const run = () => new Promise(ok => { let o = ''; const p = spawn(process.execPath, [path.join(ROOT, 'tools/run/lane.mjs'), film, '4', '--next']); p.stdout.on('data', d => o += d); p.on('close', () => ok(o.trim())); });
    const got = await Promise.all(Array.from({ length: 8 }, run));
    assert.deepEqual(got.map(x => JSON.parse(x).id).sort(), Array.from({ length: 8 }, (_, i) => `4-${i + 1}`), 'no id handed out twice');
    const saved = readFileSync(path.join(dir, '4.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.ok(saved.every(x => x.status === 'taken'));
  } finally { cleanup(); }
});

test('feedback and --next share the lock: a note added while items are taken is kept', async () => {
  const { feedback } = await import('../../styles/stick-man/tools/run/studiolive.mjs');
  const { spawn } = await import('node:child_process');
  try {
    setup();
    const next = () => new Promise(ok => { const p = spawn(process.execPath, [path.join(ROOT, 'tools/run/lane.mjs'), film, '4', '--next']); p.on('close', ok); });
    const runs = Promise.all([next(), next()]);
    for (let i = 0; i < 5; i++) feedback(ROOT, film, { stage: 4, text: `n${i}` });
    await runs;
    const saved = readFileSync(path.join(dir, '4.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.equal(saved.filter(x => /^n\d$/.test(x.text)).length, 5, 'every note survived');
    assert.equal(new Set(saved.map(x => x.id)).size, saved.length, 'ids stay unique');
  } finally { cleanup(); }
});
