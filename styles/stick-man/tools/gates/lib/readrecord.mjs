import fs from 'node:fs';

const SHAPES = {
  any: () => true,
  object: v => !!v && typeof v === 'object' && !Array.isArray(v),
  array: v => Array.isArray(v),
};

const fits = (value, shape) => {
  const test = typeof shape === 'function' ? shape : SHAPES[shape];
  if (!test) return `unknown shape ${shape}`;
  let r; try { r = test(value); } catch (e) { r = String(e?.message || e); }
  return r === true ? null : typeof r === 'string' && r ? r : `not ${typeof shape === 'string' ? `an ${shape}` : 'the expected shape'}`;
};

export function parseRecord(text, shape = 'any') {
  if (typeof text !== 'string' && !Buffer.isBuffer(text)) return { ok: false, why: 'no text' };
  const s = String(text);
  if (!s.trim()) return { ok: false, why: 'empty' };
  let value; try { value = JSON.parse(s); } catch (e) { return { ok: false, why: `not JSON (${String(e.message).split('\n')[0].slice(0, 80)})` }; }
  const bad = fits(value, shape);
  return bad ? { ok: false, why: bad } : { ok: true, value };
}

const readText = file => {
  if (typeof file !== 'string' || !file) return { why: 'no file named' };
  let st; try { st = fs.statSync(file); } catch { return { why: `no file ${file}` }; }
  if (!st.isFile()) return { why: `${file} is not a file` };
  try { return { text: fs.readFileSync(file, 'utf8') }; } catch (e) { return { why: `${file} cannot be read (${e.code || e.message})` }; }
};

export function readRecord(file, shape = 'any') {
  const t = readText(file);
  if (t.why) return { ok: false, why: t.why };
  const r = parseRecord(t.text, shape);
  return r.ok ? r : { ok: false, why: `${file}: ${r.why}` };
}

export function readLines(file, shape = 'object') {
  const t = readText(file);
  if (t.why) return { ok: false, why: t.why };
  const value = [], lines = t.text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const r = parseRecord(lines[i], shape);
    if (!r.ok) return { ok: false, why: `${file} line ${i + 1}: ${r.why}` };
    value.push(r.value);
  }
  return { ok: true, value };
}

export const valueOr = (r, fallback) => (r.ok ? r.value : fallback);
