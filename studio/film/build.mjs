#!/usr/bin/env node
// Builds the film studio app: a COPY of the vendored HyperFrames studio source + studio/vendor/patches/film-panels.patch,
// bundled by vite into studio/dist (gitignored). The vendored folders are never touched.
//   node studio/film/build.mjs [--force]        builds only when (patch + vendored studio + this file) changed
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const STUDIO = resolve(HERE, '..');
const VENDOR = join(STUDIO, 'vendor/hyperframes/studio');
const PATCH = join(STUDIO, 'vendor/patches/film-panels.patch');
const INDEX = join(STUDIO, 'vendor/studio-index.html');
export const DIST = join(STUDIO, 'dist');
const SCRATCH = join(STUDIO, '.build/studio');
const STAMP = join(DIST, '.build-hash');

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)])).sort();
}

/** Hash of everything the built app depends on. */
export function buildHash() {
  const h = createHash('sha256');
  const add = f => h.update(f.slice(STUDIO.length)).update(readFileSync(f));
  for (const f of files(join(VENDOR, 'src'))) add(f);
  for (const f of [PATCH, INDEX, fileURLToPath(import.meta.url), join(VENDOR, 'package.json')]) add(f);
  return h.digest('hex').slice(0, 16);
}

export const isBuilt = () => existsSync(STAMP) && readFileSync(STAMP, 'utf8') === buildHash();

export async function buildStudio({ force = false } = {}) {
  if (!force && isBuilt()) return false;
  const hash = buildHash();
  rmSync(SCRATCH, { recursive: true, force: true });
  mkdirSync(join(SCRATCH, 'public'), { recursive: true });
  cpSync(join(VENDOR, 'src'), join(SCRATCH, 'src'), { recursive: true });
  cpSync(join(VENDOR, 'dist/favicon.svg'), join(SCRATCH, 'public/favicon.svg'));
  cpSync(join(VENDOR, 'dist/icons'), join(SCRATCH, 'public/icons'), { recursive: true });
  cpSync(INDEX, join(SCRATCH, 'index.html'));
  const applied = spawnSync('patch', ['-p1', '--no-backup-if-mismatch', '-s', '-i', PATCH], { cwd: SCRATCH, encoding: 'utf8' });
  if (applied.status !== 0) throw new Error(`film-panels.patch does not apply to the vendored studio source:\n${applied.stdout}${applied.stderr}`);

  const require = createRequire(join(STUDIO, 'package.json'));
  const { build } = await import(pathToFileURL(require.resolve('vite')).href);
  const react = (await import(pathToFileURL(require.resolve('@vitejs/plugin-react')).href)).default;
  const tailwind = (await import(pathToFileURL(require.resolve('@tailwindcss/vite')).href)).default;
  const version = JSON.parse(readFileSync(join(VENDOR, 'package.json'), 'utf8')).version;
  rmSync(DIST, { recursive: true, force: true });
  await build({
    configFile: false, root: SCRATCH, logLevel: 'error',
    plugins: [react(), tailwind()],
    define: { __STUDIO_VERSION__: JSON.stringify(version), __HF_TELEMETRY_OPT_OUT_VALUES__: JSON.stringify(['0', 'false', 'no', 'off']) },
    resolve: { alias: {
      canvas: join(SCRATCH, 'src/shims/canvasBrowserStub.js'),
      '@hyperframes/core/runtime-script': join(SCRATCH, 'src/shims/runtimeScriptFromStudio.ts'),
    } },
    // esnext: the panel list is loaded with a top-level await (src/extraPanels/filmPanels.ts).
    build: { outDir: DIST, emptyOutDir: true, target: 'esnext' },
  });
  writeFileSync(STAMP, hash);
  rmSync(SCRATCH, { recursive: true, force: true });
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const t = Date.now();
  const built = await buildStudio({ force: process.argv.includes('--force') });
  console.log(built ? `built studio/dist in ${((Date.now() - t) / 1000).toFixed(1)} s` : 'studio/dist is up to date');
}
