// test/clean-install.mjs: what a buyer does, start to finish, in a folder that came out of a zip.
// The folder must not be a git checkout (the bug this test exists for: an installer that only trusted git).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { blankFrames, ffmpegArgs, verdict } from '../tools/run/picturecheck.mjs';

const dir = resolve(process.argv[2] || '');
const fail = m => { console.error(`✗ ${m}`); process.exit(1); };
if (!existsSync(join(dir, 'pixi.toml'))) fail(`no pixi.toml in ${dir}: pass the unzipped folder`);
if (existsSync(join(dir, '.git'))) fail(`${dir} is a git checkout; unzip the release into a clean folder`);
const step = (label, args, { timeout = 30 * 60e3, env = {} } = {}) => {
  const t = Date.now();
  console.log(`\n=== ${label}: pixi ${args.join(' ')}`);
  const r = spawnSync('pixi', args, { cwd: dir, stdio: 'inherit', timeout, env: { ...process.env, PIXI_NO_TELEMETRY: '1', ...env } });
  const s = ((Date.now() - t) / 1000).toFixed(0);
  if (r.error) fail(`${label}: ${r.error.message}`);
  if (r.status !== 0) fail(`${label} failed after ${s} s (exit ${r.status})`);
  console.log(`✓ ${label} (${s} s)`);
  return +s;
};

step('install', ['run', 'studio', 'install']);
step('doctor', ['run', 'studio', 'doctor']);
const again = step('install again (must be a no-op)', ['run', 'studio', 'install']);
if (again > 60) fail(`the second install took ${again} s: it should skip everything`);
step('the stick-man sample', ['run', 'node', 'styles/stick-man/tools/pack/new.mjs', '--sample']);
const clip = 'films/stick-sample/out/ci.mp4';
step('render 2 s of it', ['run', 'node', 'styles/stick-man/tools/pack/render.mjs', '--film', 'films/stick-sample', '--size', '540', '--frames', '0-59', '--mp4', clip]);
const probe = spawnSync('pixi', ['run', 'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,nb_frames', '-of', 'csv=p=0', clip], { cwd: dir, encoding: 'utf8', env: { ...process.env, PIXI_NO_TELEMETRY: '1' } });
const streams = (probe.stdout || '').trim().split('\n');
if (!streams.some(l => l.startsWith('video,540,960,60'))) fail(`${clip} is not 60 frames of 540x960 video: ${probe.stdout}${probe.stderr}`);
if (!streams.some(l => l.startsWith('audio'))) fail(`${clip} has no audio: ${probe.stdout}`);
console.log(`✓ ${clip}: ${streams.join(' · ')}`);
const pic = blankFrames(spawnSync('pixi', ['run', 'ffmpeg', ...ffmpegArgs(clip)], { cwd: dir, encoding: 'utf8', env: { ...process.env, PIXI_NO_TELEMETRY: '1' } }).stdout || '');
if (pic.fail) fail(verdict(clip, pic));
console.log(`✓ ${verdict(clip, pic)}`);
console.log(`\n✓ clean install passed in ${dir}`);
