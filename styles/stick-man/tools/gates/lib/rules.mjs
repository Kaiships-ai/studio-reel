// The rule registry: one entry per stick-man rule (id, kind, layer, check, on/off, evidence, review date). The skill's
// text for a rule is generated from its entry, with every number read from the code that enforces it, so the skill
// can never state a value the check does not use. A rule with a check has no other prose: a hand copy fails.
//   node styles/stick-man/tools/gates/lib/rules.mjs           -> exit 1 on a problem, or when the skill's block differs
//   node styles/stick-man/tools/gates/lib/rules.mjs --write   -> rewrites the generated block in the skill
//   node styles/stick-man/tools/gates/lib/rules.mjs --list    -> one line per rule: id kind layer on check
// Entry (styles/stick-man/rules/<id>.json):
//   { id, kind: hygiene|differentiator|process, layer: code|lint|test|gate|gate-advisory|ai|kai|prose, on: true|false,
//     check: <repo path of the tool or test>, rule: "text with {name} (or {name%} for a 0-1 share)",
//     values: { name: "<repo path>#<export>.<key>" (an array is searched by id) }, copies: [<regex of a hand copy>],
//     evidence: "...", review: "YYYY-MM-DD", why_no_check (prose only), off: { why, by } (when on is false) }
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../../../..');
export const STORE = path.join(ROOT, 'styles/stick-man/rules');
export const DOC = path.join(ROOT, '.claude/skills/make-reel-stick-man/SKILL.md');
export const KINDS = ['hygiene', 'differentiator', 'process'];
export const LAYERS = ['code', 'lint', 'test', 'gate', 'gate-advisory', 'ai', 'kai', 'prose'];
const BEGIN = '<!-- rules:begin (generated from styles/stick-man/rules/: node styles/stick-man/tools/gates/lib/rules.mjs --write) -->';
const END = '<!-- rules:end -->';
// where a hand copy of a rule would be read by an agent making a film; generated blocks are cut out first
const DOC_DIRS = ['.claude/skills/make-reel-stick-man', '.claude/skills/animation-camera-pass', 'styles/stick-man/docs', '.agents/playbooks', 'packs/stick-man'];
const DOC_FILES = ['AGENTS.md', 'DIRECTOR.md', 'TECHNIQUE.md', '.claude/CLAUDE.md'];
const GENERATED = [[BEGIN, END], ['<!-- whochecks:begin', '<!-- whochecks:end -->']];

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

const strip = s => GENERATED.reduce((t, [a, b]) => {
  for (let i = t.indexOf(a); i >= 0; i = t.indexOf(a)) { const j = t.indexOf(b, i); if (j < 0) break;
    t = t.slice(0, i) + t.slice(i, j + b.length).replace(/[^\n]/g, '') + t.slice(j + b.length); }
  return t;
}, s);
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []) : [];
export const docFiles = (root = ROOT) => [...DOC_DIRS.flatMap(d => walk(path.join(root, d))), ...DOC_FILES.map(f => path.join(root, f)).filter(f => fs.existsSync(f))];

export async function problems(rules, { gates = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/gates/GATES.json'), 'utf8')), docs = docFiles() } = {}) {
  const out = [], seen = new Map(), anchors = new Map();
  const runs = Object.entries(gates.gates).flatMap(([g, v]) => (v.run || []).map(x => ({ ...x, gate: g })));
  for (const r of rules) {
    const at = `rule ${r.id}`;
    if (!/^[a-z0-9-]+$/.test(r.id || '')) out.push(`${at}: id must be lower-case words joined by -`);
    if (seen.has(r.id)) out.push(`${at}: id used twice (${seen.get(r.id)}, ${r.file})`); seen.set(r.id, r.file);
    if (r.file && r.file !== `${r.id}.json`) out.push(`${at}: lives in ${r.file}, not ${r.id}.json`);
    if (!KINDS.includes(r.kind)) out.push(`${at}: kind "${r.kind}" is not one of ${KINDS.join(', ')}`);
    if (!LAYERS.includes(r.layer)) out.push(`${at}: layer "${r.layer}" is not one of ${LAYERS.join(', ')}`);
    if (typeof r.on !== 'boolean') out.push(`${at}: on must be true or false`);
    if (r.on === false && !(r.off?.why && r.off?.by)) out.push(`${at}: an off rule says why and who turned it off (off: { why, by })`);
    if (!r.rule || !r.evidence) out.push(`${at}: rule and evidence are both needed`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.review || '')) out.push(`${at}: review must be a date YYYY-MM-DD`);
    if (r.layer === 'prose') {
      if (!r.why_no_check) out.push(`${at}: a prose rule says why no check can exist (why_no_check)`);
    } else if (!r.check || !fs.existsSync(path.join(ROOT, r.check))) out.push(`${at}: check ${r.check} does not exist (orphan rule)`);
    if (['gate', 'gate-advisory'].includes(r.layer) && r.check) {
      const mine = runs.filter(x => `styles/stick-man/${x.tool}` === r.check);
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
    const lines = strip(fs.readFileSync(f, 'utf8')).split('\n');
    for (const r of rules) for (const c of r.copies || []) {
      const re = new RegExp(c, 'i');
      lines.forEach((l, i) => { if (re.test(l)) out.push(`rule ${r.id}: hand copy at ${path.relative(ROOT, f)}:${i + 1} ("${l.trim().slice(0, 70)}"): delete it, the skill's generated block states it`); });
    }
  }
  return out;
}

const where = r => r.layer === 'prose' ? 'none: ' + r.why_no_check : `\`${r.check}\``;
export async function render(rules) {
  const on = rules.filter(r => r.on), off = rules.filter(r => !r.on);
  const rows = [];
  for (const r of on) rows.push(`| ${(await text(r)).text ?? r.rule} | ${r.kind} | ${r.layer} | ${where(r)} |`);
  return [BEGIN, '| Rule | Kind | Layer | Enforced by |', '| --- | --- | --- | --- |', ...rows,
    ...(off.length ? ['', `Off: ${off.map(r => `\`${r.id}\` (${r.off?.why})`).join(', ')}.`] : []), END].join('\n');
}

export function block(s) {
  const a = s.indexOf(BEGIN), b = s.indexOf(END);
  return a < 0 || b < a ? null : s.slice(a, b + END.length);
}

export function isOn(id, dir = STORE) {
  const f = path.join(dir, `${id}.json`);
  return !fs.existsSync(f) || JSON.parse(fs.readFileSync(f, 'utf8')).on !== false;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rules = load(), args = process.argv.slice(2);
  if (args.includes('--list')) { for (const r of rules) console.log([r.id, r.kind, r.layer, r.on ? 'on' : 'OFF', r.check || '-'].join('\t')); process.exit(0); }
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
