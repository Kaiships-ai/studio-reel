import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bashFlags, collect, main, parentMap, render, textOf } from '../../tools/run/agenttime.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const run = by => execFileSync('node', [path.join(ROOT, 'tools/run/agenttime.mjs'), '--root', path.join(ROOT, 'test/fixtures/agenttime'), '--since', '2026-01-01', '--until', '2027-01-01', '--by', by], { encoding: 'utf8' });
const group = (out, key) => {
  const m = new RegExp(`^\\s+${key.replace(/[+()]/g, '\\$&')}\\s+n=\\s*(\\d+)\\s+median (\\d+) min\\s+sum ([\\d.]+) h\\s+pushes (\\d+)\\s+ciwait (\\d+)\\s+loops (\\d+)`, 'm').exec(out);
  assert.ok(m, `no row for ${key} in:\n${out}`);
  return m.slice(1).map(Number);
};

test('--by playbook: tag in the first message, parent path, or (none)', () => {
  const out = run('playbook');
  assert.match(out, /^3 subagents/);
  assert.deepEqual(group(out, 'feature'), [1, 10, 0.2, 0, 0, 0]);
  assert.deepEqual(group(out, 'bug-fix'), [1, 20, 0.3, 0, 0, 0]);
  assert.deepEqual(group(out, '(none)'), [1, 30, 0.5, 1, 1, 1]);
});

test('--by kind (default) splits code only from push+CI', () => {
  const out = run('kind');
  assert.deepEqual(group(out, 'code only'), [2, 20, 0.5, 0, 0, 0]);
  assert.deepEqual(group(out, 'push+CI'), [1, 30, 0.5, 1, 1, 1]);
  assert.deepEqual(group(out, 'sleep-poll'), [0, 0, 0, 0, 0, 0]);
});

test('--by model groups on the most used model', () => {
  const out = run('model');
  assert.deepEqual(group(out, 'sonnet-5-5'), [2, 30, 0.7, 1, 1, 1]);
  assert.deepEqual(group(out, 'opus-4-7'), [1, 20, 0.3, 0, 0, 0]);
});

const T0 = Date.parse('2026-12-01T10:00:00Z');
const iso = min => new Date(T0 + min * 6e4).toISOString();
const lines = (...a) => a.map(x => JSON.stringify(x)).join('\n') + '\n';
const bash = (id, command, min) => ({ type: 'assistant', timestamp: iso(min), message: { model: 'claude-sonnet-5-5', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } });
const done = (id, min) => ({ type: 'user', timestamp: iso(min), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
const tmp = () => mkdtempSync(path.join(tmpdir(), 'agenttime-'));

test('textOf flattens strings, text blocks and nested tool_result content', () => {
  assert.equal(textOf('a'), 'a');
  assert.equal(textOf([{ text: 'x' }, 'y', { content: 'z' }, { content: [{ text: 'w' }] }]), 'x\ny\nz\nw');
  assert.equal(textOf(7), '');
});

test('bashFlags counts real commands and ignores heredoc bodies and quoted text', () => {
  assert.deepEqual(bashFlags('git push origin x'), { push: 1, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags('git -C /w push'), { push: 1, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags('node tools/run/ciwait.mjs 3'), { push: 0, ci: 1, loop: 0 });
  assert.deepEqual(bashFlags('until x; do sleep 1; done'), { push: 0, ci: 0, loop: 1 });
  assert.deepEqual(bashFlags('echo hi && while true; do sleep 2; done'), { push: 0, ci: 0, loop: 1 });
  assert.deepEqual(bashFlags('git status'), { push: 0, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags("cat > f.sh <<'EOF'\ngit push origin x\nEOF"), { push: 0, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags("cat > f.sh <<-EOF\nnode ciwait.mjs\nuntil x; do sleep 1; done\n\tEOF\nls"), { push: 0, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags('echo "git push" && echo \'ciwait.mjs\''), { push: 0, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags("cat <<'EOF' > f\nx\nEOF\ngit push"), { push: 1, ci: 0, loop: 0 });
  assert.deepEqual(bashFlags('git push origin "x y"'), { push: 1, ci: 0, loop: 0 });
});

test('parentMap attributes an agent to the playbook seen on the Agent call line itself', async () => {
  const dir = tmp();
  const file = path.join(dir, 'p.jsonl');
  writeFileSync(file, lines(
    { type: 'user', message: { content: 'see playbooks/old.md' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tuA', name: 'Agent', input: { prompt: 'read playbooks/feature.md' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tuA', content: [{ type: 'text', text: 'agentId: aX1' }] }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tuB', name: 'Agent', input: { prompt: 'no tag' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tuB', content: 'agentId: aX2' }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tuZ', content: 'agentId: aX3' }] } },
    { type: 'user', message: { content: 'plain' } },
  ) + 'not json\n');
  assert.deepEqual(await parentMap(file), { aX1: 'feature', aX2: 'feature' });
  assert.deepEqual(await parentMap(path.join(dir, 'missing.jsonl')), {});
});

test('collect and render time one agent: model vs Bash wait, counts, kind and model rows', async () => {
  const root = tmp(), sub = path.join(root, '-x-studio-reel', 's', 'subagents');
  mkdirSync(sub, { recursive: true });
  writeFileSync(path.join(sub, 'agent-b1.jsonl'), lines(
    { type: 'user', timestamp: iso(0), message: { content: 'Playbook: feature\ngo' } },
    bash('t1', 'git push origin x', 1), done('t1', 3),
    bash('t2', 'node tools/run/ciwait.mjs 3', 4), done('t2', 14),
    bash('t3', "cat <<'EOF'\ngit push\nEOF", 15), done('t3', 16),
    { type: 'assistant', timestamp: iso(20), message: { model: '<synthetic>', content: [] } },
  ));
  writeFileSync(path.join(sub, 'agent-b2.jsonl'), lines(
    { type: 'user', timestamp: iso(0), message: { content: 'hello' } },
    bash('u1', 'until a; do sleep 1; done', 1), done('u1', 2),
    bash('u2', 'until a; do sleep 1; done', 3), done('u2', 4),
    bash('u3', 'until a; do sleep 1; done', 5), done('u3', 6),
    { type: 'assistant', timestamp: iso(30), message: { model: 'claude-opus-4-7', content: [] } },
  ));
  writeFileSync(path.join(sub, 'agent-b3.jsonl'), lines(
    { type: 'user', timestamp: iso(0), message: { content: 'hello' } },
    { type: 'assistant', timestamp: iso(1), message: { content: [] } },
  ));
  writeFileSync(path.join(sub, 'agent-b4.jsonl'), lines({ type: 'user', timestamp: iso(0), message: { content: 'Playbook: x' } }) + 'bad\n{"type":"user"}\n');
  const base = { root, project: 'studio-reel', since: T0 - 1, until: T0 + 6e4 };
  const rows = (await collect(base)).sort((a, b) => b.min - a.min);
  assert.equal(rows.length, 4);
  const [b2, b1, b3] = rows;
  assert.deepEqual([b1.playbook, b1.push, b1.ci, b1.loops, b1.kind, b1.top, b1.min], ['feature', 1, 1, 0, 'push+CI', 'sonnet-5-5', 20]);
  assert.equal(b1.bashMs, (2 + 10 + 1) * 6e4);
  assert.equal(b1.modelMs, (1 + 1 + 4) * 6e4);
  assert.deepEqual([b2.playbook, b2.loops, b2.kind, b2.top, b2.min], ['(none)', 3, 'sleep-poll', 'sonnet-5-5', 30]);
  assert.equal(b2.modelMs, (1 + 1 + 15) * 6e4);
  assert.deepEqual([b3.kind, b3.top, b3.min, b3.bashMs], ['code only', '?', 1, 0]);
  assert.equal((await collect({ ...base, since: T0 + 1, until: T0 + 6e4 })).length, 0);
  assert.equal((await collect({ ...base, until: T0 })).length, 0);
  assert.equal((await collect({ ...base, project: 'nope' })).length, 0);
  const text = render(rows, 'kind', 'studio-reel', '2026-12-01', null);
  assert.equal(text[0], '4 subagents, 2026-12-01 → now, project studio-reel');
  assert.equal(text[1], 'median 20 min · p90 30+ · wall 0.8 h · model 0.4 h · waiting on Bash 0.3 h');
  assert.equal(text[2], '  code only    n=  2  median 1 min  sum 0.0 h  pushes 0  ciwait 0  loops 0');
  assert.equal(text.at(-2), 'sleep-poll loops 3 · subagent pushes 1 · subagent ciwait calls 1');
  assert.match(text.at(-1), /^models: /);
  assert.match(render(rows, 'model', 'p', null, '2027')[0], /^4 subagents, 3 days → 2027, project p$/);
  assert.equal(render([], 'playbook', 'p').length, 4);
  assert.equal(render(rows, 'playbook', 'p').filter(l => /^ {2}\S/.test(l)).length, 3);
});

const row = (min, extra = {}) => ({ playbook: 'p', top: 'm', kind: 'code only', min, t0: 0, t1: min * 6e4, push: 0, ci: 0, loops: 0, bashMs: 0, modelMs: 0, ...extra });

test('render p90 keeps rows equal to the median', () => {
  assert.match(render([row(10), row(10), row(30)], 'kind', 'p')[1], /^median 10 min · p90 10\+ /);
});

test('collect keeps an agent that starts exactly at since, drops one that starts at until, and 2 loops is not sleep-poll', async () => {
  const root = tmp(), sub = path.join(root, '-x-studio-reel', 's', 'subagents');
  mkdirSync(sub, { recursive: true });
  const file = path.join(sub, 'agent-c1.jsonl');
  writeFileSync(file, lines(
    { type: 'user', timestamp: iso(0), message: { content: 'hi' } },
    bash('l1', 'until a; do sleep 1; done', 1), done('l1', 2),
    bash('l2', 'while a; do sleep 1; done', 3), done('l2', 4),
  ));
  utimesSync(file, new Date(T0), new Date(T0));
  const at = { root, project: 'studio-reel', since: T0, until: T0 + 1 };
  const rows = await collect(at);
  assert.deepEqual(rows.map(r => [r.kind, r.loops]), [['code only', 2]]);
  assert.equal((await collect({ ...at, until: T0 })).length, 0);
  assert.equal((await collect({ ...at, since: T0 + 1, until: T0 + 2 })).length, 0);
});

test('main prints the report, writes json, rejects a bad --by', async () => {
  const dir = tmp(), out = [], err = [], io = { log: s => out.push(s), error: s => err.push(s) };
  const argv = ['--root', path.join(ROOT, 'test/fixtures/agenttime'), '--since', '2026-01-01', '--until', '2027-01-01'];
  assert.equal(await main([...argv, '--by', 'playbook', '--json', path.join(dir, 'r.json')], {}, io), 0);
  assert.match(out[0], /^3 subagents, 2026-01-01 → 2027-01-01, project studio-reel\n/);
  assert.equal(JSON.parse(readFileSync(path.join(dir, 'r.json'), 'utf8')).length, 3);
  assert.equal(await main([...argv, '--by', 'x'], {}, io), 1);
  assert.deepEqual(err, ['--by must be kind, playbook or model']);
  assert.equal(out.length, 1);
  const home = tmp();
  mkdirSync(path.join(home, 'projects'));
  assert.equal(await main(['--by', 'model'], { CLAUDE_CONFIG_DIR: home }, io), 0);
  assert.match(out[1], /^0 subagents, 3 days → now, project studio-reel\n/);
  mkdirSync(path.join(home, '.claude', 'projects'), { recursive: true });
  assert.equal(await main([], { HOME: home }, io), 0);
  assert.match(out[2], /^0 subagents/);
});
