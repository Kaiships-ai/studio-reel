import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { fileURLToPath } from 'node:url';
import { moments, narration, verdictLine, writeReceipt, SLICE, LINE, RECEIPT } from '../../tools/run/slicegate.mjs';
import { slicecheck, touches, stillKey } from '../../tools/run/slicecheck.mjs';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/regress/bulls', f), 'utf8'));

test('the blind gate shows every staged verb of the slice at its word frame, at least SLICE.min moments (the old fixed times missed them)', () => {
  const B = buildFilm(read('plan.json'), read('words.json'), 'b', 30, readRecipe('ricksclips').recipe.layers, { captions: 'word' });
  const [a, b] = SLICE.frames.split('-').map(Number), staged = B.staging.filter(r => !r.skipped && r.f >= a && r.f <= b), ms = moments(B.staging);
  assert.ok(staged.length >= 6 && ms.length >= SLICE.min);
  for (const r of staged) assert.ok(ms.some(m => Math.abs(m.f - r.f) <= SLICE.merge_f && m.what.includes(`on "${r.word}"`)), `${r.line} ${r.verb} on "${r.word}" f${r.f} is shown`);
  assert.ok(ms.every(m => Math.abs(m.t - (m.f - a) / 30) < 0.05));
  const fixed = SLICE.fill.map(t => a + Math.round(t * 30));
  assert.ok(staged.some(r => !fixed.some(f => Math.abs(f - r.f) <= SLICE.merge_f)), 'control: the fixed times miss a staged verb');
  const few = moments([{ line: 'L1', who: 'bull', verb: 'charge', word: 'x', f: a + 30 }]);
  assert.equal(few.length, SLICE.min, 'one verb: filled up to SLICE.min');
  assert.match(narration(read('plan.json'), B.staging), /^The bull walks right past .* The laughing stops\.$/, 'the reviewer hears the lines staged in the slice');
});

test('the verdict line: X and Y turned into machine and golden through each key', () => {
  const keys = { b: { X: 'golden', Y: 'machine' }, c: { X: 'machine', Y: 'golden' } };
  const line = verdictLine('regress-0123456789ab-1200', { b: 'X better', c: 'X better' }, keys);
  assert.equal(line, 'Slice gate: projob regress-0123456789ab-1200 · vs b: golden better · vs c: machine better');
  assert.match(line, LINE);
  assert.throws(() => verdictLine('regress-0123456789ab-1200', { b: 'better', c: 'equal' }, keys));
});

const SHA = '0123456789abcdef0123456789abcdef01234567';
const fakeGit = ({ known = [SHA], mine = [SHA], after = [] } = {}) => a => {
  if (a[0] === 'rev-parse') { const s = known.find(k => k.startsWith(a[3].replace('^{commit}', ''))); if (!s) throw new Error('unknown'); return s + '\n'; }
  if (a[0] === 'merge-base') { if (!mine.includes(a[2])) throw new Error('not an ancestor'); return ''; }
  if (a[0] === 'log') return after.join('\n');
  throw new Error(a.join(' '));
};
const JPG = n => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from(`still ${n}`), Buffer.from([0xff, 0xd9])]);
const receipt = (sha, answers = { b: 'X better', c: 'Y better' }, hhmm = '2310') => {
  const id = `regress-${sha.slice(0, 12)}-${hhmm}`, out = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-out-')), at = fs.mkdtempSync(path.join(os.tmpdir(), 'slice-rc-'));
  for (const [g, key] of [['b', { X: 'golden', Y: 'machine' }], ['c', { X: 'golden', Y: 'machine' }]]) {
    fs.mkdirSync(path.join(out, g, 'blind'), { recursive: true });
    for (const t of ['X1', 'Y1', 'X2', 'Y2']) fs.writeFileSync(path.join(out, g, 'blind', `${t}.jpg`), JPG(g + t));
    fs.writeFileSync(path.join(out, g, 'key.json'), JSON.stringify({ ...key, machine: '/abs/slice.mp4' }));
  }
  writeReceipt(at, out, { id, sha }, answers);
  fs.rmSync(out, { recursive: true, force: true });
  const files = Object.fromEntries(fs.readdirSync(at, { recursive: true }).filter(f => fs.statSync(path.join(at, f)).isFile()).map(f => [`${RECEIPT}/${id}/${f}`, fs.readFileSync(path.join(at, f))]));
  fs.rmSync(at, { recursive: true, force: true });
  return files;
};
const blobOf = files => p => files[p] ?? null;
const body = `## Summary\n\nSlice gate: projob regress-${SHA.slice(0, 12)}-2310 · vs b: golden better · vs c: machine better\n`;

test('slicecheck: a pipeline change needs the verdict line, rendered at a commit of the branch with no pipeline change after it', () => {
  const pipe = ['styles/stick-man/tools/run/oneline-camera.mjs'], docs = ['docs/x.md', 'tools/run/ciwait.mjs'];
  assert.deepEqual(touches(docs), []);
  assert.equal(slicecheck(docs, '', fakeGit()), null, 'no pipeline file: not needed');
  const rc = receipt(SHA);
  assert.equal(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(rc)), null);
  assert.match(slicecheck(pipe, 'no line here', fakeGit()), /has no line "Slice gate/);
  assert.match(slicecheck(pipe, body.replace('machine better', 'great'), fakeGit()), /has no line/);
  assert.match(slicecheck(pipe, body, fakeGit({ known: [] })), /no commit/);
  assert.match(slicecheck(pipe, body, fakeGit({ mine: [] })), /not a commit of this branch/);
  assert.match(slicecheck(pipe, body, fakeGit({ after: ['styles/stick-man/kit/fx/creature.js'] })), /pipeline changed after it/);
  assert.equal(slicecheck(pipe, body, fakeGit({ after: ['docs/notes.md'] }), 'origin/main', blobOf(rc)), null, 'a later docs commit keeps the verdict');
});

test('slicecheck: the line counts only with its receipt in the branch, the blind stills and keys it names by sha256 (control: a hand-typed line)', () => {
  const pipe = ['styles/stick-man/kit/x.js'], rc = receipt(SHA), at = `${RECEIPT}/regress-${SHA.slice(0, 12)}-2310`;
  assert.match(slicecheck(pipe, body, fakeGit()), /no .*receipt\.json in this branch: a typed line has no render behind it/, 'control: the hand-typed line of the old check fails');
  assert.equal(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(rc)), null);
  const edit = (f, b) => blobOf({ ...rc, [`${at}/${f}`]: b });
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', edit('b/X1.jpg', JPG('another picture'))), /b\/X1\.jpg does not match the sha256/);
  const R = JSON.parse(rc[`${at}/receipt.json`]);
  const withR = r => edit('receipt.json', Buffer.from(JSON.stringify(r)));
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, files: { ...R.files, 'b/X9.jpg': 'f'.repeat(64) } })), /X9\.jpg is not in this branch/);
  const text = Buffer.from('not a picture'), hash = createHash('sha256').update(text).digest('hex');
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf({ ...rc, [`${at}/b/X1.jpg`]: text, [`${at}/receipt.json`]: Buffer.from(JSON.stringify({ ...R, files: { ...R.files, 'b/X1.jpg': hash } })) })), /b\/X1\.jpg is not a JPEG/);
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, sha: SHA.replace('0', 'f') })), /the receipt is for/);
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, b: 'Y better' })), /not the one its receipt's answers and keys give \(".*vs b: machine better/, 'the line says golden better vs b, the reviewer answered machine');
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, b: null })), /the receipt's answers/);
  const noC = Object.fromEntries(Object.entries(R.files).filter(([f]) => !f.startsWith('c/Y')));
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, files: noC })), /no c\/Y\*\.jpg still/);
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', edit('receipt.json', text)), /is not JSON/);
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', withR({ ...R, id: 'regress-000000000000-0000' })), /the receipt is for regress-000000000000-0000/);
  assert.match(slicecheck(pipe, body + body, fakeGit(), 'origin/main', blobOf(rc)), /2 "Slice gate:" lines/);
});

test('slicecheck: another commit\'s receipt copied and its id and sha edited fails (control: the copy+sed of review 1)', () => {
  const OTHER = 'fedcba9876543210fedcba9876543210fedcba98', theirs = receipt(OTHER), pipe = ['styles/stick-man/kit/x.js'];
  const from = `${RECEIPT}/regress-${OTHER.slice(0, 12)}-2310`, to = `${RECEIPT}/regress-${SHA.slice(0, 12)}-2310`;
  const copy = Object.fromEntries(Object.entries(theirs).map(([f, b]) => [f.replace(from, to), f.endsWith('receipt.json') ? Buffer.from(b.toString().replaceAll(OTHER, SHA).replaceAll(OTHER.slice(0, 12), SHA.slice(0, 12))) : b]));
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(copy)), /key\.json was written for regress-fedcba987654-2310/, 'the hashed keys name the other render');
  const R = JSON.parse(copy[`${to}/receipt.json`]), keys = {};
  for (const g of ['b', 'c']) { const k = Buffer.from(JSON.stringify({ ...JSON.parse(copy[`${to}/${g}/key.json`]), id: `regress-${SHA.slice(0, 12)}-2310`, sha: SHA })); copy[`${to}/${g}/key.json`] = k; keys[`${g}/key.json`] = createHash('sha256').update(k).digest('hex'); }
  copy[`${to}/receipt.json`] = Buffer.from(JSON.stringify({ ...R, files: { ...R.files, ...keys } }));
  const seen = new Map(Object.entries(theirs).filter(([f]) => f.endsWith('.jpg')).map(([, b]) => [stillKey(b), `regress-${OTHER.slice(0, 12)}-2310`]));
  assert.equal(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(copy)), null, 'with the keys rewritten too, only the base scan can tell');
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(copy), seen), /these stills belong to regress-fedcba987654-2310/);
  const R2 = JSON.parse(copy[`${to}/receipt.json`]), files = { ...R2.files };
  for (const f of Object.keys(files).filter(f => f.endsWith('.jpg'))) { const b = Buffer.concat([copy[`${to}/${f}`], Buffer.from('x')]); copy[`${to}/${f}`] = b; files[f] = createHash('sha256').update(b).digest('hex'); }
  copy[`${to}/receipt.json`] = Buffer.from(JSON.stringify({ ...R2, files }));
  assert.match(slicecheck(pipe, body, fakeGit(), 'origin/main', blobOf(copy), seen), /these stills belong to/, 'control: a byte appended after each still\'s end marker is the same still');
});

test('slicecheck CLI: a receipt on main copied to a PR branch with its text edited fails on the base scan', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slicecli-')), git = a => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: noGitEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const put = (f, b) => { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), b); };
  const commit = m => { git(['add', '-A']); git(['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', m]); return git(['rev-parse', 'HEAD']).trim(); };
  try {
    git(['init', '-q', '-b', 'main']); put('README.md', 'a');
    const old = commit('a');
    for (const [f, b] of Object.entries(receipt(old))) put(f, b);
    commit('receipt on main'); git(['checkout', '-qb', 'pr']);
    const cam = 'styles/stick-man/tools/run/oneline-camera.mjs'; put(cam, '1');
    const head = commit('pipe'), from = `${RECEIPT}/regress-${old.slice(0, 12)}-2310`, to = `${RECEIPT}/regress-${head.slice(0, 12)}-2310`;
    fs.mkdirSync(path.join(dir, RECEIPT), { recursive: true }); fs.cpSync(path.join(dir, from), path.join(dir, to), { recursive: true });
    const keys = {};
    for (const g of ['b', 'c']) { const f = path.join(dir, to, g, 'key.json'), k = Buffer.from(JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), id: path.basename(to), sha: head })); fs.writeFileSync(f, k); keys[`${g}/key.json`] = createHash('sha256').update(k).digest('hex'); }
    const R = JSON.parse(fs.readFileSync(path.join(dir, to, 'receipt.json'), 'utf8'));
    fs.writeFileSync(path.join(dir, to, 'receipt.json'), JSON.stringify({ ...R, id: path.basename(to), sha: head, files: { ...R.files, ...keys } }));
    commit('copied receipt');
    const line = `Slice gate: projob regress-${head.slice(0, 12)}-2310 · vs b: golden better · vs c: machine better`;
    let out = '', code = 0;
    try { out = execFileSync('node', [path.join(ROOT, 'tools/run/slicecheck.mjs'), '--base', 'main', '--body', line], { cwd: dir, encoding: 'utf8', env: noGitEnv() }); } catch (e) { code = e.status; out = e.stdout; }
    assert.equal(code, 1, out);
    assert.match(out, new RegExp(`these stills belong to regress-${old.slice(0, 12)}-2310`));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('slicecheck on a real repository: the verdict holds over a later docs commit and a merge of the base, not over a later pipeline commit', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slicecheck-')), git = a => execFileSync('git', a, { cwd: dir, encoding: 'utf8', env: noGitEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const put = (f, s) => { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const commit = (f, s) => { put(f, s); git(['add', '-A']); git(['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', f]); return git(['rev-parse', 'HEAD']).trim(); };
  try {
    git(['init', '-q', '-b', 'main']); commit('README.md', 'a');
    git(['checkout', '-qb', 'pr']);
    const cam = 'styles/stick-man/tools/run/oneline-camera.mjs', rendered = commit(cam, '1');
    const line = sha => `Slice gate: projob regress-${sha.slice(0, 12)}-0100 · vs b: golden better · vs c: machine better`;
    for (const [f, b] of Object.entries(receipt(rendered, { b: 'X better', c: 'Y better' }, '0100'))) put(f, b);
    commit('docs/a.md', 'x');
    const blob = p => { try { return execFileSync('git', ['cat-file', 'blob', `HEAD:${p}`], { cwd: dir, env: noGitEnv(), stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
    git(['checkout', '-q', 'main']); commit('styles/stick-man/kit/x.js', 'main moved'); git(['checkout', '-q', 'pr']);
    git(['-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-edit', 'main']);
    assert.equal(slicecheck([cam], line(rendered), git, 'main', blob), null, 'a later docs commit and a merge of main keep the verdict');
    assert.match(slicecheck([cam], line(rendered), git, 'main'), /a typed line has no render behind it/, 'control: the same line without its committed receipt');
    git(['checkout', '-q', 'main']); const foreign = commit('styles/stick-man/kit/y.js', 'z'); git(['checkout', '-q', 'pr']);
    assert.match(slicecheck([cam], line(foreign), git, 'main'), /not a commit of this branch/);
    assert.match(slicecheck([cam], line('fedcba987654' + '0'.repeat(28)), git, 'main'), /no commit/);
    commit(cam, '2');
    assert.match(slicecheck([cam], line(rendered), git, 'main'), /pipeline changed after it/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('checks.yml runs slicecheck on pull requests, with the base and the PR number', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/checks.yml'), 'utf8'), step = y.slice(y.indexOf("- name: 'Slice gate"));
  assert.ok(y.includes("- name: 'Slice gate"), 'the step exists');
  assert.match(step.split(/\n\s+- name:/)[0], /if: github\.event_name == 'pull_request'[\s\S]*node tools\/run\/slicecheck\.mjs --base "origin\/\$\{\{ github\.base_ref \}\}" --pr \$\{\{ github\.event\.pull_request\.number \}\}/);
});
