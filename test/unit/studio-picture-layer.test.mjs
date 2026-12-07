import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const html = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../styles/stick-man/studio.html'), 'utf8');
const rules = [...html.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].split(',').map(s => s.trim()), body: m[2] }));
const prop = (sel, name) => rules.filter(r => r.sel.includes(sel)).map(r => r.body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim()).filter(Boolean).pop();

test('the picture layer takes no presses and sits below the overlay that holds the drag box', () => {
  assert.equal(prop('#canvases canvas', 'pointer-events'), 'none');
  assert.equal(prop('#canvases img', 'pointer-events'), 'none');
  assert.equal(prop('#canvases', 'pointer-events'), 'none');
  assert.ok(prop('#canvases', 'z-index') !== undefined, 'the picture layer is its own stacking context, so canvases with a z-index stay below the overlay');
  assert.ok(Number(prop('#frameov', 'z-index')) > Number(prop('#canvases', 'z-index')));
  assert.equal(prop('#frameov .pbox', 'pointer-events'), 'auto');
});
