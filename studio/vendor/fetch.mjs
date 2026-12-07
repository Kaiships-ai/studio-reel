#!/usr/bin/env node
// Re-downloads the HyperFrames packages studio/film runs on and unpacks them, unedited, into studio/vendor/hyperframes/<name>/.
//   node studio/vendor/fetch.mjs 0.10.15           download and unpack
//   node studio/vendor/fetch.mjs 0.10.15 --check   download and compare with what is vendored; writes nothing
// Prints the tarball sha256 of each package: paste them into hyperframes/README.md, then run `npm install` in studio/.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, mkdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGES = ['core', 'lint', 'parsers', 'player', 'sdk', 'shader-transitions', 'share', 'studio', 'studio-server'];
const DEST = join(dirname(fileURLToPath(import.meta.url)), 'hyperframes');

const files = d => readdirSync(d, { recursive: true }).filter(f => statSync(join(d, f)).isFile()).sort();
const same = (a, b) => { const fa = files(a), fb = files(b); return fa.join('\n') === fb.join('\n') && fa.every(f => readFileSync(join(a, f)).equals(readFileSync(join(b, f)))); };

function main(version, check) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) { console.error('usage: node studio/vendor/fetch.mjs <x.y.z> [--check]'); process.exit(2); }
  const tmp = mkdtempSync(join(tmpdir(), 'hf-vendor-'));
  try {
    for (const name of PACKAGES) {
      const pack = spawnSync('npm', ['pack', `@hyperframes/${name}@${version}`, '--pack-destination', tmp, '--silent'], { cwd: tmp, encoding: 'utf8' });
      if (pack.status !== 0) { console.error(pack.stderr); process.exit(1); }
      const tgz = join(tmp, pack.stdout.trim().split('\n').at(-1)), out = join(tmp, `unpacked-${name}`);
      mkdirSync(out);
      if (spawnSync('tar', ['-xzf', tgz, '-C', out, '--strip-components=1']).status !== 0) process.exit(1);
      const sha = createHash('sha256').update(readFileSync(tgz)).digest('hex');
      const target = join(DEST, name);
      if (check) console.log(`${name} ${sha} ${(() => { try { return same(out, target) ? 'same' : 'DIFFERENT'; } catch { return 'missing'; } })()}`);
      else { rmSync(target, { recursive: true, force: true }); cpSync(out, target, { recursive: true }); console.log(`${name} ${sha} ${relative(process.cwd(), target)}`); }
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv[2], process.argv.includes('--check'));
