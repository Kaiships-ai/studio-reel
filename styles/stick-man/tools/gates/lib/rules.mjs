// The rule registry: one entry per stick-man rule that the craft standard does not state by itself: a studio patch or
// Kai's taste. Every entry sits at one station of the backbone (STANDARD.md, 12 stations + the pm layer) under one of
// that station's terms. The skill's text for a rule is generated from its entry, with every number read from the code
// that enforces it, so the skill can never state a value the check does not use. A hand copy anywhere fails.
//   node styles/stick-man/tools/gates/lib/rules.mjs           -> exit 1 on a problem, or when the skill's block differs
//   node styles/stick-man/tools/gates/lib/rules.mjs --write   -> rewrites the generated block in the skill
//   node styles/stick-man/tools/gates/lib/rules.mjs --list    -> one line per rule: id kind layer on check
//   node styles/stick-man/tools/gates/lib/rules.mjs --pointers <file.json> -> checks every pointer in a JSON list
//     (["path#symbol", ...] or [{ id, checks: [...] }]): exit 1 when one is a bare line or names a symbol its file lacks
// Entry (styles/stick-man/rules/<id>.json):
//   { id, station: 1-12 | "pm", term: <a term of that station in STANDARD.md>, kind: hygiene|differentiator|process,
//     taste: true for Kai's taste, layer: code|lint|test|gate|gate-advisory|ai|kai|prose, on: true|false,
//     check: <pointer: repo path#symbol, a test file may stand alone>, rule: "text with {name} (or {name%} for a 0-1 share)", measure: "what is measured",
//     values: { name: "<repo path>#<export>.<key>" (an array is searched by id) }, copies: [<regex of a hand copy>],
//     reason: "...", from: [census ids], expiry: "YYYY-MM-DD", why_no_check (prose only),
//     off: { why, by: "Kai", page: <claude.ai link of what he saw> } (when on is false) }
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { STORE } from './ruleon.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../../../..');
export { STORE };
export const DOC = path.join(ROOT, '.claude/skills/make-reel-stick-man/SKILL.md');
export const STANDARD = path.join(ROOT, '.claude/skills/make-reel-stick-man/STANDARD.md');
export const STATIONS = { 1: 'Script', 2: 'World bible', 3: 'Storyboard / Animatic', 4: 'Breakdown + order sheet', 5: 'Asset build',
  6: 'Layout / Previs', 7: 'Performance / Animation', 8: 'Look', 9: 'Sound', 10: 'Edit, captions, export', 11: 'Review',
  12: 'Publish + audience', pm: 'Production management' };
export const KINDS = ['hygiene', 'differentiator', 'process'];
export const LAYERS = ['code', 'lint', 'test', 'gate', 'gate-advisory', 'ai', 'kai', 'prose'];
const BEGIN = '<!-- rules:begin (generated from styles/stick-man/rules/: node styles/stick-man/tools/gates/lib/rules.mjs --write) -->';
const END = '<!-- rules:end -->';
// where a hand copy of a rule would be read by an agent making a film: every .md under the skills, the stick-man style, the
// playbooks and the pack (vendored upstream files and node_modules left out); generated blocks are cut out first
const DOC_DIRS = ['.claude/skills', 'styles/stick-man', '.agents/playbooks', 'packs/stick-man'];
const DOC_FILES = ['AGENTS.md', 'DIRECTOR.md', 'TECHNIQUE.md', '.claude/CLAUDE.md'];
const SKIP = /(^|\/)(node_modules|animation-principles\/skills)(\/|$)/;
// a generated block is cut out only in the file that owns it (review 2 of #251: honoured everywhere, any doc could hide a
// wrong number between the markers); the owner's block is byte-checked against its generator (rules.mjs, whochecks.mjs)
const GENERATED = [[BEGIN, END, '.claude/skills/make-reel-stick-man/SKILL.md'], ['<!-- whochecks:begin', '<!-- whochecks:end -->', '.claude/skills/make-reel-stick-man/GATES.md']];

export function load(dir = STORE) {
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()
    .map(f => ({ ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), file: f }));
}

const mods = new Map();
async function valueOf(ref) {
  const [file, key = ''] = ref.split('#'), abs = path.join(ROOT, file);
  if (!fs.existsSync(abs)) throw new Error(`${file} does not exist`);
  if (!mods.has(abs)) mods.set(abs, file.endsWith('.json') ? JSON.parse(fs.readFileSync(abs, 'utf8')) : await import(pathToFileURL(abs).href));
  let cur = mods.get(abs);
  for (const k of key.split('.').filter(Boolean)) cur = Array.isArray(cur) ? cur.find(x => x?.id === k) : cur?.[k];
  if (typeof cur !== 'number' && typeof cur !== 'string') throw new Error(`${ref} is not a number or a string`);
  return cur;
}

// the entry's text with its values filled in, or { error }
export async function text(r) {
  const got = {};
  for (const [k, ref] of Object.entries(r.values || {})) {
    try { got[k] = await valueOf(ref); } catch (e) { return { error: `value ${k}: ${e.message}` }; }
  }
  let missing = null;
  const out = (r.rule || '').replace(/\{(\w+)(%?)\}/g, (_, k, pct) => {
    if (!(k in got)) { missing = k; return ''; }
    return pct ? String(Math.round(got[k] * 100)) : String(got[k]);
  });
  return missing ? { error: `{${missing}} has no value` } : { text: out, got };
}

const strip = (s, file = '') => GENERATED.filter(([, , own]) => path.resolve(ROOT, own) === path.resolve(file)).reduce((t, [a, b]) => {
  for (let i = t.indexOf(a); i >= 0; i = t.indexOf(a)) { const j = t.indexOf(b, i); if (j < 0) break;
    t = t.slice(0, i) + t.slice(i, j + b.length).replace(/[^\n]/g, '') + t.slice(j + b.length); }
  return t;
}, s);
const walk = d => fs.existsSync(d) && !SKIP.test(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []) : [];

// STANDARD.md: the terms of each station ('## N. Name' sections, '| **Term** |' rows) and every repo path it names in backticks
export function standard(file = STANDARD) {
  const s = fs.readFileSync(file, 'utf8'), terms = {}, paths = new Set();
  let st = null;
  for (const l of s.split('\n')) {
    const h = /^## (?:(\d+)\.|Layer:)/.exec(l);
    if (h) st = h[1] ? Number(h[1]) : 'pm';
    else if (l.startsWith('## ')) st = null;
    const t = /^\| (?:◆ )?\*\*([^*]+)\*\* \|/.exec(l);
    if (t && st != null) (terms[st] ??= new Set()).add(t[1]);
    for (const m of l.matchAll(/`([^` ]+\.(?:mjs|js|py|json)(?:#[^`]+|:\d+)?)`/g)) paths.add(m[1]);
  }
  return { terms, paths: [...paths] };
}
// A pointer names a check by its file and a symbol in it (an export, a check id, a key): `path#symbol`. A line number
// is never a pointer (review 1 of #251: three `file:line` pointers had drifted to the wrong line). A test file may stand
// alone: the file is the check. `~/` paths live outside the repo (user hooks): they are checked where they exist.
const POINTER = /^(?<file>[^#\s]+?)(?:#(?<sym>.+))?$/;
export const pointerFile = p => POINTER.exec(String(p).trim())?.groups.file ?? '';
const isTest = f => /(^|\/)test\/.+\.test\.mjs$/.test(f);
const fileOf = (f, root) => f.startsWith('~/') ? path.join(process.env.HOME || '', f.slice(2))
  : [path.join(root, f), path.join(root, 'styles/stick-man', f)].find(x => fs.existsSync(x));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// code with its comments and import lines taken out (a pointer must land on what defines the check, never on a mention)
const codeOnly = (src, file) => /\.(mjs|js|cjs)$/.test(file)
  ? src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/^\s*import\b[\s\S]*?from\s*['"][^'"]+['"];?/gm, '')
  : /\.py$/.test(file) ? src.replace(/#.*$/gm, '').replace(/^\s*(from|import)\b.*$/gm, '') : src;
// A pointer lands on what defines the check (review 2 of #251). In a code file, with comments and imports taken out:
// the first segment is declared (const/let/var/function/class/def, a `SYM:` / `SYM =` key, a check-id or path string, an
// export list, a destructuring); a const/let/var also has a second use in its file (a declared limit no code reads fails);
// each further dotted segment appears as a key or string. In a test file a test(/it(/describe( title names the symbol or
// the rule id. Still a text match: it proves the name is declared and used, not that the use is the check.
const TITLE = w => new RegExp(`\\b(?:test|it|describe)\\s*\\(\\s*(['"\`])(?:(?!\\1).)*${w}`);
export function defines(src, sym, file = '', id = '') {
  const segs = /^[\w$]+(\.[\w$]+)+$/.test(sym) ? sym.split('.') : [sym], s = segs[0];
  const w = esc(s), b = /^[\w$]/.test(s) ? '(?<![\\w$])' : '', a = /[\w$]$/.test(s) ? '(?![\\w$])' : '';
  const code = codeOnly(src, file);
  if (isTest(file) || /\.test\.mjs$/.test(file)) return [sym, id].filter(Boolean).some(x => TITLE(esc(x)).test(code));
  if (!/\.(mjs|js|cjs|py)$/.test(file)) return new RegExp(b + w + a).test(code);
  const decl = new RegExp(`(?:const|let|var)\\s+${w}${a}`).test(code);
  const ok = [`(?:const|let|var|function\\*?|class|def)\\s+${w}${a}`, `${b}${w}\\s*(?::|=(?!=))`, `['"\`/]${w}['"\`]`, `export\\s*\\{[^}]*${b}${w}${a}`,
    `(?:const|let|var)\\s*\\{[^}]*${b}${w}${a}[^}]*\\}\\s*=`].some(re => new RegExp(re).test(code));
  if (!ok || (decl && (code.match(new RegExp(b + w + a, 'g')) || []).length < 2)) return false;
  return segs.slice(1).every(k => new RegExp(`(?<![\\w$])${esc(k)}\\s*:|['"\`]${esc(k)}['"\`]`).test(code));
}
/** pointers -> problems: a line number, a missing file, a bare non-test file, or a symbol its file does not contain */
export function pointerProblems(ptrs, root = ROOT, id = '') {
  const out = [];
  for (const p of ptrs) {
    const m = POINTER.exec(String(p).trim());
    if (!m || /:\d/.test(m.groups.file)) { out.push(`${p}: a pointer is path#symbol, never a line number`); continue; }
    const { file, sym } = m.groups, abs = fileOf(file, root);
    if (file.startsWith('~/') && !fs.existsSync(abs)) continue;
    if (!abs || !fs.existsSync(abs)) { out.push(`${p}: ${file} does not exist`); continue; }
    if (!sym) { if (!isTest(file)) out.push(`${p}: name the symbol that does the check (path#symbol); only a test file stands alone`);
      else if (!/\b(?:test|it)\s*\(/.test(codeOnly(fs.readFileSync(abs, 'utf8'), abs)) || (id && !defines(fs.readFileSync(abs, 'utf8'), id, abs))) out.push(`${p}: ${file} has no test(...) naming ${id || 'a check'}`); continue; }
    if (!defines(fs.readFileSync(abs, 'utf8'), sym, abs, id)) out.push(`${p}: ${file} has no ${sym} (no declaration of it: a comment, an import or a passing mention is not the check; it moved or was renamed)`);
  }
  return out;
}
// a path named in STANDARD.md resolves from the repo root or from styles/stick-man/
export const resolves = p => [path.join(ROOT, p), path.join(ROOT, 'styles/stick-man', p)].some(f => fs.existsSync(f));
export const docFiles = (root = ROOT) => [...DOC_DIRS.flatMap(d => walk(path.join(root, d))), ...DOC_FILES.map(f => path.join(root, f)).filter(f => fs.existsSync(f))];

export async function problems(rules, { gates = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/gates/GATES.json'), 'utf8')), docs = docFiles(), canon = standard() } = {}) {
  const out = [], seen = new Map(), anchors = new Map();
  for (const p of canon.paths) if (p.includes('/') && !/^(review|films|vo)\//.test(p) && !p.includes('<') && !/:\d+$/.test(p) && !resolves(pointerFile(p))) out.push(`STANDARD.md names ${p}, which does not exist (a check that left)`);
  for (const p of canon.paths) if (/:\d+$/.test(p) || (p.includes('#') && p.includes('/'))) out.push(...pointerProblems([p]).map(x => `STANDARD.md: ${x}`));
  const runs = Object.entries(gates.gates).flatMap(([g, v]) => (v.run || []).map(x => ({ ...x, gate: g })));
  for (const r of rules) {
    const at = `rule ${r.id}`;
    if (!/^[a-z0-9-]+$/.test(r.id || '')) out.push(`${at}: id must be lower-case words joined by -`);
    if (seen.has(r.id)) out.push(`${at}: id used twice (${seen.get(r.id)}, ${r.file})`); seen.set(r.id, r.file);
    if (r.file && r.file !== `${r.id}.json`) out.push(`${at}: lives in ${r.file}, not ${r.id}.json`);
    if (!(String(r.station) in STATIONS)) out.push(`${at}: station "${r.station}" is not one of ${Object.keys(STATIONS).join(', ')} (a rule with no station)`);
    else if (!canon.terms[r.station]?.has(r.term)) out.push(`${at}: term "${r.term}" is not a term of station ${r.station} in STANDARD.md (${[...(canon.terms[r.station] || [])].join(', ')})`);
    if (typeof r.taste !== 'boolean') out.push(`${at}: taste must be true or false`);
    if (!r.measure) out.push(`${at}: measure says what is measured`);
    if (!KINDS.includes(r.kind)) out.push(`${at}: kind "${r.kind}" is not one of ${KINDS.join(', ')}`);
    if (!LAYERS.includes(r.layer)) out.push(`${at}: layer "${r.layer}" is not one of ${LAYERS.join(', ')}`);
    if (typeof r.on !== 'boolean') out.push(`${at}: on must be true or false`);
    if (r.on === false && !(r.off?.why && r.off?.by === 'Kai' && /^https:\/\/claude\.ai\//.test(r.off?.page || ''))) out.push(`${at}: only Kai turns a rule off: off: { why, by: 'Kai', page: <the claude.ai page he saw> }, and his row in limits.approvals.json (ledger.mjs pins every rule's switch)`);
    if (!r.rule || !r.reason) out.push(`${at}: rule and reason are both needed`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.expiry || '')) out.push(`${at}: expiry must be a date YYYY-MM-DD`);
    if (r.layer === 'prose') {
      if (!r.why_no_check) out.push(`${at}: a prose rule says why no check can exist (why_no_check)`);
    } else if (!r.check || !fs.existsSync(path.join(ROOT, pointerFile(r.check)))) out.push(`${at}: check ${r.check} does not exist (orphan rule)`);
    else out.push(...pointerProblems([r.check], ROOT, r.id).map(x => `${at}: check ${x}`));
    if (['gate', 'gate-advisory'].includes(r.layer) && r.check) {
      const mine = runs.filter(x => `styles/stick-man/${x.tool}` === pointerFile(r.check));
      if (!mine.length) out.push(`${at}: no GATES.json gate runs ${r.check} (orphan check)`);
      else if (r.layer === 'gate' && mine.every(x => x.advisory)) out.push(`${at}: says gate, but GATES.json runs ${r.check} as advisory at ◇${mine.map(x => x.gate).join(' ◇')}`);
    }
    const t = await text(r);
    if (t.error) out.push(`${at}: ${t.error} (drift: the check changed under the rule)`);
    for (const k of Object.keys(r.values || {})) if (!new RegExp(`\\{${k}%?\\}`).test(r.rule || '')) out.push(`${at}: value ${k} is not used in the text`);
    for (const ref of Object.values(r.values || {})) {
      const key = `${r.check}|${ref}`;
      if (anchors.has(key) && anchors.get(key) !== r.id) out.push(`${at}: duplicate of rule ${anchors.get(key)} (both state ${ref})`);
      anchors.set(key, r.id);
    }
  }
  for (const f of docs) {
    const lines = strip(fs.readFileSync(f, 'utf8'), f).split('\n');
    for (const r of rules) for (const c of r.copies || []) {
      const re = new RegExp(c, 'i');
      lines.forEach((l, i) => { if (re.test(l)) out.push(`rule ${r.id}: hand copy at ${path.relative(ROOT, f)}:${i + 1} ("${l.trim().slice(0, 70)}"): delete it, the skill's generated block states it`); });
    }
  }
  out.push(...await numberDrift(rules, docs));
  return out;
}

// Code is the source of truth (Kai 02/12): a doc line that names a value's code symbol (`MIN_SHOT_F`) next to a number
// must state the number the code holds, so a doc can point at a limit but never carry a stale copy of it.
// the full key after '#' as a doc would name it (`MIN_SHOT_F`, `CAP`, `TIERS.final.w`): the table name alone never counts
const symOf = ref => { const k = ref.split('#')[1] || ''; return /^[A-Z][A-Z0-9_]*(\.[\w$]+)*$/.test(k) ? k : null; };
export async function numberDrift(rules, docs = docFiles()) { // line-local: a symbol and its number on different lines are not paired
  const vals = [];
  for (const r of rules) for (const ref of Object.values(r.values || {})) {
    const sym = symOf(ref); if (!sym) continue;
    let v; try { v = await valueOf(ref); } catch { continue; }
    if (typeof v === 'number') vals.push({ id: r.id, sym, v, re: new RegExp(`(?<![\\w$.])${esc(sym)}(?![\\w$]|\\.[\\w$])`) });
  }
  const out = [];
  const scan = (lines, where) => lines.forEach((raw, i) => {
    // one spelling for a key path: `A .b`, `A["b"]`, `A['b']` all read as `A.b`
    const l = raw.replace(/\[\s*(['"])([\w$]+)\1\s*\]/g, '.$2').replace(/\s*\.\s*(?=[A-Za-z_$])/g, '.');
    for (const { id, sym, v, re } of vals) {
      const g = new RegExp(re.source, 'g');
      for (const m of l.matchAll(g)) {
        // the sentence or table cell the symbol sits in; the nearest number after it, else the nearest before it
        const lo = Math.max(...[...l.slice(0, m.index).matchAll(/\||[.;](?=\s)/g)].map(x => x.index + 1), 0);
        const hiM = /\||[.;](?=\s|$)/.exec(l.slice(m.index + sym.length)), hi = hiM ? m.index + sym.length + hiM.index : l.length;
        const num = t => [...t.replace(/[A-Za-z_$][\w$]*/g, x => ' '.repeat(x.length)).matchAll(/-?\d+(?:\.\d+)?/g)].map(x => Number(x[0]));
        const after = num(l.slice(m.index + sym.length, hi)), before = num(l.slice(lo, m.index));
        const n = after.length ? after[0] : before.at(-1);
        if (n === undefined) continue;
        const share = v > 0 && v < 1 && n === Math.round(v * 100);
        if (n !== v && !share) out.push(`rule ${id}: ${where(i)} states ${n} for ${sym}, the code holds ${v} ("${raw.trim().slice(0, 70)}"): point at the symbol, never copy its number`);
      }
    }
  });
  for (const f of docs) scan(strip(fs.readFileSync(f, 'utf8'), f).split('\n'), i => `${path.relative(ROOT, f)}:${i + 1}`);
  // the registry's own prose: a rule's rule, measure and reason lines (rule text takes its numbers from {placeholders})
  for (const r of rules) for (const k of ['rule', 'measure', 'reason']) if (typeof r[k] === 'string') scan([r[k]], () => `rules/${r.file || r.id + '.json'}#${k}`);
  return out;
}

const where = r => r.layer === 'prose' ? 'none: ' + r.why_no_check : r.check.includes('#') ? `\`${pointerFile(r.check)}\` \`${r.check.split('#').slice(1).join('#')}\`` : `\`${r.check}\``;
export async function render(rules) {
  const on = rules.filter(r => r.on), off = rules.filter(r => !r.on);
  const rows = [];
  const order = Object.keys(STATIONS).map(String);
  for (const r of [...on].sort((a, b) => order.indexOf(String(a.station)) - order.indexOf(String(b.station)) || a.id.localeCompare(b.id)))
    rows.push(`| ${(await text(r)).text ?? r.rule} | ${r.station} · ${r.term} | ${r.taste ? 'Kai taste' : r.kind} | ${r.layer} | ${where(r)} |`);
  return [BEGIN, '| Rule | Station · term | Kind | Layer | Enforced by |', '| --- | --- | --- | --- | --- |', ...rows,
    ...(off.length ? ['', `Off: ${off.map(r => `\`${r.id}\` (${r.off?.why})`).join(', ')}.`] : []), END].join('\n');
}

export function block(s) {
  const a = s.indexOf(BEGIN), b = s.indexOf(END);
  return a < 0 || b < a ? null : s.slice(a, b + END.length);
}

export { isOn } from './ruleon.mjs';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rules = load(), args = process.argv.slice(2);
  if (args.includes('--pointers')) {
    const list = JSON.parse(fs.readFileSync(args[args.indexOf('--pointers') + 1], 'utf8'));
    const ptrs = list.flatMap(x => typeof x === 'string' ? [x] : (x.checks || []).map(p => ({ id: x.id, p })));
    const bad = ptrs.flatMap(x => typeof x === 'string' ? pointerProblems([x]) : pointerProblems([x.p]).map(m => `${x.id}: ${m}`));
    for (const b of bad) console.log(`FAIL ${b}`);
    console.log(bad.length ? `FAIL: ${bad.length} of ${ptrs.length} pointers` : `PASS: ${ptrs.length} pointers, each a file and a symbol it holds`);
    process.exit(bad.length ? 1 : 0);
  }
  if (args.includes('--list')) { for (const r of rules) console.log([r.id, r.station, r.term, r.taste ? 'taste' : r.kind, r.layer, r.on ? 'on' : 'OFF', r.check || '-'].join('\t')); process.exit(0); }
  const doc = fs.readFileSync(DOC, 'utf8'), want = await render(rules), have = block(doc);
  if (args.includes('--write')) {
    if (!have) { console.error(`no ${BEGIN.slice(0, 20)}... block in ${DOC}`); process.exit(2); }
    fs.writeFileSync(DOC, doc.replace(have, want)); console.log(`wrote the rules block in ${path.relative(ROOT, DOC)}`);
  }
  const bad = await problems(rules);
  if (!args.includes('--write') && have !== want) bad.push(`${path.relative(ROOT, DOC)}: the rules block differs from the registry (run --write)`);
  for (const b of bad) console.log(`FAIL ${b}`);
  console.log(bad.length ? `FAIL: ${bad.length} problem(s) in ${rules.length} rules` : `PASS: ${rules.length} rules, ${rules.filter(r => r.on).length} on; the skill block matches`);
  process.exit(bad.length ? 1 : 0);
}
