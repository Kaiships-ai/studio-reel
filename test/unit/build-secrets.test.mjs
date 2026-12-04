import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseManifest, check } from '../../release/build.mjs';

const m = parseManifest(readFileSync(new URL('../../kit.manifest', import.meta.url), 'utf8'));
const errorsFor = (tier, files) => check(tier, Object.keys(files), k => Buffer.from(files[k]), m).errors;

for (const tier of ['starter', 'pro']) {
  test(`a ${tier} zip with a .env file fails`, () => {
    for (const f of ['.env', 'films/x/.env', 'styles/stick-man/.env'])
      assert.equal(errorsFor(tier, { [f]: 'GOOGLE_API_KEY=' }).filter(e => e.startsWith(`${f}: a .env file`)).length, 1, f);
  });

  test(`a ${tier} zip holding an API key in any file fails; .env.example and plain text pass`, () => {
    const keys = { 'a.md': `key AIza${'x'.repeat(35)}`, 'b.json': `"sk-ant-${'a'.repeat(30)}"`, 'c.bin': `sk-${'B'.repeat(40)}`, 'd.py': `sk_${'0'.repeat(48)}` };
    for (const f of Object.keys(keys)) assert.equal(errorsFor(tier, keys).filter(e => e.startsWith(`${f}: holds an API key`)).length, 1, f);
    assert.deepEqual(errorsFor(tier, { '.env.example': 'GOOGLE_API_KEY=', 'e.md': 'ask-a-question, sk-short' }).filter(e => /\.env file|API key/.test(e)), []);
  });
}
