// Kit use (◇4, ◇5): a film uses the kit features every stick-man film needs, or waives one on record. One row per
// feature in KIT; a waiver is an approved DECISIONS.json entry { "waives": "<id>", "by": "kai", "at": "<date>",
// "status": "approved", "decision": "<why>" }, so an old film opts out on record and never by silence.
//   node styles/stick-man/tools/gates/kituse.mjs films/<slug> [--gate 4|5] [--json 1]   -> review/kituse.md, exit 1 when a feature is missing
// On the gate contract (lib/gate.mjs): load checks the film into one row whose `kit` holds one entry per feature with
// `missing`, the count of what is missing (acts with no life, 1 for a missing backdrop, file or bench row), and `of`, how
// many things it looked at where that is a count (life: the acts); the judge fails an entry over MISSING (0) that no
// approved waiver covers. Nothing looked at (life with no acts) or a count that is not a whole number >= 0 is unmeasured.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineGate, runGate, cli } from './lib/gate.mjs';
import { loadReel } from '#tools/render/reel_load.mjs';
import { finalRender } from '#tools/render/renders.mjs';
import { STYLE_PRESETS } from '#engine/motion.js';
import { loadBench, gapTable, tableMarkdown } from '#tools/review/refbench.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const BENCH = path.join(HERE, '../../bench');

const lifeOf = st => typeof st === 'string' ? STYLE_PRESETS[st]?.life : st?.life;
const setCallsBackdrop = mod => { const f = mod && path.join(ROOT, mod); return !!f && fs.existsSync(f) && /\bbackdrop\s*\(/.test(fs.readFileSync(f, 'utf8')); };
const list = names => names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ');

export const KIT = [
  { id: 'life', gates: ['4', '5'], step: '[2.1] [3.4]', what: 'moving hold: every act sets the style dial `life` above 0',
    count: f => ({ missing: f.acts.filter(a => !(lifeOf(a.style) > 0)).length, of: f.acts.length }),
    check: f => { const off = f.acts.filter(a => !(lifeOf(a.style) > 0)).map(a => a.name || '?');
      return off.length ? `${off.length} of ${f.acts.length} acts set no \`life\` (${list(off)}): the engine default 0.75 plays, but the film must set \`life\` on record: give each act style { ...STYLE_PRESETS.kaiships, life: 0.75 }` : null; } },
  { id: 'depth', gates: ['4', '5'], step: '[1.2] [2.2] [3.4b]', what: 'far backdrop rows behind the set: an act `backdrop: { rows, tint }` or a set that calls backdrop()',
    check: f => f.acts.some(a => a.backdrop?.rows?.length || setCallsBackdrop(a.setModule)) ? null
      : `no act has \`backdrop: { rows, tint }\` and no set calls backdrop() (${f.acts.length} acts): place the far town rows per set (stick-man-depth.md)` },
  { id: 'sound-plan', gates: ['5'], step: '[4.0]', what: '`audio/sound-plan.json`: bed, foley and music state per scene',
    check: f => f.has('audio/sound-plan.json') ? null : 'audio/sound-plan.json is missing (SKILL.md [4.0])' },
  { id: 'music', gates: ['5'], step: '[1.6p] [4.1]', what: 'mixed by the kit mixer, music from a fitted kit track named in CREDITS',
    check: f => {
      const lv = f.read('audio/levels.txt');
      if (!lv) return 'audio/levels.txt is missing: mix with styles/stick-man/tools/run/mix.py';
      if (!lv.includes('kit mixer styles/stick-man/tools/run/mix.py')) return 'audio/levels.txt was not written by the kit mixer (styles/stick-man/tools/run/mix.py)';
      const src = lv.match(/^voice: .*?;\s+music: (.*?);\s+ambience:/m)?.[1] || 'none';
      const files = src.match(/^track (.+?)(?:, \d+ segments| \(--music\))/)?.[1].split(' + ').map(x => path.basename(x));
      if (!files) return `music source is "${src}": fit a track from sound/RESEARCH.md with sound_fit.py (a placed stem or none hides where the music came from)`;
      const credits = f.read('CREDITS') || '', unnamed = files.filter(x => !credits.includes(x.replace(/\.[^.]+$/, '')));
      return unnamed.length ? `music ${unnamed.join(', ')} is not named in CREDITS` : null;
    } },
  { id: 'refbench', gates: ['5'], step: '[4.4] ◇5', what: '`review/refbench.json`: the Rick bench row of the final mp4',
    check: f => {
      if (!f.final) return 'no final render in renders/ to bench';
      const row = f.json('review/refbench.json'), cmd = `node styles/stick-man/tools/review/refbench.mjs films/${f.slug}/renders/${f.final} --stems films/${f.slug}/audio/stems --out films/${f.slug}/review/refbench.json`;
      if (!row) return `review/refbench.json is missing: ${cmd}`;
      if (row.source !== f.final) return `review/refbench.json measures ${row.source}, not the final ${f.final}: ${cmd}`;
      return f.mtime('review/refbench.json') < f.mtime(`renders/${f.final}`) ? `review/refbench.json is older than ${f.final}: ${cmd}` : null;
    } },
];

export function waiverFor(decisions, id) {
  return (decisions?.decisions || []).find(d => d.waives === id && d.status === 'approved' && d.by === 'kai' && Number.isFinite(Date.parse(d.at)));
}

// the film folder and its gate (4|5) -> one entry per feature: { id, step, what, missing, of?, waived, ok, why }
export async function kitUse(dir, gate) {
  const F = p => path.join(dir, p), has = p => fs.existsSync(F(p)), read = p => has(p) ? fs.readFileSync(F(p), 'utf8') : null;
  const json = p => has(p) ? JSON.parse(read(p)) : null, acts = [];
  for (const r of ['reel.js', 'reel2.js']) if (has(r)) { const R = await loadReel(dir, r); acts.push(...(R.acts || [R])); }
  const film = { slug: path.basename(dir), acts, has, read, json, final: finalRender(F('renders')), mtime: p => has(p) ? fs.statSync(F(p)).mtimeMs : 0 };
  const decisions = json('DECISIONS.json');
  return KIT.filter(k => k.gates.includes(gate)).map(k => {
    const miss = k.check(film), w = miss && waiverFor(decisions, k.id), n = k.count ? k.count(film) : { missing: miss ? 1 : 0 };
    return { id: k.id, step: k.step, what: k.what, ...n, waived: !!w, ok: !miss || !!w, why: !miss ? 'in use' : w ? `waived: ${w.id || '?'} by ${w.by}, ${w.at} · ${w.decision || ''}` : miss + (!w && (decisions?.decisions || []).some(d => d.waives === k.id) ? ' (a waiver must be Kai\'s: approved, by "kai", dated)' : '') };
  });
}

export function benchTable(dir) {
  const row = JSON.parse(fs.readFileSync(path.join(dir, 'review/refbench.json'), 'utf8'));
  return tableMarkdown(gapTable({ ...loadBench(BENCH), ours: [row] }), [row.id]);
}

export const MISSING = 0;
const CODE = ['tools/gates/kituse.mjs'];
const count = n => Number.isInteger(n) && n >= 0;
// rows -> { faults: [feature entries], checked, unmeasured, info: { kit: [entry + state] } }: a feature missing more than
// MISSING with no approved waiver fails; a count that is not a whole number >= 0, or a feature that looked at nothing
// (`of` 0: life on a reel with no acts), is unmeasured, never a pass
function judge(rows, { MISSING }) {
  const faults = [], kit = []; let checked = 0, unmeasured = 0;
  for (const r of rows) {
    if (!Array.isArray(r.kit)) { unmeasured++; continue; }
    for (const k of r.kit) {
      if (!count(k.missing) || (k.of != null && !(count(k.of) && k.of > 0))) { unmeasured++; kit.push({ ...k, state: 'UNMEASURED' }); continue; }
      checked++; const bad = k.missing > MISSING && !k.waived;
      if (bad) faults.push(k);
      kit.push({ ...k, state: bad ? 'FAIL' : 'PASS' });
    }
  }
  return { faults, checked, unmeasured, info: { kit } };
}

const why = k => k.state === 'UNMEASURED' ? `measured nothing (${k.of === 0 ? 'no acts to check' : `count ${k.missing}`})` : k.state === 'PASS' && !k.waived ? 'in use' : k.why;
const feature = (id, missing, o = {}) => ({ id, step: '-', what: '-', missing, waived: false, why: missing ? `${id} is missing` : 'in use', ...o });
const ROWS = (...kit) => [{ f: 0, kit }];
export const gate = defineGate({
  id: 'kituse',
  usage: 'usage: kituse.mjs films/<slug> [--gate 4|5] [--json 1]',
  limits: { MISSING: { value: MISSING, resolution: 1, worse: 'higher' } },
  measures: { kit: { code: CODE, value: 'missing', limit: 'MISSING', required: true, min: 0 } },
  load: async (A, film) => {
    const g = A.gate ?? '5';
    if (!film || !['4', '5'].includes(g)) return { error: gate.usage };
    if (!fs.existsSync(path.join(film, 'reel.js'))) return { error: `${path.relative(ROOT, film)}: no reel.js` };
    return { rows: [{ f: 0, kit: await kitUse(film, g) }] };
  },
  judge,
  after: (v, film, A) => {
    if (!film) return;
    const g = A.gate ?? '5', kit = v.info?.kit || [];
    const rb = kit.find(k => k.id === 'refbench'), bench = g === '5' && rb?.state === 'PASS' && !rb.waived ? ['', '## Rick bench, final vs Rick', '', benchTable(film)] : [];
    fs.mkdirSync(path.join(film, 'review'), { recursive: true });
    fs.writeFileSync(path.join(film, 'review/kituse.md'), [`# Kit use · ${path.basename(film)} · ◇${g}`, '', `**${v.state}**`, '',
      '| Feature | Step | OK | Why |', '| --- | --- | --- | --- |', ...kit.map(k => `| ${k.id} | ${k.step} | ${k.state} | ${why(k).replace(/\|/g, '/')} |`),
      '', 'A feature a film does not use needs an approved DECISIONS.json entry `{ "waives": "<id>", "by": "kai", "at": "<date>", "status": "approved" }`.', ...bench].join('\n') + '\n');
  },
  report: v => (v.info?.kit || []).map(k => `${k.state} ${k.id.padEnd(10)} ${why(k)}`),
  summary: v => `review/kituse.md: ${v.state}${v.faults.length ? ` · missing ${v.faults.map(k => k.id).join(', ')}` : ''}`,
  controls: [
    { name: 'every feature in use', rows: ROWS(feature('life', 0, { of: 2 }), feature('depth', 0), feature('music', 0)), must: 'PASS' },
    { name: 'a missing backdrop waived by Kai on record', rows: ROWS(feature('depth', 1, { waived: true, why: 'waived: W1 by kai' })), must: 'PASS' },
    { name: '1 of 2 acts set no life', rows: ROWS(feature('life', 1, { of: 2 }), feature('depth', 0)), must: 'FAIL' },
    { name: 'no sound plan', rows: ROWS(feature('sound-plan', 1)), must: 'FAIL' },
    { name: 'life on a reel with no acts (nothing looked at)', rows: ROWS(feature('life', 0, { of: 0 })), must: 'UNMEASURED' },
  ],
});
export default gate;

// the film folder and gate -> the Verdict (lib/gate.mjs)
export const kituse = async (dir, g = '5') => runGate(gate, [{ f: 0, kit: await kitUse(dir, g) }]);

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
