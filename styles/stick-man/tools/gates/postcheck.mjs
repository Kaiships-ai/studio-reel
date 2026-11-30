// Post checks (◇5): a sound plan with intent (silences, sound transitions), the delivery package a platform needs, and
// the final file's spec. The judged half (final QA on a phone by a fresh reviewer) is evidence in GATES.json.
//   node styles/stick-man/tools/gates/postcheck.mjs films/<slug>        -> review/postcheck.md, exit 1 on a FAIL
// audio/sound-plan.json: { "scenes": [ { "scene": "S5", "bed": "...", "foley": ["..."], "music": "build|hold|silence|drop|...",
//   "silence": "why", "transition": "J|L|none" } ] }
// On the gate contract (lib/gate.mjs): load reads the film into one row: `plan` (the sound plan's counts: planned silences,
// sound transitions, scenes with no plan or an incomplete one; [] with no plan), the delivery files missing, the final
// render's probe and `mix` (its loudness, lufs, and how far it is from -14 LUFS, dev). FAIL any FAIL below; UNMEASURED a
// count or a loudness that is not a number (audio/levels.txt with no LUFS figure in it).
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { finalRender } from '#tools/render/renders.mjs';
import { defineGate, cli } from './lib/gate.mjs';

// SILENCES: planned silences (before the turn or the peak); TRANSITIONS: J/L sound cuts (a WARN under it); LUFS, LUFS_TOL: the mix
export const SILENCES = 2, TRANSITIONS = 2, LUFS = -14, LUFS_TOL = 0.5;

function load(A, DIR) {
  if (!DIR) return { error: 'usage: postcheck.mjs films/<slug>' };
  const F = p => path.join(DIR, p), J = p => fs.existsSync(F(p)) ? JSON.parse(fs.readFileSync(F(p), 'utf8')) : null;
  const P = J('audio/sound-plan.json'), SB = J('storyboard.json') || {}, row = { f: 0, film: path.basename(DIR), plan: [], missing: [], hooks: 0, final: null, probe: null, levels: false, mix: [] };
  if (P) {
    const sc = P.scenes || [], mj = J('audio/music.json');
    row.plan.push({
      noPlan: (SB.scenes || []).filter(c => !sc.some(x => x.scene === c.id)).map(c => c.id),
      incomplete: sc.filter(x => !x.bed || !(x.foley || []).length || !x.music).map(x => x.scene),
      silences: sc.filter(x => x.silence || x.music === 'silence' || x.music === 'drop').length,
      transitions: sc.filter(x => /^[JL]$/.test(x.transition || '')).length,
      musicIgnores: !!mj && !JSON.stringify(mj).match(/silence|drop|wait/),
    });
  }
  row.final = finalRender(F('renders'));
  for (const [f, why] of [['deliver/cover.jpg', 'the cover frame, chosen on purpose'], ['deliver/caption.txt', 'caption + hashtags (skill ig-caption)'],
    ['deliver/subtitles.srt', 'subtitles file'], ['CREDITS', 'voice, music samples, fonts and their licences (DIRECTOR.md §11)']])
    if (!fs.existsSync(F(f))) row.missing.push({ file: f, why });
  row.hooks = fs.existsSync(F('deliver')) ? fs.readdirSync(F('deliver')).filter(f => /^hook-.*\.mp4$/.test(f)).length : 0;
  if (row.final) {
    const p = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', F(`renders/${row.final}`)], { capture: true });
    if (p.status === 0) {
      const j = JSON.parse(p.stdout), v = j.streams.find(s => s.codec_type === 'video'), a = j.streams.find(s => s.codec_type === 'audio');
      row.probe = { video: !!v, width: v?.width, height: v?.height, fps: v?.r_frame_rate, audio: !!a };
    } else row.probe = { failed: true };
    const lv = fs.existsSync(F('audio/levels.txt')) ? fs.readFileSync(F('audio/levels.txt'), 'utf8') : '';
    row.levels = !!lv;
    const m = lv.match(/(-?\d+(?:\.\d+)?)\s*LUFS/i);
    if (m) row.mix.push({ lufs: Number(m[1]), dev: Math.abs(Number(m[1]) - LUFS) });
  }
  return { rows: [row] };
}

const count = x => Number.isInteger(x) && x >= 0;
// rows -> { faults, checked, unmeasured, info: { out, film, final } } (out: every FAIL and WARN in the report's order)
function judge(rows, L) {
  const out = [], add = (lvl, id, msg) => out.push({ lvl, id, msg }); let checked = 0, unmeasured = 0, film = null, final = null;
  for (const r of rows) {
    film ??= r.film; final ??= r.final;
    // ---- sound plan (DIRECTOR.md §6): three layers per scene, at least two real silences, at least two sound transitions
    if (!Array.isArray(r.plan)) unmeasured++;
    else if (!r.plan.length) { checked++; add('FAIL', 'S1', 'audio/sound-plan.json is missing: bed, foley and music state per scene, from the animatic cue map'); }
    for (const p of Array.isArray(r.plan) ? r.plan : []) {
      for (const id of p.noPlan || []) add('FAIL', 'S1', `scene ${id} has no sound plan`);
      for (const id of p.incomplete || []) add('FAIL', 'S1', `${id}: needs bed, foley and a music state`);
      if (!count(p.silences)) unmeasured++;
      else { checked++; if (p.silences < L.SILENCES) add('FAIL', 'S2', `${p.silences} planned silence(s): at least two, before the turn or the peak`); }
      if (count(p.transitions) && p.transitions < TRANSITIONS) add('WARN', 'S3', `${p.transitions} sound transition(s) (J/L cut): use sound to cross at least two cuts`);
      if (p.musicIgnores && count(p.silences) && p.silences) add('FAIL', 'S4', 'the sound plan has silences but audio/music.json has no silence, drop or wait section: the music arc ignores the plan');
    }
    // ---- the delivery package
    if (!r.final) add('FAIL', 'P1', 'no final render in renders/');
    for (const m of r.missing || []) add('FAIL', 'P2', `${m.file} missing: ${m.why}`);
    if (!r.hooks) add('WARN', 'P3', 'no alternative hook cut (deliver/hook-*.mp4) for an A/B test');
    // ---- the final file's spec
    if (r.final) {
      const v = r.probe;
      if (v && !v.failed) {
        if (!v.video || v.width !== 1080 || v.height !== 1920) add('FAIL', 'P4', `${r.final} is ${v.width}x${v.height}, not 1080x1920`);
        if (v.video && v.fps !== '30/1') add('FAIL', 'P4', `${r.final} runs at ${v.fps}, not 30 fps`);
        if (!v.audio) add('FAIL', 'P4', `${r.final} has no audio`);
      } else add('WARN', 'P4', 'ffprobe not available: file spec not checked');
      if (!r.levels) add('FAIL', 'P5', `audio/levels.txt missing: run python styles/stick-man/tools/run/mix.py films/${r.film}`);
      else if (!Array.isArray(r.mix) || !r.mix.length) unmeasured++;   // a levels file with no LUFS figure measured nothing
      else for (const m of r.mix) {
        if (typeof m.dev !== 'number' || !Number.isFinite(m.dev) || m.dev < 0) { unmeasured++; continue; }
        checked++; if (m.dev > L.LUFS_TOL) add('FAIL', 'P5', `mix at ${m.lufs} LUFS (target −14 ± 0.5)`);
      }
    }
  }
  return { faults: out.filter(o => o.lvl === 'FAIL'), checked, unmeasured, info: { out, film, final } };
}

const nWarn = v => (v.info?.out || []).length - v.faults.length;
const good = (o = {}) => [{ f: 0, film: 'toy', plan: [{ noPlan: [], incomplete: [], silences: 2, transitions: 2, musicIgnores: false }], missing: [], hooks: 1,
  final: 'toy_v1.mp4', probe: { video: true, width: 1080, height: 1920, fps: '30/1', audio: true }, levels: true, mix: [{ lufs: -14.2, dev: 0.2 }], ...o }];
export const gate = defineGate({
  id: 'postcheck',
  usage: 'usage: postcheck.mjs films/<slug>',
  limits: { SILENCES: { value: SILENCES, resolution: 1, worse: 'lower' }, LUFS_TOL: { value: LUFS_TOL, resolution: 0.01, worse: 'higher' } },
  measures: {
    silences: { in: 'plan', value: 'silences', limit: 'SILENCES', required: true, min: 0, code: ['tools/gates/postcheck.mjs'] },
    loudness: { in: 'mix', value: 'dev', limit: 'LUFS_TOL', min: 0, code: ['tools/gates/postcheck.mjs'] },
  },
  load,
  judge,
  after: (v, DIR) => {
    if (!DIR) return;
    fs.mkdirSync(path.join(DIR, 'review'), { recursive: true });
    fs.writeFileSync(path.join(DIR, 'review/postcheck.md'), [`# Post check · ${path.basename(DIR)}`, '', `**${v.state}**: ${v.faults.length} FAIL, ${nWarn(v)} WARN${v.unmeasured ? `, ${v.unmeasured} unmeasured (audio/levels.txt with no LUFS figure, or a count that is not a number)` : ''}`, '',
      '| Level | Check | What |', '| --- | --- | --- |', ...(v.info?.out || []).map(o => `| ${o.lvl} | ${o.id} | ${o.msg} |`)].join('\n') + '\n');
  },
  summary: v => `review/postcheck.md: ${v.state} · ${v.faults.length} FAIL, ${nWarn(v)} WARN${v.info?.final ? ` · final ${v.info.final}` : ''}`,
  controls: [
    { name: 'a full package: two silences, the spec, a mix at -14.2 LUFS', rows: good(), must: 'PASS' },
    { name: 'one planned silence', rows: good({ plan: [{ noPlan: [], incomplete: [], silences: 1, transitions: 2, musicIgnores: false }] }), must: 'FAIL' },
    { name: 'a mix at -12 LUFS', rows: good({ mix: [{ lufs: -12, dev: 2 }] }), must: 'FAIL' },
    { name: 'no sound plan', rows: good({ plan: [] }), must: 'FAIL' },
    { name: 'a 720x1280 final', rows: good({ probe: { video: true, width: 720, height: 1280, fps: '30/1', audio: true } }), must: 'FAIL' },
    { name: 'no final render', rows: good({ final: null, mix: [] }), must: 'FAIL' },
    { name: 'one sound transition is a WARN, not a FAIL', rows: good({ plan: [{ noPlan: [], incomplete: [], silences: 2, transitions: 1, musicIgnores: false }] }), must: 'PASS' },
    { name: 'audio/levels.txt with no LUFS figure', rows: good({ mix: [] }), must: 'UNMEASURED' },
  ],
});
export default gate;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
