import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MARKER, clean, newestEligible, noReportJobs, okOf, prFor, publish, readReports, render, secs, stepsOf, upsert } from '../../tools/run/cicomment.mjs';

const fast = { tier: 'fast', leg: null, files: 210, wall: 41.2, failed: [], slowest: [{ file: 'test/unit/a.test.mjs', secs: 9.1 }, { file: 'test/unit/b.test.mjs', secs: 7 }] };
const steps = [{ job: 'checks', name: 'Fast unit tests', secs: 43, conclusion: 'success' }, { job: 'checks', name: 'Lint core', secs: 12.4, conclusion: 'success' }];
const meta = { ok: true, sha: '0123456789abcdef', wall: 112, runUrl: 'https://github.com/o/r/actions/runs/9', steps };

test('a green run: the marker first, the tick, the wall time, the short sha, the slowest files and the step timings in a details block', () => {
  const md = render([fast], meta);
  assert.ok(md.startsWith(`${MARKER}\n`), 'the marker is the first line');
  assert.match(md, /^## ✅ CI green · 1m 52s · `0123456` · \[run\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/9\)$/m);
  assert.doesNotMatch(md, /Failed/);
  assert.match(md, /\| `a\.test\.mjs` \| 9\.1 \| `fast` \|\n\| `b\.test\.mjs` \| 7 \| `fast` \|/);
  assert.match(md, /<details><summary>Step timings<\/summary>[\s\S]*\| `checks` \| `Lint core` \| 12s \|[\s\S]*<\/details>/);
});

test('a red run names each failed test and the command that reruns its file, and marks the failed step', () => {
  const red = { ...fast, tier: 'heavy', leg: '2/4', failed: [{ file: 'test/unit/stick-fits.test.mjs', test: 'a hem `pops` | on turn', code: 1 }] };
  const md = render([fast, red], { ...meta, ok: false, steps: [...steps, { job: 'checks', name: 'Typecheck core/', secs: 5, conclusion: 'failure' }] });
  assert.match(md, /^## ❌ CI red/m);
  assert.match(md, /- `test\/unit\/stick-fits\.test\.mjs` \(`heavy 2\/4`\): `a hem 'pops' \| on turn`\n {2}rerun: `node --test test\/unit\/stick-fits\.test\.mjs`/);
  assert.match(md, /### Failed steps\n\n- `Typecheck core\/` \(`checks`\)/);
  assert.match(md, /\| `checks` \| `Typecheck core\/` ❌ \| 5\.0s \|/);
});

test('a red run with no report at all says so instead of showing nothing', () => {
  assert.match(render([], { ...meta, ok: false, steps: [] }), /A job failed before it wrote a report/);
});

test('the slowest list is the five slowest across every report', () => {
  const many = { ...fast, slowest: [1, 2, 3, 4, 5].map(n => ({ file: `test/unit/f${n}.test.mjs`, secs: n })) };
  const heavy = { ...many, tier: 'heavy', slowest: [{ file: 'test/unit/big.test.mjs', secs: 300 }] };
  const rows = render([many, heavy], meta).split('### Slowest files')[1].split('<details>')[0].split('\n').filter(l => l.startsWith('| `'));
  assert.equal(rows.length, 5);
  assert.match(rows[0], /big\.test\.mjs/);
  assert.doesNotMatch(rows.join(''), /f1\.test/);
});

test('secs reads like a person: seconds under a minute, minutes and seconds above', () => {
  assert.deepEqual([4.04, 12.4, 59.6, 60, 112, 605].map(secs), ['4.0s', '12s', '60s', '1m 00s', '1m 52s', '10m 05s']);
});

const fakeGh = (existing = []) => { const calls = []; return { calls, gh: (args, input) => { calls.push({ args, input }); return args.includes('PATCH') || args.includes('POST') ? '' : existing.join('\n'); } }; };

test('upsert edits the comment that carries the marker, and creates one only when there is none', () => {
  const had = fakeGh(['77']), r = upsert('body', { repo: 'o/r', pr: '5' }, had.gh);
  assert.deepEqual(r, { action: 'edited', id: '77' });
  assert.equal(had.calls.length, 2);
  assert.match(had.calls[0].args.join(' '), /repos\/o\/r\/issues\/5\/comments.*select\(\.body \| startswith\("<!-- studio-ci-bot -->"\)\)/);
  assert.deepEqual(had.calls[1].args.slice(0, 4), ['api', '--method', 'PATCH', 'repos/o/r/issues/comments/77']);
  assert.deepEqual(JSON.parse(had.calls[1].input), { body: 'body' });
  const none = fakeGh([]);
  assert.deepEqual(upsert('b', { repo: 'o/r', pr: '5' }, none.gh), { action: 'created' });
  assert.deepEqual(none.calls[1].args.slice(0, 4), ['api', '--method', 'POST', 'repos/o/r/issues/5/comments']);
});

test('stepsOf: each step with its seconds, the gate job and the housekeeping steps left out, the wall from the first start to the last end', () => {
  const job = (name, start, end, st) => ({ name, started_at: `2026-12-07T10:${start}Z`, completed_at: `2026-12-07T10:${end}Z`, steps: st });
  const st = (name, a, b, conclusion = 'success') => ({ name, started_at: `2026-12-07T10:${a}Z`, completed_at: `2026-12-07T10:${b}Z`, conclusion });
  const r = stepsOf([job('checks', '00:00', '01:50', [st('Set up job', '00:00', '00:02'), st('Lint', '00:10', '00:40'), st('Quick', '00:40', '00:40')]), job('gate (v2)', '01:50', '01:55', [st('x', '01:50', '01:55')])]);
  assert.deepEqual(r.steps, [{ job: 'checks', name: 'Lint', secs: 30, conclusion: 'success' }]);
  assert.equal(r.wall, 110);
});

test('a missing reports folder is no reports, and a report that does not parse is skipped', () => {
  assert.deepEqual(readReports(join(tmpdir(), 'cicomment-no-such-dir')), []);
  const dir = mkdtempSync(join(tmpdir(), 'cicomment-'));
  try {
    writeFileSync(join(dir, 'report-fast.json'), JSON.stringify(fast));
    writeFileSync(join(dir, 'report-torn.json'), '{"tier": "heav');
    writeFileSync(join(dir, 'report-odd.json'), '{"tier":"x"}');
    assert.deepEqual(readReports(dir), [fast]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a job that failed with no report is named with the run link; one with a report is not', () => {
  const jobs = [{ name: 'checks', conclusion: 'success' }, { name: 'heavy (1/4)', conclusion: 'failure' }, { name: 'heavy (2/4)', conclusion: 'failure' }, { name: 'gate (v2)', conclusion: 'failure' }];
  const noReport = noReportJobs(jobs, [{ ...fast, tier: 'heavy', leg: '2/4' }]);
  assert.deepEqual(noReport, ['heavy (1/4)']);
  assert.match(render([], { ...meta, ok: false, noReport }), /- `heavy \(1\/4\)` failed before it wrote a report \(\[run\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/9\)\)/);
});

test('report text is untrusted: an @ mention is defused, a field is capped, a number field cannot carry markdown', () => {
  assert.equal(clean('ping @octocat and @org/team'), 'ping @\u200doctocat and @\u200dorg/team');
  assert.equal(clean('x'.repeat(500)).length, 200);
  const evil = { ...fast, tier: 'fast @all', failed: [{ file: 'test/unit/@boss.test.mjs', test: `@octocat ${'y'.repeat(900)}`, code: 1 }], slowest: [{ file: '@a', secs: '[x](https://evil)' }] };
  const md = render([evil], { ...meta, ok: false, steps: [{ job: '@j', name: '@step | a', secs: '1](x)', conclusion: 'failure' }] });
  assert.ok(!/@[A-Za-z]/.test(md), 'every @ is followed by the joiner');
  assert.doesNotMatch(md, /evil/, 'a seconds field is a number or 0');
  assert.ok(md.split('\n').every(l => l.length < 700), 'no line carries a 900 character field');
});

test('green or red comes from the API job conclusions, never from a report: a clean report on a failed job is red, a failing report on green jobs is green', () => {
  const j = (name, conclusion) => ({ name, conclusion });
  assert.equal(okOf([j('checks', 'success'), j('heavy (1/8)', 'skipped'), j('gate (v2)', 'failure')]), true, 'the gate job is not a vote');
  assert.equal(okOf([j('checks', 'failure'), j('gate (v2)', 'failure')]), false);
  assert.equal(okOf([j('checks', 'success'), j('heavy (1/8)', 'cancelled')]), false);
  assert.equal(okOf([]), false, 'no job at all is not green');
});

test('prFor: the open PR whose head is the sha, never one that merely lists the commit', () => {
  const gh = out => () => JSON.stringify(out);
  assert.equal(prFor('o/r', 'abc', gh([{ number: 4, state: 'closed', head: { sha: 'abc' } }, { number: 5, state: 'open', head: { sha: 'abc' } }])), 5);
  assert.equal(prFor('o/r', 'abc', gh([{ number: 6, state: 'open', head: { sha: 'zzz' } }])), null);
});

test('the CLI never fails the gate: a missing reports folder and an unreachable gh end in a warning and exit 0', () => {
  const script = fileURLToPath(new URL('../../tools/run/cicomment.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [script, '--repo', 'o/r', '--pr', '1', '--run', '2', '--sha', 'abc1234', '--reports', join(tmpdir(), 'cicomment-none')], { encoding: 'utf8', env: { ...process.env, PATH: '/nonexistent' } });
  assert.equal(r.status, 0);
  assert.match(r.stderr, /cicomment: no comment written/);
  assert.equal(spawnSync(process.execPath, [script], { encoding: 'utf8' }).status, 0, 'a usage error warns too');
});

const done = (id, at, extra = {}) => ({ id, run_started_at: at, status: 'completed', conclusion: 'success', ...extra });

test('the comment shows the newest finished, not cancelled, run: an in-flight or cancelled one is passed over', () => {
  const runs = [done(10, '2026-12-07T10:00:00Z'), done(11, '2026-12-07T10:05:00Z'), done(12, '2026-12-07T10:09:00Z', { conclusion: 'cancelled' }), done(13, '2026-12-07T10:10:00Z', { status: 'in_progress', conclusion: null })];
  assert.equal(newestEligible(runs).id, 11);
  assert.equal(newestEligible([done(5, 'x')]).id, 5, 'a lone run writes');
  assert.equal(newestEligible([]), null);
});

test('an older run triggers the writer while a newer finished run exists: the comment shows the newer run, and a pipe in a file name stays in its cell', () => {
  const runs = [done(10, '2026-12-07T10:00:00Z'), done(11, '2026-12-07T10:05:00Z')];
  const job = { name: 'checks', conclusion: 'success', started_at: '2026-12-07T10:00:00Z', completed_at: '2026-12-07T10:01:00Z', steps: [] };
  const posted = [], asked = [];
  const gh = (args, input) => {
    const url = args.find(a => a.startsWith('repos/')) ?? '';
    if (url.includes('/runs?')) return JSON.stringify({ workflow_runs: runs });
    if (url.includes('/runs/11/jobs')) return JSON.stringify({ jobs: [job] });
    if (url.includes('/comments?')) return '';
    if (args.includes('POST')) { posted.push(JSON.parse(input).body); return ''; }
    throw new Error(`unexpected gh ${args.join(' ')}`);
  };
  const dir = mkdtempSync(join(tmpdir(), 'cicomment-newer-'));
  try {
    writeFileSync(join(dir, 'r.json'), JSON.stringify({ ...fast, slowest: [{ file: 'test/unit/a|b.test.mjs', secs: 3 }] }));
    const r = publish({ repo: 'o/r', sha: '0123456789abcdef', pr: 7 }, gh, id => { asked.push(id); return dir; });
    assert.deepEqual(asked, ['11'], 'the reports come from the newer run, not the one that triggered');
    assert.equal(r.run, '11');
    assert.match(posted[0], /actions\/runs\/11\)/);
    const row = posted[0].split('\n').find(l => l.includes('b.test.mjs'));
    assert.match(row, /^\| `a\\\|b\.test\.mjs` \| 3 \| `fast` \|$/, 'the pipe is escaped, the row keeps three cells');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no link, image or HTML can come from report data: every report field renders inside a code span', () => {
  const evil = '[click](https://evil.example) ![i](https://evil.example/p.png) <!-- x --> <b>';
  const md = render([{ ...fast, tier: evil, leg: evil, failed: [{ file: evil, test: evil, code: 1 }], slowest: [{ file: evil, secs: 1 }] }], { ...meta, ok: false, steps: [{ job: evil, name: evil, secs: 3, conclusion: 'failure' }] });
  const outside = md.replace(/`[^`\n]*`/g, '').replace(/\[run\]\(https:\/\/github\.com\/o\/r\/actions\/runs\/9\)/g, '');
  assert.doesNotMatch(outside.replace(/<\/?details>|<summary>|<\/summary>|<!-- studio-ci-bot -->/g, ''), /[[\]!<>]/, 'nothing but our own markup stays outside a code span');
});
