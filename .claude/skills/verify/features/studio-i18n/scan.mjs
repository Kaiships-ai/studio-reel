// The static half of studio-i18n: finds UI text that is not read from the locale (t('key')) and Vietnamese letters, in the studio's own files.
// A tokenizer walks the module script (strings, template literals with nested ${}, comments, regex literals); it does not guess from lines.
import fs from 'node:fs';

export const VI = /[ăâêôơưđĂÂÊÔƠƯĐàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵÀÁẢÃẠẰẮẲẴẶẦẤẨẪẬÈÉẺẼẸỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌỒỐỔỖỘỜỚỞỠỢÙÚỦŨỤỪỨỬỮỰỲÝỶỸỴ]/g;
const PH = '\u0001';   // an ${expression} inside a template literal

// -> { strings: [{ text, kind: 'str'|'tpl', line }], comments: [{ text, line }] }; the text of a template has PH where an expression was
export function tokenize(src) {
  const strings = [], comments = []; let i = 0, line = 1, prev = '';   // prev: the last significant char (to tell a regex from a division)
  const nl = c => { if (c === '\n') line++; };
  function tpl(depth) {   // after the opening backtick; returns when the closing one is read
    let text = '', l0 = line;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { text += src[i] + src[i + 1]; nl(src[i + 1]); i += 2; continue; }
      if (c === '`') { i++; strings.push({ text, kind: 'tpl', line: l0 }); prev = '`'; return; }
      if (c === '$' && src[i + 1] === '{') { i += 2; text += PH; code(1); continue; }
      nl(c); text += c; i++;
    }
  }
  function code(brace) {   // until the matching } when brace > 0, else to the end
    while (i < src.length) {
      const c = src[i], d = src[i + 1];
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && d === '/') { const l0 = line; let j = src.indexOf('\n', i); if (j < 0) j = src.length; comments.push({ text: src.slice(i, j), line: l0 }); i = j; continue; }
      if (c === '/' && d === '*') { const j = src.indexOf('*/', i + 2), seg = src.slice(i, j + 2); comments.push({ text: seg, line }); for (const x of seg) nl(x); i = j + 2; continue; }
      if (c === '`') { i++; tpl(); continue; }
      if (c === '"' || c === "'") { let j = i + 1, text = ''; const l0 = line; while (src[j] !== c) { if (src[j] === '\\') { text += src[j] + src[j + 1]; j += 2; continue; } text += src[j++]; } strings.push({ text, kind: 'str', line: l0 }); i = j + 1; prev = c; continue; }
      if (c === '/' && !/[\w)\]}'"`]/.test(prev)) { let j = i + 1, cls = false; while (src[j] !== '\n' && (src[j] !== '/' || cls)) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } i = j + 1; while (/[a-z]/.test(src[i])) i++; prev = ')'; continue; }
      if (c === '{') brace && brace++;
      if (c === '}' && brace) { brace--; if (!brace) { i++; return; } }
      prev = c; i++;
    }
  }
  code(0); return { strings, comments };
}

const LETTER = /[A-Za-z]/;
const ATTR = /\b(title|placeholder|alt|aria-label)="([^"]*)"/g;
// UI text hiding in one string: a text node of an HTML template, a title=/placeholder=/alt= attribute, or a plain phrase
export function uiTextOf(s) {
  const out = [], t = s.text;
  if (s.kind === 'tpl' && /<[a-zA-Z/]/.test(t)) {
    for (const m of t.matchAll(ATTR)) if (LETTER.test(m[2].split(PH).join(''))) out.push(`${m[1]}="${m[2]}"`);
    const text = t.replace(/<[^>]*>/g, '\u0002');   // a tag is one cut, its attributes do not count as text
    for (const node of text.split('\u0002')) { const n = node.split(PH).join('').replace(/&\w+;/g, ''); if (LETTER.test(n)) out.push(node.trim()); }
  } else if (/[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(t.split(PH).join('')) ) {
    // a phrase of two words in a plain string or a template: UI text unless it is a selector, a path or a mime type
    const flat = t.split(PH).join('');
    if (!/^(application|image|text)\//.test(flat) && !/[=\[\]]/.test(flat) && !/^\/|\.(json|wav|js|png)\b/.test(flat)) out.push(flat);
  }
  return out;
}

function scanScript(src, base, add) {
  for (const s of tokenize(src).strings) {
    const ctx = src.split('\n')[s.line - 1] || '';
    if (/console\.|new Error\(|Content-Type|importmap|\.matches\(|querySelector|\.closest\(/.test(ctx)) continue;
    for (const u of uiTextOf(s)) add(base + s.line, s.kind, u);
  }
  // a one-word string given straight to a screen sink (soon('Foo'), label: 'Foo', .textContent = 'Foo')
  src.split('\n').forEach((ln, k) => { for (const m of ln.matchAll(/(?:\bsoon\(|\blabel:|\.textContent\s*=|\.innerHTML\s*=)\s*(['"])([^'"$]*[A-Za-z][^'"$]*)\1/g)) add(base + k + 1, 'sink', m[2]); });
}

export function scanModule(file) {
  const found = [], src = fs.readFileSync(file, 'utf8');
  scanScript(src, 0, (line, why, text) => found.push({ line, why, text: String(text).slice(0, 90) }));
  return found;
}

export function scanStudio(file) {
  const html = fs.readFileSync(file, 'utf8'), found = [];
  const add = (line, why, text) => found.push({ line, why, text: String(text).slice(0, 90) });
  const at = idx => html.slice(0, idx).split('\n').length;
  // 1. the static page: no text node, no title=/placeholder=/alt= outside <script>, <style>
  const body = html.replace(/<script[\s\S]*?<\/script>/g, m => m.replace(/[^\n]/g, ' ')).replace(/<style[\s\S]*?<\/style>/g, m => m.replace(/[^\n]/g, ' ')).replace(/<head>[\s\S]*?<\/head>/, m => m.replace(/[^\n]/g, ' '));
  for (const m of body.matchAll(/>([^<]+)</g)) if (LETTER.test(m[1])) add(at(m.index), 'static text node', m[1].trim());
  for (const m of body.matchAll(ATTR)) if (LETTER.test(m[2])) add(at(m.index), `static ${m[1]}=`, m[2]);
  // 2. every <script type=module> and classic script: strings
  const scripts = [...html.matchAll(/<script(?![^>]*importmap)[^>]*>([\s\S]*?)<\/script>/g)];
  for (const sc of scripts) scanScript(sc[1], at(sc.index + sc[0].indexOf('>') + 1) - 1, add);
  // 3. Vietnamese letters anywhere in the file, comments included (film data is read from film.json, never written here)
  const vi = []; html.split('\n').forEach((ln, k) => { const m = ln.match(VI); if (m) vi.push({ line: k + 1, n: m.length, text: ln.trim().slice(0, 80) }); });
  return { hardcoded: found, vi };
}

export function scanFileVi(file) {
  const vi = []; fs.readFileSync(file, 'utf8').split('\n').forEach((ln, k) => { const m = ln.match(VI); if (m) vi.push({ line: k + 1, n: m.length }); });
  return vi;
}
