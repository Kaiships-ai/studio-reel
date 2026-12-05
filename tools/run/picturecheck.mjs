import { pathToFileURL } from 'node:url';
import { run } from '../../kit/env.mjs';

export const FLAT = 24;
export const ffmpegArgs = clip => ['-v', 'error', '-i', clip, '-an', '-vf', 'scale=90:160,signalstats,metadata=print:file=-', '-f', 'null', '-'];

export function blankFrames(stats) {
  const lo = [...stats.matchAll(/lavfi\.signalstats\.YMIN=([\d.]+)/g)].map(m => +m[1]);
  const hi = [...stats.matchAll(/lavfi\.signalstats\.YMAX=([\d.]+)/g)].map(m => +m[1]);
  const flat = hi.filter((h, i) => h - lo[i] < FLAT).length;
  return { frames: hi.length, flat, fail: !hi.length || flat * 2 > hi.length };
}

export const verdict = (clip, r) => r.fail
  ? `${clip}: ${r.flat} of ${r.frames} frames are blank (one flat colour): no picture`
  : `${clip}: picture in ${r.frames - r.flat} of ${r.frames} frames`;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const clip = process.argv[2];
  if (!clip || clip.startsWith('-')) { console.error('usage: node tools/run/picturecheck.mjs <clip.mp4>'); process.exit(2); }
  const p = run('ffmpeg', ffmpegArgs(clip), { capture: true });
  if (p.status !== 0) { console.error(`✗ ffmpeg could not read ${clip}: ${p.stderr}`); process.exit(2); }
  const r = blankFrames(p.stdout);
  console.log(`${r.fail ? '✗' : '✓'} ${verdict(clip, r)}`);
  process.exit(r.fail ? 1 : 0);
}
