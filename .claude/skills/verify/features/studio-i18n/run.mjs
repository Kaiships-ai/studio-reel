// studio-i18n: the studio shows English only, every visible string comes from locales/<lang>.json, and another language is one file.
//   node .claude/skills/verify/features/studio-i18n/run.mjs [--static-only] [--port N] [--out <dir>]
// static: scan.mjs over studio.html (text outside t(), Vietnamese letters). live: real Chrome walks the 7 tabs, the Make dialog and the help
// popup; then ?lang=<a copy of en.json with every value upper-cased> must change every UI string; ?lang=<a one-key file> must fall back to en and log once.
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import net from 'node:net'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { args, ROOT, FILM, evidenceDir, launch, tmpProfile, unlockMake, judge, report } from '../../studio-lib.mjs';
import { scanStudio, scanFileVi, scanModule } from './scan.mjs';
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const B = JSON.parse(fs.readFileSync(budgetFile, 'utf8')), STUDIO = 'styles/stick-man/studio.html', EN = path.join(ROOT, 'styles/stick-man/locales/en.json');
const out = evidenceDir('studio-i18n', A.out), measured = {}, detail = {};

const MODULES = ['people', 'words', 'world', 'live'].map(n => `styles/stick-man/studio/${n}.js`), st = scanStudio(path.join(ROOT, STUDIO));
for (const f of MODULES) for (const h of scanModule(path.join(ROOT, f))) st.hardcoded.push({ ...h, file: f });
measured.hardcoded_ui_strings = st.hardcoded.length;
let vi = st.vi.reduce((a, x) => a + x.n, 0), allowed = 0;
for (const [f] of Object.entries(B.allowed_vietnamese || {})) allowed += scanFileVi(path.join(ROOT, f)).reduce((a, x) => a + x.n, 0);
for (const f of ['styles/stick-man/engine/camedit.js', ...MODULES]) if (!(f in (B.allowed_vietnamese || {}))) vi += scanFileVi(path.join(ROOT, f)).reduce((a, x) => a + x.n, 0);
measured.vietnamese_chars = vi;
detail.static = { hardcoded: st.hardcoded, vietnamese: st.vi, allowed_vietnamese_chars: allowed };
for (const h of st.hardcoded) console.log(`  hardcoded ${h.file || STUDIO}:${h.line} [${h.why}] ${h.text}`);
for (const v of st.vi) console.log(`  vietnamese ${STUDIO}:${v.line} ${v.text}`);
console.log(`static: ${st.hardcoded.length} hard-coded, ${vi} Vietnamese letters (${allowed} more allowed as film.json ids in ${Object.keys(B.allowed_vietnamese || {}).join(', ')})`);

const busy = port => new Promise(ok => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); });
async function server() {
  if (A.port) return { port: A.port, stop() { } };
  for (const p of [5197, 5198, 5199]) { if (await busy(p)) continue;
    const child = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), FILM, '--port', String(p), '--no-open'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok, no) => { child.stdout.on('data', d => /studio:/.test(String(d)) && ok()); child.on('exit', c => no(new Error(`studio server exited ${c}`))); setTimeout(() => no(new Error('studio server did not start in 20 s')), 20000); });
    return { port: p, stop() { child.kill('SIGTERM'); } }; }
  throw new Error('ports 5197-5199 are all busy');
}
// every value upper-cased outside {vars} and <tags>
const upper = s => s.replace(/(\{\w+\})|(<[^>]*>)|([^{<]+)/g, (m, v, t, x) => x ? x.toUpperCase() : m);
const COLLECT = () => { const o = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), seen = el => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return c.display !== 'none' && c.visibility !== 'hidden' && (r.width || r.height); };
  let n; while ((n = w.nextNode())) { const el = n.parentElement, tx = n.textContent.trim(); if (!el || !tx || /^(SCRIPT|STYLE)$/.test(el.tagName) || !seen(el)) continue; o.push({ kind: 'text', text: tx, raw: !!el.closest('[data-raw]') }); }
  for (const el of document.querySelectorAll('[title]')) if (seen(el)) o.push({ kind: 'title', text: el.getAttribute('title'), raw: !!el.closest('[data-raw]') });
  return o; };
const VIRE = new RegExp('[ăâêôơưđĂÂÊÔƠƯĐàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵÀÁẢÃẠẰẮẲẴẶẦẤẨẪẬÈÉẺẼẸỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌỒỐỔỖỘỜỚỞỠỢÙÚỦŨỤỪỨỬỮỰỲÝỶỸỴ]', 'g');
const TABS = ['Camera', 'People', 'Things', 'Light', 'Place', 'Effects', 'Words'];
async function walk(p, tag, shots) {   // every tab, the Make dialog, the help popup: the visible strings of each view
  const views = {}, grab = async name => { views[name] = await p.evaluate(COLLECT); if (shots) await p.screenshot({ path: path.join(out, `${tag}-${name}.png`) }); };
  await grab('open');
  for (const t of TABS) { await p.click(`[data-tab="${t}"]`); await p.waitForTimeout(150); await grab(`tab-${t}`); }
  await p.click('[data-tab="Camera"]'); await unlockMake(p); await p.click('[data-a="make"]'); await p.waitForSelector('.dlg'); await grab('make-dialog'); await p.keyboard.press('Escape');
  await p.click('[data-a="help"]'); await p.waitForSelector('.pop'); await grab('help-popup'); await p.keyboard.press('Escape');
  return views;
}
const ui = v => Object.values(v).flat().filter(x => !x.raw);
let srv, ctx, dir, rc = 1; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-i18n-'));
if (!A.has('--static-only')) try {
  srv = await server(); dir = tmpProfile(); ctx = await launch(dir);
  const en = JSON.parse(fs.readFileSync(EN, 'utf8')), zz = Object.fromEntries(Object.entries(en).map(([k, v]) => [k, k.startsWith('_') ? v : upper(v)]));
  const zzFile = path.join(tmp, 'zz.json'), xxFile = path.join(tmp, 'xx.json'); fs.writeFileSync(zzFile, JSON.stringify(zz)); fs.writeFileSync(xxFile, JSON.stringify({ _locale: 'en-US', 'tl.words': 'XX-WORDS' }));
  const base = `http://127.0.0.1:${srv.port}/styles/stick-man/studio.html?film=${FILM}`;
  const open = async (lang, file, shots) => { const p = await ctx.newPage(), logs = []; p.on('console', m => logs.push(m.text())); p.on('pageerror', e => logs.push('PAGEERROR ' + e.message));
    if (file) await p.route(`**/locales/${lang}.json`, r => r.fulfill({ path: file, contentType: 'application/json' }));
    await p.goto(base + (lang ? `&lang=${lang}` : '')); await p.waitForFunction(() => window.__studio?.bootMs != null, null, { timeout: 120000 });
    await p.click('[data-a="play"]').catch(() => { }); await p.click('[data-a="play"]').catch(() => { }); await p.waitForTimeout(300);   // park it paused (a first click may start or stop the auto-play)
    return { p, logs }; };
  // 1. en: no Vietnamese in the UI, opens on People with Otis
  const E = await open(null, null, true); const evs = await walk(E.p, 'en', true);
  const enUi = ui(evs);
  measured.live_vietnamese_chars = enUi.reduce((a, x) => a + ((x.text.match(VIRE) || []).length), 0);
  const P0 = await ctx.newPage(); await P0.goto(base); await P0.waitForFunction(() => window.__studio?.bootMs != null, null, { timeout: 120000 });
  detail.opens = await P0.evaluate(() => ({ tab: document.querySelector('.tab.on')?.dataset.tab, selbar: document.querySelector('#selbar')?.textContent.trim(), row: document.querySelector('.prow.on')?.textContent, lang: document.documentElement.lang, title: document.title }));
  // 2. zz: every non-film string changes (it must equal its own upper-case, and en's must not)
  const Z = await open('zz', zzFile, true); const zvs = await walk(Z.p, 'zz', true), zUi = ui(zvs);
  const notLoc = zUi.filter(x => /[a-z]/.test(x.text) );   // a lower-case letter left = text the locale did not supply
  measured.live_strings_not_from_locale = notLoc.length; detail.not_from_locale = notLoc.slice(0, 30);
  detail.counts = { en_ui_strings: enUi.length, zz_ui_strings: zUi.length, zz_html_lang: await Z.p.evaluate(() => document.documentElement.lang) };
  // 3. a locale with one key: the others fall back to en and the page says so once, never a raw key
  const X = await open('xx', xxFile, false); const xv = await X.p.evaluate(COLLECT), warns = X.logs.filter(l => /studio i18n: missing key/.test(l)), rawKeys = xv.filter(x => /^[a-z]+\.[A-Za-z0-9]+$/.test(x.text));
  detail.fallback = { words_label: xv.some(x => x.text === 'XX-WORDS'), warned: warns.length, distinctWarned: new Set(warns).size, rawKeysShown: rawKeys.length };
  measured.live_missing_key_fallback = detail.fallback.words_label && warns.length > 0 && warns.length === new Set(warns).size && !rawKeys.length ? 1 : 0;
  fs.writeFileSync(path.join(out, 'strings-en.json'), JSON.stringify(evs, null, 1)); fs.writeFileSync(path.join(out, 'strings-zz.json'), JSON.stringify(zvs, null, 1));
  console.log(`live: en ${enUi.length} UI strings, 0 expected Vietnamese -> ${measured.live_vietnamese_chars}; zz ${zUi.length} strings, ${notLoc.length} not from the locale; opens on`, JSON.stringify(detail.opens));
  for (const x of notLoc.slice(0, 10)) console.log(`  not from locale: ${x.kind} "${x.text}"`);
  const pageErr = [...E.logs, ...Z.logs].filter(l => l.startsWith('PAGEERROR')); if (pageErr.length) console.log(pageErr.join('\n'));
  detail.pageerrors = pageErr;
} finally { await ctx?.close(); if (dir) fs.rmSync(dir, { recursive: true, force: true }); srv?.stop(); fs.rmSync(tmp, { recursive: true, force: true }); }
const live = !A.has('--static-only');
if (!live) for (const k of ['live_vietnamese_chars', 'live_strings_not_from_locale', 'live_missing_key_fallback']) delete B.budget[k];
const tmpB = path.join(os.tmpdir(), `studio-i18n-budget-${process.pid}.json`); fs.writeFileSync(tmpB, JSON.stringify(B));
fs.writeFileSync(path.join(out, 'detail.json'), JSON.stringify(detail, null, 1));
const ok = report(judge(tmpB, measured), out, { detail: 'detail.json', strings: ['strings-en.json', 'strings-zz.json'], screenshots: live ? 'en-*.png, zz-*.png' : null }, {}); fs.rmSync(tmpB, { force: true });
process.exit(ok ? 0 : 1);
