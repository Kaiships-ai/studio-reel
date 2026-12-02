// Dailies of one kit prop: the prop in a shot at its real size, beside two kit figures, under the kit's day light, a slow
// 3/4 camera move at eye level (tools/run/dailies/reel.js), rendered at review size (720x1280): the rows (shot.mjs --dbg),
// three stills and a 4 s mp4, then assetdoctor on the prop with these dailies. Renders on the GPU: run it on the Mac Pro.
//   node styles/stick-man/tools/run/dailies.mjs <place/slug> [--out <dir>]      (default films/dailies/<place>-<slug>/)
//   node tools/run/projob.mjs add --id dailies-<slug>-<HHMM> --kind gpu --sha <sha> --film dailies \
//     -- node styles/stick-man/tools/run/dailies.mjs <place/slug> --out {out}
// Writes <out>/rows.jsonl, dailies.mp4, still-0.jpg still-60.jpg still-119.jpg, strip.jpg (the three side by side),
// close.jpg (the prop alone, framed to its size, CLOSE x CLOSE: reel.js view=close; station 5's judges ask what it is,
// its colour and pattern on it, its size on the strip), doctor.json (assetdoctor --json) and doctor.txt.
// Exit: assetdoctor's (1 on a FAIL).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { resolveProp } from '#kit/props/catalog.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../../../..');
const argv = process.argv.slice(2), name = argv.find(a => !a.startsWith('--')), flag = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
if (!name || argv.includes('--help')) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n')); process.exit(name ? 0 : 2); }
resolveProp(name);                                                   // an unknown prop throws with the closest names
export const W = 720, H = 1280, LAST = 119, STILLS = [0, 60, 119], CLOSE = 720;
const out = path.resolve(flag('out', path.join(REPO, 'films/dailies', name.replace('/', '-'))));
fs.mkdirSync(out, { recursive: true });
const SHOT = 'styles/stick-man/tools/render/shot.mjs', FILM = ['--film', 'styles/stick-man/tools/run/dailies', '--query', `prop=${name}`];
const step = (what, args, film = FILM) => { const t = Date.now(), r = run('node', [SHOT, ...film, ...args]); console.log(`${what}: exit ${r.status} (${((Date.now() - t) / 1000).toFixed(1)} s)`); if (r.status !== 0) process.exit(r.status ?? 1); };

step('rows', ['--frames', `0-${LAST}`, '--dbg', path.join(out, 'rows.jsonl')]);
step('stills', ['--frames', STILLS.join(','), '--w', String(W), '--h', String(H), '--out', path.join(out, 'still-%d.jpg')]);
step('close', ['--frames', '0', '--w', String(CLOSE), '--h', String(CLOSE), '--out', path.join(out, 'close-%d.jpg')], ['--film', FILM[1], '--query', `prop=${name}&view=close`]);
fs.renameSync(path.join(out, 'close-0.jpg'), path.join(out, 'close.jpg'));
// the page has no voice: a silent track as long as the shot, so the mp4 keeps every frame
const quiet = path.join(out, 'silence.wav'), q = run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String((LAST + 1) / 30), quiet]);
if (q.status) process.exit(q.status);
step('mp4', ['--frames', `0-${LAST}`, '--w', String(W), '--h', String(H), '--mp4', path.join(out, 'dailies.mp4'), '--audio', quiet]);
const strip = run('ffmpeg', ['-v', 'error', '-y', ...STILLS.flatMap(f => ['-i', path.join(out, `still-${f}.jpg`)]), '-filter_complex', `hstack=${STILLS.length},scale=1080:-1`, path.join(out, 'strip.jpg')]);
if (strip.status) process.exit(strip.status);
const d = run('node', [path.join(HERE, '../gates/assetdoctor.mjs'), name, '--dailies', out, '--json', '1'], { capture: true });
fs.writeFileSync(path.join(out, 'doctor.json'), d.stdout);
const V = JSON.parse(d.stdout), txt = [...V.results.map(x => `${x.id.padEnd(12)} ${x.state.padEnd(11)} ${x.why}`), `assetdoctor ${name}: ${V.state}`].join('\n') + '\n';
fs.writeFileSync(path.join(out, 'doctor.txt'), txt); process.stdout.write(txt);
process.exit(d.status ?? 1);                                       // killed by a signal: no status, never a pass
