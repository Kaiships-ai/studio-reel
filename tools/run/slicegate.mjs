#!/usr/bin/env node
// The bulls slice gate: frames 609-926 of the bulls film rendered on the Pro, then blind X/Y stills against a golden master at
// every staged verb's word frame (key.json says which is the machine; the reviewer never sees it).
//   render  --film films/<f> --sha <sha>: a film built on this machine, rendered on the Pro
//   regress --sha <sha>: the fixed bulls plan built and rendered on the Pro at <sha>, stills against b.mp4 and c.mp4; then
//   verdict --out <dir> --b <X better|Y better|equal> --c <...>: the reviewer's answers, the PR body's line
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../../kit/env.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SLICE = { frames: '609-926', w: 720, h: 1280, min: 6, fill: [0.6, 2.0, 3.3, 4.4, 5.0, 5.8, 6.5, 7.1, 8.1, 9.6], per_row: 4, still_w: 300, merge_f: 3 };
const B1 = path.join(os.homedir(), '.claude/orchestrate/dream-studio/b1');
export const GOLDEN = { b: path.join(B1, 'b.mp4'), c: path.join(B1, 'c.mp4') };
export const PRO = { host: 'pro', repo: 'studio-reel-pro', poll_s: 15, timeout_min: 20 };
export const FIXTURE = 'test/fixtures/regress/bulls';
export const RECEIPT = '.reviews/slice';
export const LINE = /^Slice gate: projob (regress-([0-9a-f]{12})-\d{4}) · vs b: (machine better|golden better|equal) · vs c: (machine better|golden better|equal)$/m;
export const narration = (plan, rows, frames = SLICE.frames) => { const [a, b] = frames.split('-').map(Number), ids = new Set(rows.filter(r => r.f >= a && r.f <= b).map(r => r.line)); return (plan.lines || []).filter(l => ids.has(l.id)).map(l => l.text).join(' '); };
const BUILT = ['reel.js', 'reel2.js', 'storyboard.json', 'oneline.json'], VO = ['vo/words.json', 'vo/script.json', 'vo/vo.wav'];

export const REVIEWER = (dir, line, moments) => `You are a visual-only reviewer. Look only at the files ${dir}/blind/X*.jpg (clip X) and ${dir}/blind/Y*.jpg (clip Y); open nothing else. Both show the same moments, left to right, row by row:\n${moments.map((m, i) => `  ${i + 1}. ${m.what}`).join('\n')}\nThe narration: "${line}". Which clip shows each of these actions on screen better? Reply VERDICT: X better, Y better or equal; one line per moment (what X shows, what Y shows); the biggest thing the weaker one lacks.`;

/** the moments the reviewer sees: every staged verb's word frame inside the slice (two within SLICE.merge_f frames are one),
 *  filled from SLICE.fill up to SLICE.min; [{ t (s from the slice's start), f, what }] */
export function moments(rows, frames = SLICE.frames) {
  const [a, b] = frames.split('-').map(Number), out = [];
  for (const r of [...rows].filter(q => !q.skipped && q.f >= a && q.f <= b).sort((p, q) => p.f - q.f)) {
    const what = `${r.who} ${r.verb}${r.target ? ` ${r.target}` : ''} on "${r.word}" (${r.line})`, near = out.find(m => Math.abs(m.f - r.f) <= SLICE.merge_f);
    if (near) near.what += `; ${what}`; else out.push({ f: r.f, t: +((r.f - a) / 30).toFixed(3), what });
  }
  for (const t of SLICE.fill) {
    if (out.length >= SLICE.min) break;
    const f = a + Math.round(t * 30);
    if (!out.some(m => Math.abs(m.f - f) <= SLICE.merge_f)) out.push({ f, t, what: `no staged verb (${t} s)` });
  }
  return out.sort((p, q) => p.f - q.f);
}

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const sh = (cmd, args, t = 300) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: t * 1000 }); if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 2).join(' ')}: ${(r.stderr || r.error?.message || '').slice(0, 400)}`); return r.stdout; };
const ssh = (cmd, t) => sh('ssh', [PRO.host, `export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd ~/${PRO.repo} && ${cmd}`], t);
const ff = args => { const r = run('ffmpeg', ['-v', 'error', '-y', ...args], { capture: true }); if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr.slice(0, 300)}`); };

export function stills(mp4, golden, out, ms) {
  if (!fs.existsSync(golden)) throw new Error(`no golden master at ${golden}`);
  const blind = path.join(out, 'blind'); fs.rmSync(blind, { recursive: true, force: true }); fs.mkdirSync(blind, { recursive: true });
  const machineIsX = Math.random() < 0.5, [X, Y] = machineIsX ? [mp4, golden] : [golden, mp4];
  for (const [tag, src] of [['X', X], ['Y', Y]]) {
    const one = ms.map((m, i) => { const f = path.join(blind, `${tag}_${i}.jpg`); ff(['-ss', String(m.t), '-i', src, '-frames:v', '1', '-vf', `scale=${SLICE.still_w}:-1`, f]); return f; });
    for (let k = 0; k * SLICE.per_row < one.length; k++) {
      const part = one.slice(k * SLICE.per_row, (k + 1) * SLICE.per_row);
      ff([...part.flatMap(f => ['-i', f]), '-filter_complex', part.length > 1 ? `hstack=inputs=${part.length}` : 'null', path.join(blind, `${tag}${k + 1}.jpg`)]);
    }
    one.forEach(f => fs.rmSync(f));
  }
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify({ X: machineIsX ? 'machine' : 'golden', Y: machineIsX ? 'golden' : 'machine', machine: mp4, golden, moments: ms }) + '\n');
}

async function slice() {
  const film = arg('film'), out = arg('out');
  const { buildFilm } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const { readRecipe } = await import('../../styles/stick-man/tools/run/recipe.mjs');
  const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, FIXTURE, f), 'utf8'));
  const plan = read('plan.json'), words = read('words.json'), dir = path.join(ROOT, film);
  const B = buildFilm(plan, words, path.basename(film), 30, readRecipe('ricksclips').recipe.layers, { captions: 'word' });
  fs.mkdirSync(path.join(dir, 'vo'), { recursive: true });
  for (const [f, t] of Object.entries(B.files)) fs.writeFileSync(path.join(dir, f), t);
  fs.writeFileSync(path.join(dir, 'storyboard.json'), JSON.stringify({ ...B.storyboard, ...read('storyboard.json') }, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'vo/words.json'), JSON.stringify(words) + '\n');
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', String((B.end + 1) / 30 + 1), path.join(dir, 'vo/vo.wav')]);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'staging.json'), JSON.stringify(B.staging || []) + '\n');
  const r = run('node', ['styles/stick-man/tools/render/shot.mjs', '--film', film, '--frames', SLICE.frames, '--mp4', path.join(out, 'slice.mp4'), '--w', String(SLICE.w), '--h', String(SLICE.h)], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

function waitJob(job) {
  const t0 = Date.now();
  for (;;) {
    const s = ssh(`test -e ${job}/DONE && echo DONE; test -e ${job}/FAILED && echo FAILED; true`, 30).trim();
    if (s === 'FAILED') { console.error(`render failed: ${PRO.host}:~/${PRO.repo}/${job}`); process.exit(1); }
    if (s === 'DONE') return;
    if (Date.now() - t0 > (PRO.timeout_min + 5) * 60e3) { console.error('render timed out'); process.exit(1); }
    spawnSync('sleep', [String(PRO.poll_s)]);
  }
}

const shaOk = sha => /^[0-9a-f]{40}$/.test(sha || '');

function regress() {
  const sha = arg('sha');
  if (!shaOk(sha)) { console.error('regress needs --sha <40-hex sha pushed to origin>'); process.exit(2); }
  const hhmm = new Date().toTimeString().slice(0, 5).replace(':', ''), id = `regress-${sha.slice(0, 12)}-${hhmm}`, film = `rg-${sha.slice(0, 12)}-${hhmm}`;
  const out = path.resolve(arg('out', path.join(os.homedir(), '.claude/orchestrate/dream-studio/regress', id)));
  ssh(`git fetch -q origin ${sha} && node tools/run/projob.mjs add --id ${id} --kind gpu --sha ${sha} --film ${film} --timeout ${PRO.timeout_min} --by slicegate -- node tools/run/slicegate.mjs slice --film films/${film} --out {out}`, 120);
  console.log(`[slicegate] ${id} queued on the Pro (gpu)`);
  const job = `films/${film}/jobs/${id}`;
  waitJob(job);
  fs.mkdirSync(out, { recursive: true });
  for (const f of ['slice.mp4', 'staging.json']) sh('rsync', ['-a', `${PRO.host}:${PRO.repo}/${job}/out/${f}`, path.join(out, f)], 600);
  const ms = moments(JSON.parse(fs.readFileSync(path.join(out, 'staging.json'), 'utf8')));
  for (const [g, mp4] of Object.entries(GOLDEN)) stills(path.join(out, 'slice.mp4'), mp4, path.join(out, g), ms);
  fs.writeFileSync(path.join(out, 'verdict.json'), JSON.stringify({ id, sha, moments: ms, b: null, c: null }, null, 1) + '\n');
  const said = narration(JSON.parse(fs.readFileSync(path.join(ROOT, FIXTURE, 'plan.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(out, 'staging.json'), 'utf8')));
  for (const g of Object.keys(GOLDEN)) console.log(`\n[slicegate] reviewer prompt vs ${g}.mp4 (a fresh visual-only reviewer):\n${REVIEWER(path.join(out, g), said, ms)}`);
  console.log(`\nthen: node tools/run/slicegate.mjs verdict --out ${out} --b "<X better|Y better|equal>" --c "<...>"`);
}

export function verdictLine(id, answers, keys) {
  const say = (a, k) => { const m = /^(X better|Y better|equal)$/.exec(a || ''); if (!m) throw new Error(`a verdict is "X better", "Y better" or "equal", not "${a}"`); return a === 'equal' ? 'equal' : `${keys[k][a[0]]} better`; };
  return `Slice gate: projob ${id} · vs b: ${say(answers.b, 'b')} · vs c: ${say(answers.c, 'c')}`;
}

export function writeReceipt(at, out, V, answers) {
  fs.rmSync(at, { recursive: true, force: true });
  const files = {};
  for (const g of Object.keys(GOLDEN)) {
    fs.mkdirSync(path.join(at, g), { recursive: true });
    const blind = fs.readdirSync(path.join(out, g, 'blind')).filter(f => /^[XY]\d+\.jpg$/.test(f)).map(f => [path.join(out, g, 'blind', f), `${g}/${f}`]);
    const { X, Y } = JSON.parse(fs.readFileSync(path.join(out, g, 'key.json'), 'utf8'));
    for (const [src, rel] of [...blind, [Buffer.from(JSON.stringify({ X, Y, id: V.id, sha: V.sha }) + '\n'), `${g}/key.json`]]) {
      const b = Buffer.isBuffer(src) ? src : fs.readFileSync(src); fs.writeFileSync(path.join(at, rel), b);
      files[rel] = createHash('sha256').update(b).digest('hex');
    }
  }
  fs.writeFileSync(path.join(at, 'receipt.json'), JSON.stringify({ id: V.id, sha: V.sha, ...answers, files }, null, 1) + '\n');
  return at;
}

function verdict() {
  const out = path.resolve(arg('out')), V = JSON.parse(fs.readFileSync(path.join(out, 'verdict.json'), 'utf8'));
  const keys = Object.fromEntries(Object.keys(GOLDEN).map(g => [g, JSON.parse(fs.readFileSync(path.join(out, g, 'key.json'), 'utf8'))]));
  const line = verdictLine(V.id, { b: arg('b'), c: arg('c') }, keys);
  fs.writeFileSync(path.join(out, 'verdict.json'), JSON.stringify({ ...V, b: arg('b'), c: arg('c'), line }, null, 1) + '\n');
  const at = writeReceipt(path.join(ROOT, RECEIPT, V.id), out, V, { b: arg('b'), c: arg('c') });
  console.log(`${line}\ncommit ${path.relative(ROOT, at)} and put the line in the PR body, then re-run the PR's checks job (an edited body starts no run): gh run rerun <run id> --failed`);
}

function render() {
  const film = arg('film'), sha = arg('sha'), frames = arg('frames', SLICE.frames);
  if (!film || !shaOk(sha)) { console.error('render needs --film films/<f> and --sha <40-hex pushed sha>'); process.exit(2); }
  const slug = path.basename(film), id = arg('id', `slice-${slug}-${Date.now() % 1e6}`);
  if (![slug, id].every(x => /^[\w.-]+$/.test(x)) || !/^\d+-\d+$/.test(frames)) { console.error('film name and job id are letters, digits, . _ -; --frames is a-b'); process.exit(2); }
  const out = path.resolve(arg('out', path.join(film, 'review/slicegate')));
  const dest = `${PRO.host}:${PRO.repo}/films/${slug}/`;
  ssh(`mkdir -p films/${slug}/vo`, 60);
  sh('rsync', ['-a', ...BUILT.map(f => path.join(film, f)).filter(f => fs.existsSync(f)), dest]);
  sh('rsync', ['-a', ...VO.map(f => path.join(film, f)), `${dest}vo/`], 600);
  const job = `films/${slug}/jobs/${id}`;
  ssh(`git fetch -q origin ${sha} && node tools/run/projob.mjs add --id ${id} --kind gpu --sha ${sha} --film ${slug} --timeout ${PRO.timeout_min} --by slicegate -- node styles/stick-man/tools/render/shot.mjs --film films/${slug} --frames ${frames} --mp4 {out}/slice.mp4 --w ${SLICE.w} --h ${SLICE.h}`, 120);
  waitJob(job);
  fs.mkdirSync(out, { recursive: true });
  sh('rsync', ['-a', `${PRO.host}:${PRO.repo}/${job}/out/slice.mp4`, path.join(out, 'slice.mp4')], 600);
  const L = JSON.parse(fs.readFileSync(path.join(film, 'oneline.json'), 'utf8')), ms = moments(L.staging || [], frames);
  stills(path.join(out, 'slice.mp4'), arg('golden', GOLDEN.c), out, ms);
  console.log(`${out}/slice.mp4\n${REVIEWER(out, narration(L.plan || {}, L.staging || [], frames), ms)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2];
  if (cmd === 'render') render();
  else if (cmd === 'regress') regress();
  else if (cmd === 'slice') await slice();
  else if (cmd === 'verdict') verdict();
  else if (cmd === 'stills') { const out = path.resolve(arg('out')), L = JSON.parse(fs.readFileSync(path.resolve(arg('staged')), 'utf8')), ms = moments(L.staging || []); stills(path.resolve(arg('mp4')), path.resolve(arg('golden', GOLDEN.c)), out, ms); console.log(REVIEWER(out, narration(L.plan || {}, L.staging || []), ms)); }
  else { console.error('usage: slicegate.mjs regress --sha <sha> [--out dir] | verdict --out <dir> --b <X better|Y better|equal> --c <...> | render --film films/<f> --sha <sha> [--frames 609-926] [--out dir] [--golden c.mp4] | stills --mp4 <m.mp4> --staged <oneline.json> [--golden c.mp4] --out <dir>'); process.exit(2); }
}
