// studio.html: every inline module script must parse (a duplicate const is an early SyntaxError that blanks the page).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const html = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../styles/stick-man/studio.html'), 'utf8');
const bodies = [...html.matchAll(/<script\s+type="module"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);

test('studio.html has inline module scripts', () => assert.ok(bodies.length > 0));

test('every inline module script in studio.html passes node --check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-syntax-'));
  try {
    bodies.forEach((body, i) => {
      const f = join(dir, `script${i}.mjs`);
      writeFileSync(f, body);
      const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
      assert.equal(r.status, 0, `inline module script #${i} of studio.html: ${r.stderr}`);
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
