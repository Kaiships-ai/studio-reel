// tools/run/filmjson.mjs `from`: a reel whose data or CUTS come from an imported module (rick-remix: `import { HALL, CUTS as C } ...;
// export const CUTS = C; export default HALL`) or call an imported function converts, and film.json gives the same act back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

test('a reel with imported data, imported CUTS and an imported function converts to film.json', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'filmjson-'));
  fs.writeFileSync(path.join(dir, 'acts.mjs'), `export const HALL = { name: 'hall', frames: [0, 9], show: [{ from: 0 }], set: 's', setModule: '/styles/x.js', lines: [] };\nexport const CUTS = [3, 6];\nexport const tweak = a => ({ ...a, tweaked: true });\n`);
  fs.writeFileSync(path.join(dir, 'reel.js'), `import { HALL, CUTS as C, tweak } from './acts.mjs';\nexport const CUTS = C;\nexport default tweak(HALL);\n`);
  const r = spawnSync(process.execPath, [new URL('../../styles/stick-man/tools/run/filmjson.mjs', import.meta.url).pathname, 'from', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const F = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8'));
  assert.deepEqual(F.cuts, [3, 6]);
  assert.equal(F.acts[0].name, 'hall');
  assert.equal(F.acts[0].other?.tweaked, true);
  fs.rmSync(dir, { recursive: true, force: true });
});
