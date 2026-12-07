// Turns a film folder into the HyperFrames project HF Studio opens: index.html (a canvas, one clip per act, the voice,
// a module that boots the reel engine), hyperframes.json and meta.json. The project lives inside the film folder, so
// HF's own PUT /files/film.json writes the real film.json.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, readSync, closeSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

const ROOT = join(dirname(new URL(import.meta.url).pathname), '..', '..');
const SIGN = /<!-- kaiships-film:([0-9a-f]{12}) -->/;
const IMPORT_MAP = {
  three: '/node_modules/three/build/three.module.js',
  'three/addons/': '/node_modules/three/examples/jsm/',
  '#engine/': '/styles/stick-man/engine/',
  '#kit/': '/styles/stick-man/kit/',
  '#motion-lib/': '/styles/stick-man/motion-lib/',
  '#tools/': '/styles/stick-man/tools/',
};
const HF_JSON = {
  $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json',
  registry: 'https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry',
  paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' },
  media: { autoProxy: true },
};

const sec = n => +n.toFixed(4);

/** Seconds of a PCM .wav, read from its header (the `data` chunk size over the byte rate). */
export function wavSeconds(file) {
  const fd = openSync(file, 'r');
  try {
    const head = Buffer.alloc(4096);
    readSync(fd, head, 0, head.length, 0);
    const byteRate = head.readUInt32LE(28);
    for (let at = 12; at + 8 <= head.length;) {
      const id = head.toString('ascii', at, at + 4), size = head.readUInt32LE(at + 4);
      if (id === 'data') return Math.min(size, statSync(file).size - at - 8) / byteRate;
      at += 8 + size + (size & 1);
    }
  } finally { closeSync(fd); }
  throw new Error(`${file}: no data chunk`);
}

/** The act clips and the master length of a film.json (frames are inclusive on both ends). */
export function timeline(film) {
  const acts = film.acts ?? [];
  if (!acts.length) throw new Error('film.json has no acts');
  const fps = acts[0].fps ?? 30;
  const clips = acts.map((a, i) => ({
    id: `act${i + 1}`, label: `Act ${i + 1} ${a.name ?? ''}`.trim(),
    start: sec(a.frames[0] / fps), duration: sec((a.frames[1] - a.frames[0] + 1) / fps),
  }));
  const last = acts.at(-1).frames[1];
  return { fps, last, duration: sec((last + 1) / fps), clips };
}

/** index.html for one film. `dir` is the film folder (for the voice file); `filmRel` its path under the repo root. */
export function composeIndex(film, { dir, filmRel, name = basename(dir) }) {
  const html = page(film, { dir, filmRel, name });
  return html.replace('<!-- kaiships-film: -->', `<!-- kaiships-film:${createHash('sha256').update(html).digest('hex').slice(0, 12)} -->`);
}

function page(film, { dir, filmRel, name }) {
  const t = timeline(film);
  const clips = t.clips.map(c =>
    `  <div id="${c.id}" class="clip" data-start="${c.start}" data-duration="${c.duration}" data-track-index="2" data-label="${c.label}"></div>`).join('\n');
  const vo = film.voice?.asset;
  const voDur = vo && existsSync(join(dir, vo)) ? sec(wavSeconds(join(dir, vo))) : 0;
  const audio = voDur ? `\n  <audio id="vo" src="${vo}" data-start="0" data-duration="${voDur}" data-track-index="1"></audio>` : '';
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<!-- kaiships-film: -->
<script type="importmap">${JSON.stringify({ imports: IMPORT_MAP })}</script>
<style>
@font-face { font-family: 'InterReel'; src: url('/styles/stick-man/fonts/Inter.ttf') format('truetype'); font-weight: 100 900; }
html,body{margin:0;padding:0;background:#000}
#root{position:relative;width:1080px;height:1920px;overflow:hidden}
#out{position:absolute;left:0;top:0;width:1080px;height:1920px}
.clip{position:absolute;width:0;height:0}
</style></head>
<body>
<div id="root" data-composition-id="${name}" data-start="0" data-duration="${t.duration}" data-fps="${t.fps}" data-width="1080" data-height="1920">
  <canvas id="out" width="1080" height="1920"></canvas>
${clips}${audio}
</div>
<script type="module">
const m = await import('/studio/film/composition.js');
m.mount({ film: ${JSON.stringify(filmRel)}, name: ${JSON.stringify(name)}, fps: ${t.fps}, last: ${t.last} });
</script>
</body></html>
`;
}

/** Writes index.html, hyperframes.json and meta.json into the film folder: only what is missing, and index.html again
 * only when the act list changed (an index.html write reloads HF's preview). Returns the files it wrote. */
export function writeProject(dir, root = ROOT) {
  const film = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8'));
  const name = basename(dir), wrote = [];
  const put = (f, text) => { writeFileSync(join(dir, f), text); wrote.push(f); };
  const index = join(dir, 'index.html');
  const html = composeIndex(film, { dir, filmRel: relative(root, dir), name });
  const have = existsSync(index) ? readFileSync(index, 'utf8').match(SIGN)?.[1] : null;
  if (have !== html.match(SIGN)[1]) put('index.html', html);
  if (!existsSync(join(dir, 'hyperframes.json'))) put('hyperframes.json', `${JSON.stringify(HF_JSON, null, 2)}\n`);
  if (!existsSync(join(dir, 'meta.json'))) { mkdirSync(dir, { recursive: true }); put('meta.json', `${JSON.stringify({ id: name, name: film.title ?? name })}\n`); }
  return wrote;
}
