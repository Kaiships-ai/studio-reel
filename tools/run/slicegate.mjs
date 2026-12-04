#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { run } from '../../kit/env.mjs';

export const SLICE = { frames: '609-926', w: 720, h: 1280, times: [0.6, 2.0, 3.3, 4.4, 5.0, 5.8, 6.5, 7.1, 8.1, 9.6], still_w: 360 };
export const GOLDEN = path.join(os.homedir(), '.claude/orchestrate/dream-studio/b1/c.mp4');
export const PRO = { host: 'pro', repo: 'studio-reel-pro', poll_s: 15, timeout_min: 20 };
const BUILT = ['reel.js', 'reel2.js', 'storyboard.json', 'oneline.json'], VO = ['vo/words.json', 'vo/script.json', 'vo/vo.wav'];
export const REVIEWER = (dir, line) => `You are a visual-only reviewer. Look only at ${dir}/blind/X1.jpg, X2.jpg (clip X) and Y1.jpg, Y2.jpg (clip Y) in that folder; open nothing else: the same moments, left to right, row 1 then row 2. The narration: "${line}". Which clip shows the action the line says happens on screen better? Reply VERDICT: X better, Y better or equal; one line per narrated action (what X shows, what Y shows); the biggest thing the weaker one lacks.`;

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const sh = (cmd, args, t = 300) => { const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: t * 1000 }); if (r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 2).join(' ')}: ${(r.stderr || r.error?.message || '').slice(0, 400)}`); return r.stdout; };
const ssh = (cmd, t) => sh('ssh', [PRO.host, `export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd ~/${PRO.repo} && ${cmd}`], t);
const ff = args => { const r = run('ffmpeg', ['-v', 'error', '-y', ...args], { capture: true }); if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr.slice(0, 300)}`); };

export function stills(mp4, golden, out) {
  if (!fs.existsSync(golden)) throw new Error(`no golden master at ${golden} (--golden <b.mp4>)`);
  const blind = path.join(out, 'blind'); fs.rmSync(blind, { recursive: true, force: true }); fs.mkdirSync(blind, { recursive: true });
  const machineIsX = Math.random() < 0.5, [X, Y] = machineIsX ? [mp4, golden] : [golden, mp4];
  for (const [tag, src] of [['X', X], ['Y', Y]]) {
    const one = SLICE.times.map((t, i) => { const f = path.join(blind, `${tag}_${i}.jpg`); ff(['-ss', String(t), '-i', src, '-frames:v', '1', '-vf', `scale=${SLICE.still_w}:-1`, f]); return f; });
    const half = Math.ceil(one.length / 2);
    for (const [k, part] of [[1, one.slice(0, half)], [2, one.slice(half)]]) ff([...part.flatMap(f => ['-i', f]), '-filter_complex', `hstack=inputs=${part.length}`, path.join(blind, `${tag}${k}.jpg`)]);
    one.forEach(f => fs.rmSync(f));
  }
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify({ X: machineIsX ? 'machine' : 'golden', Y: machineIsX ? 'golden' : 'machine', machine: mp4, golden }) + '\n');
}

function render() {
  const film = arg('film'), sha = arg('sha'), frames = arg('frames', SLICE.frames);
  if (!film || !/^[0-9a-f]{40}$/.test(sha || '')) { console.error('render needs --film films/<f> and --sha <40-hex pushed sha>'); process.exit(2); }
  const slug = path.basename(film), id = arg('id', `slice-${slug}-${Date.now() % 1e6}`);
  if (![slug, id].every(x => /^[\w.-]+$/.test(x)) || !/^\d+-\d+$/.test(frames)) { console.error('film name and job id are letters, digits, . _ -; --frames is a-b'); process.exit(2); }
  const out = path.resolve(arg('out', path.join(film, 'review/slicegate')));
  const dest = `${PRO.host}:${PRO.repo}/films/${slug}/`;
  ssh(`mkdir -p films/${slug}/vo`, 60);
  sh('rsync', ['-a', ...BUILT.map(f => path.join(film, f)).filter(f => fs.existsSync(f)), dest]);
  sh('rsync', ['-a', ...VO.map(f => path.join(film, f)), `${dest}vo/`], 600);
  const job = `films/${slug}/jobs/${id}`;
  ssh(`git fetch -q origin ${sha} && node tools/run/projob.mjs add --id ${id} --kind gpu --sha ${sha} --film ${slug} --timeout ${PRO.timeout_min} --by slicegate -- node styles/stick-man/tools/render/shot.mjs --film films/${slug} --frames ${frames} --mp4 {out}/slice.mp4 --w ${SLICE.w} --h ${SLICE.h}`, 120);
  const t0 = Date.now();
  for (;;) {
    const s = ssh(`test -e ${job}/DONE && echo DONE; test -e ${job}/FAILED && echo FAILED; true`, 30).trim();
    if (s === 'FAILED') { console.error(`render failed: ${PRO.host}:~/${PRO.repo}/${job}`); process.exit(1); }
    if (s === 'DONE') break;
    if (Date.now() - t0 > (PRO.timeout_min + 5) * 60e3) { console.error('render timed out'); process.exit(1); }
    spawnSync('sleep', [String(PRO.poll_s)]);
  }
  fs.mkdirSync(out, { recursive: true });
  sh('rsync', ['-a', `${PRO.host}:${PRO.repo}/${job}/out/slice.mp4`, path.join(out, 'slice.mp4')], 600);
  stills(path.join(out, 'slice.mp4'), arg('golden', GOLDEN), out);
  console.log(`${out}/slice.mp4\n${REVIEWER(out, '<the slice\'s narration>')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2];
  if (cmd === 'render') render();
  else if (cmd === 'stills') { const out = path.resolve(arg('out')); stills(path.resolve(arg('mp4')), path.resolve(arg('golden', GOLDEN)), out); console.log(REVIEWER(out, '<the slice\'s narration>')); }
  else { console.error('usage: slicegate.mjs render --film films/<f> --sha <sha> [--frames 609-926] [--out dir] | stills --mp4 <m.mp4> [--golden b.mp4] --out <dir>: the 10 s slice on the Pro, then blind X/Y stills against the golden master (key.json says which is the machine; the reviewer never sees it)'); process.exit(2); }
}
