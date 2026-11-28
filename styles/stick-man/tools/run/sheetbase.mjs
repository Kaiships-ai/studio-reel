// The stick-man pixel baseline: the four look sheets rendered at review tier (720x1280) on ONE machine (the Mac Pro: another
// GPU or driver antialiases differently), and a pixel-by-pixel compare of two such captures with a before|after page for
// every cell that differs. The golden fingerprint (test/unit/look-fingerprint.mjs) is the CI half of the same lock.
//   node styles/stick-man/tools/run/sheetbase.mjs capture --out <dir> [--only wardrobe,hair,faces,rig]
//   node styles/stick-man/tools/run/sheetbase.mjs compare --base <dir> --head <dir> --out <page dir> [--any-base]   --any-base: any two captures, the page says "not the baseline"
//   node styles/stick-man/tools/run/sheetbase.mjs baseline --out <dir> [--repeat <dir>]   capture twice (a dir that has a manifest is not recaptured; --repeat defaults to <dir>.repeat, never inside <dir>)
//   node styles/stick-man/tools/run/sheetbase.mjs check --base <dir>
// baseline refuses unless both captures are the same to the byte, then writes test/golden/sheets.json (head, browser, a sha256 per
// image): the one baseline. compare and check refuse a --base whose images or head are not that file's, and compare a --head captured on another Chromium build.
// capture writes <dir>/{wardrobe/c_<i>.png (90 cells), hair/h_<i>.png (110 frames: type=mw, 11 styles x 10 views), faces/faces.png, rig/rig-sheet.jpg},
// Every page draws with a seeded Math.random (STICK_SEED, shot.mjs), so a repeat capture on the same machine is the same to the byte.
// <dir>/SHA (the commit, its merge base with origin/main, the machine, the Chromium build: pixels hold for one build only) and <dir>/manifest.json (a sha256 per file).
// compare exits 1 when any pixel differs and writes <page dir>/index.html + report.json.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { launchGpu } from '../render/pageserver.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SHOT = 'styles/stick-man/tools/render/shot.mjs';
export const SHEETS = {
  wardrobe: { cells: 90, args: dir => [SHOT, '--page', 'styles/stick-man/wardrobe.html', '--frames', '0-89', '--tier', 'review', '--out', path.join(dir, 'c_%d.png')] },
  hair: { cells: 110, args: dir => [SHOT, '--page', 'styles/stick-man/tools/run/hairsheet.html', '--query', 'type=mw', '--frames', '0-109', '--tier', 'review', '--out', path.join(dir, 'h_%d.png')] },
  faces: { cells: 1, args: dir => [SHOT, '--page', 'styles/stick-man/faces.html', '--view', 'a', '--frames', '12', '--tier', 'review', '--out', path.join(dir, 'faces.png')] },
  rig: { cells: 1, args: dir => ['styles/stick-man/tools/gates/rigtest.mjs', '--sheet', dir] },
};
export const GOLDEN_SHEETS = path.join(ROOT, 'test/golden/sheets.json');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const sha256 = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const images = dir => (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter(f => /\.(png|jpe?g)$/i.test(f)).sort() : []);

async function capture(out, only) {
  fs.mkdirSync(out, { recursive: true });
  process.env.STICK_SEED = '1';
  for (const [name, s] of Object.entries(SHEETS)) {
    if (only && !only.includes(name)) continue;
    const dir = path.join(out, name), t0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
    const r = run('node', s.args(dir));
    if (r.status) { console.error(`sheetbase: ${name} failed (exit ${r.status})`); process.exit(1); }
    const n = images(dir).length;
    console.log(`${name}: ${n} images in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (n !== s.cells) { console.error(`sheetbase: ${name} made ${n} images, expected ${s.cells}`); process.exit(1); }
  }
  const files = images(out), browser = await launchGpu(), version = browser.version(); await browser.close();
  fs.writeFileSync(path.join(out, 'SHA'), [`head ${git('rev-parse', 'HEAD')}`, `main ${git('merge-base', 'HEAD', 'origin/main')}`,
    `machine ${os.hostname()}`, `browser chromium ${version}`, `captured ${new Date().toISOString()}`, ''].join('\n'));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(Object.fromEntries(files.map(f => [f, sha256(path.join(out, f))])), null, 1) + '\n');
  console.log(`${files.length} images, ${out}/SHA`);
}

const readSha = d => Object.fromEntries((fs.existsSync(path.join(d, 'SHA')) ? fs.readFileSync(path.join(d, 'SHA'), 'utf8') : '').split('\n').filter(Boolean).map(l => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)]));
const manifest = d => JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8'));

/** Pure: how two captures' manifests differ, one line per image. */
export function repeatFaults(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().filter(f => a[f] !== b[f]).map(f => (!a[f] || !b[f] ? `${f}: in one capture only` : `${f}: ${a[f].slice(0, 12)} then ${b[f].slice(0, 12)}`));
}
/** Why <dir> is not the committed baseline (its images hashed now, its SHA head), [] when it is. */
export function baselineFaults(dir, golden = JSON.parse(fs.readFileSync(GOLDEN_SHEETS, 'utf8'))) {
  const out = [], head = readSha(dir).head, files = images(dir);
  if (head !== golden.head) out.push(`SHA head ${head || '(no SHA file)'}, the baseline is ${golden.head}`);
  for (const f of new Set([...files, ...Object.keys(golden.files)])) {
    if (!golden.files[f]) out.push(`${f}: not in the baseline`); else if (!files.includes(f)) out.push(`${f}: missing`);
    else if (sha256(path.join(dir, f)) !== golden.files[f]) out.push(`${f}: changed since the baseline`);
  }
  return out;
}
/** Pure: the sheets a manifest does not hold in full (SHEETS[name].cells images under <name>/), one line each. */
export function countFaults(m) {
  return Object.entries(SHEETS).map(([name, s]) => [name, s.cells, Object.keys(m).filter(f => f.split(/[\\/]/)[0] === name).length]).filter(([, want, n]) => n !== want).map(([name, want, n]) => `${name}: ${n} images, a full sheet is ${want}`);
}
async function baseline(out, repeat, file = GOLDEN_SHEETS) {
  const rel = path.relative(path.resolve(out), path.resolve(repeat));
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) { console.error(`sheetbase: --repeat ${repeat} is inside --out ${out}: its images would count as the first capture's, no baseline written`); process.exitCode = 1; return; }
  if (path.resolve(out) === path.resolve(repeat) || (fs.existsSync(out) && fs.existsSync(repeat) && fs.realpathSync(out) === fs.realpathSync(repeat))) { console.error(`sheetbase: --repeat is --out (${out}): a baseline needs two captures, no baseline written`); process.exitCode = 1; return; }
  for (const d of [out, repeat]) if (!fs.existsSync(path.join(d, 'manifest.json'))) await capture(d);
  for (const d of [out, repeat]) {   // the images as they are now, not as a manifest once said
    const stale = repeatFaults(manifest(d), Object.fromEntries(images(d).map(f => [f, sha256(path.join(d, f))])));
    if (stale.length) { console.error(`sheetbase: ${d}/manifest.json does not match its images (${stale.length}), no baseline written\n${stale.slice(0, 20).join('\n')}`); process.exitCode = 1; return; }
  }
  for (const d of [out, repeat]) { const short = countFaults(manifest(d)); if (short.length) { console.error(`sheetbase: ${d} is not a full capture, no baseline written\n${short.join('\n')}`); process.exitCode = 1; return; } }
  const bad = repeatFaults(manifest(out), manifest(repeat));
  if (bad.length) { console.error(`sheetbase: repeat differs: ${bad.length} of ${Object.keys(manifest(out)).length} images, no baseline written\n${bad.slice(0, 20).join('\n')}`); process.exitCode = 1; return; }
  const S = readSha(out), R = readSha(repeat);
  for (const [d, X] of [[out, S], [repeat, R]]) for (const k of ['head', 'browser']) if (!X[k]) { console.error(`sheetbase: ${d}/SHA names no ${k}, no baseline written`); process.exitCode = 1; return; }
  fs.writeFileSync(file, JSON.stringify({ head: S.head, main: S.main, machine: S.machine, browser: S.browser, captured: S.captured, repeat: { head: R.head, captured: R.captured, same: true }, files: manifest(out) }, null, 1) + '\n');
  console.log(`baseline: ${Object.keys(manifest(out)).length} images the same in both captures, ${path.relative(ROOT, file)} written`);
}

function pixels(f) {
  const probe = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { capture: true });
  const [w, h] = probe.stdout.trim().split(',').map(Number);
  const r = run('ffmpeg', ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { encoding: 'buffer', stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status) throw new Error(`ffmpeg could not decode ${f}: ${r.stderr}`);
  return { w, h, data: r.stdout };
}
function writePng(f, w, h, data) {
  const r = run('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', f], { input: data, stdio: ['pipe', 'ignore', 'pipe'] });
  if (r.status) throw new Error(`ffmpeg could not write ${f}: ${r.stderr}`);
}
function diffImages(a, b) {
  if (a.w !== b.w || a.h !== b.h) return { px: Math.max(a.w * a.h, b.w * b.h), size: `${a.w}x${a.h} -> ${b.w}x${b.h}` };
  let px = 0; const out = Buffer.alloc(a.data.length);
  for (let i = 0; i < a.data.length; i += 4) {
    const d = a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3];
    if (d) { px++; out[i] = 255; out[i + 1] = 0; out[i + 2] = 0; } else for (let k = 0; k < 3; k++) out[i + k] = b.data[i + k] >> 2;
    out[i + 3] = 255;
  }
  return { px, out };
}
function compare(base, head, out, anyBase = false, golden = JSON.parse(fs.readFileSync(GOLDEN_SHEETS, 'utf8'))) {
  const notBase = anyBase ? [] : baselineFaults(base, golden), hb = readSha(head).browser;
  if (notBase.length) { console.error(`sheetbase: ${base} is not the baseline in test/golden/sheets.json:\n${notBase.slice(0, 20).join('\n')}`); process.exitCode = 2; return; }
  if (!anyBase && hb !== golden.browser) { console.error(`sheetbase: ${head} was captured on ${hb || '(no browser in SHA)'}, the baseline on ${golden.browser}: pixels hold for one build only`); process.exitCode = 2; return; }
  const A = images(base), B = new Set(images(head)), rows = [];
  for (const f of new Set([...A, ...B])) {
    if (!A.includes(f) || !B.has(f)) { rows.push({ file: f, px: null, why: A.includes(f) ? 'missing at head' : 'new at head' }); continue; }
    const fa = path.join(base, f), fb = path.join(head, f);
    if (sha256(fa) === sha256(fb)) continue;
    const pa = pixels(fa), pb = pixels(fb), d = diffImages(pa, pb);
    if (!d.px) continue;
    const slug = f.replace(/[\\/]/g, '_').replace(/\.\w+$/, ''); fs.mkdirSync(path.join(out, 'cells'), { recursive: true });
    fs.copyFileSync(fa, path.join(out, 'cells', `${slug}.before${path.extname(f)}`)); fs.copyFileSync(fb, path.join(out, 'cells', `${slug}.after${path.extname(f)}`));
    if (d.out) writePng(path.join(out, 'cells', `${slug}.diff.png`), pb.w, pb.h, d.out);
    rows.push({ file: f, slug, ext: path.extname(f), px: d.px, share: +(d.px / (pb.w * pb.h)).toFixed(6), size: d.size });
  }
  fs.mkdirSync(out, { recursive: true });
  const shaOf = d => (fs.existsSync(path.join(d, 'SHA')) ? fs.readFileSync(path.join(d, 'SHA'), 'utf8').trim() : '(no SHA file)');
  const report = { base, head, anyBase, baseSha: shaOf(base), headSha: shaOf(head), images: A.length, differ: rows.length, rows };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1) + '\n');
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const cell = r => (r.px == null ? `<section><h2>${esc(r.file)}</h2><p>${esc(r.why)}</p></section>`
    : `<section><h2>${esc(r.file)} · ${r.px} px (${(100 * r.share).toFixed(3)} %)${r.size ? ' · ' + esc(r.size) : ''}</h2><div class="row">`
      + ['before', 'after'].map(k => `<figure><img src="cells/${r.slug}.${k}${r.ext}"><figcaption>${k}</figcaption></figure>`).join('')
      + (r.size ? '' : `<figure><img src="cells/${r.slug}.diff.png"><figcaption>diff</figcaption></figure>`) + '</div></section>');
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Sheet compare</title>
<style>body{font:14px system-ui;margin:16px;background:#f6f6f4;color:#222}pre{background:#fff;padding:8px}.row{display:flex;gap:8px;flex-wrap:wrap}
figure{margin:0}img{width:240px;display:block;background:#ccc}h2{font-size:14px;margin:20px 0 6px}</style>
${anyBase ? '<p><b>not the baseline</b>: --any-base, base is any capture, not test/golden/sheets.json</p>' : ''}<h1>${rows.length ? `${rows.length} of ${A.length} images differ` : `All ${A.length} images match`}</h1>
<pre>base ${esc(report.baseSha)}\nhead ${esc(report.headSha)}</pre>${rows.map(cell).join('\n')}`);
  console.log(`${rows.length} of ${A.length} images differ: ${path.join(out, 'index.html')}`);
  process.exitCode = rows.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const [cmd, ...rest] = process.argv.slice(2), A = {};
  for (let i = 0; i < rest.length; i++) { const k = rest[i].replace(/^--/, ''), v = rest[i + 1]; if (v === undefined || v.startsWith('--')) A[k] = true; else { A[k] = v; i++; } }
  if (cmd === 'capture' && A.out) await capture(path.resolve(A.out), A.only?.split(','));
  else if (cmd === 'compare' && A.base && A.head && A.out) compare(path.resolve(A.base), path.resolve(A.head), path.resolve(A.out), A['any-base'] === true, A.golden ? JSON.parse(fs.readFileSync(path.resolve(A.golden), 'utf8')) : undefined);
  else if (cmd === 'baseline' && A.out) await baseline(path.resolve(A.out), A.repeat ? path.resolve(A.repeat) : path.resolve(A.out) + '.repeat', A.golden ? path.resolve(A.golden) : undefined);
  else if (cmd === 'check' && A.base) { const bad = baselineFaults(path.resolve(A.base)); console.log(bad.length ? `${A.base} is not the baseline:\n${bad.slice(0, 20).join('\n')}` : `${A.base} is the baseline in test/golden/sheets.json`); process.exitCode = bad.length ? 1 : 0; }
  else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\n(?!\/\/)/)[0].replace(/^\/\/ ?/gm, '')); process.exitCode = cmd ? 2 : 0; }
}
