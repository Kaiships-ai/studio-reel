// Check, Feedback and History for the studio (B5 loop). Used by studio.mjs; lane.mjs reads the same lane files.
//   writeFilm(root, film, F, what)  the one way film.json is written: the version it replaces goes to <film>/history/<id>.json + history.jsonl
//   history / restore               the list of those versions; restore writes one back (as a new edit, so a restore can be undone)
//   check / checkState              runs the film's existing gates (--json 1), keeps review/check.json; green only while film.json is the file it ran on
//   feedback / lanes                one sentence for one stage (1-9) appended to <film>/lanes/<stage>.jsonl; every lane read back
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
export const STAGES = ['Script', 'Voice', 'Grey draft', 'People', 'Place + things', 'Light + effects', 'Camera', 'Check', 'Make the video'];
export const inRoot = (root, f) => f === root || f.startsWith(root + path.sep);
export const hostOk = (host, port) => host === `127.0.0.1:${port}` || host === `localhost:${port}`;
export const filmOk = film => /^films\/(?!\.)[\w.-]+$/.test(film);
const dir = (root, film) => { if (!filmOk(film)) throw new Error(`bad film ${film}`); return path.join(root, film); };
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const readJsonl = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];

export function writeFilm(root, film, F, what) {
  const D = dir(root, film), file = path.join(D, 'film.json'), H = path.join(D, 'history'), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, ind = old?.match(/^\{\n( +)"/)?.[1].length ?? 0, next = JSON.stringify(F, null, ind || undefined) + '\n';   // keep the file's own indent: one edit is a small diff, not a whole-file rewrite
  if (old != null && old !== next) {
    fs.mkdirSync(H, { recursive: true }); const id = `${Date.now()}`;
    fs.writeFileSync(path.join(H, `${id}.json`), old); fs.appendFileSync(path.join(D, 'history.jsonl'), JSON.stringify({ id, t: Date.now(), what: what || 'edit', before: sha(old) }) + '\n');
  }
  fs.writeFileSync(file + '.tmp', next); fs.renameSync(file + '.tmp', file);
}
// each entry: one edit. Its "go back here" = the film as it was right AFTER that edit = the version the NEXT edit replaced (the newest entry is the film now: now=true, nothing to restore)
const entries = (root, film) => readJsonl(path.join(dir(root, film), 'history.jsonl'));
export const history = (root, film) => entries(root, film).map((e, i, all) => ({ ...e, now: i === all.length - 1 })).reverse().slice(0, 40);
export function restore(root, film, id) {
  const all = entries(root, film), i = all.findIndex(e => e.id === String(id).replace(/\D/g, '')); if (i < 0) throw new Error(`no history version ${id}`);
  if (i === all.length - 1) return { ok: true, now: true };
  const f = path.join(dir(root, film), 'history', `${all[i + 1].id}.json`); if (!fs.existsSync(f)) throw new Error(`no history version ${id}`);
  writeFilm(root, film, JSON.parse(fs.readFileSync(f, 'utf8')), `back to after: ${all[i].what}`); return { ok: true };
}

// the gates Check runs: those that read the film itself (no render; voidgate judges its cached measure, never opens a browser). A gate that cannot measure shows as amber, never red.
const GATES = ['scriptlint', 'timing', 'textgate', 'voidgate'];
const FPS = 30;
// the files a gate judges that a render wrote, not film.json: older than film.json they show the film as it was, so the gate stays unmeasured
const MEASURED = { textgate: 'review/shot-rows.jsonl', voidgate: 'review/void.json' };
const sh = (cmd, args, cwd) => new Promise(ok => { let o = '', p = spawn(cmd, args, { cwd }), k = setTimeout(() => p.kill(), 20000); p.stdout.on('data', d => o += d); p.stderr.resume(); p.on('close', () => { clearTimeout(k); ok(o); }); p.on('error', () => ok('')); });
export async function check(root, film) {
  const D = dir(root, film), file = path.join(D, 'film.json'), tag = sha(fs.readFileSync(file, 'utf8')), rows = [];
  for (const g of GATES) {
    const m = MEASURED[g] && path.join(D, MEASURED[g]);
    if (m && fs.existsSync(m) && fs.statSync(m).mtimeMs < fs.statSync(file).mtimeMs) { rows.push({ gate: g, lvl: 'WARN', where: '', msg: `not measured for this film: ${MEASURED[g]} is older than film.json (needs a render)`, frame: null }); continue; }
    const out = await sh('nice', ['-n', '15', 'node', path.join(root, 'styles/stick-man/tools/gates', g + '.mjs'), film, '--json', '1', ...(g === 'voidgate' ? ['--cached', '1'] : [])], root);
    let v; try { v = JSON.parse(out); } catch { rows.push({ gate: g, lvl: 'WARN', where: '', msg: 'not measured here', frame: null }); continue; }
    const lines = v.info?.lines || [];
    for (const x of v.faults || []) { const m = /^L\d+/.exec(x.where || ''), ln = m && lines.find(l => l.id === m[0]);
      rows.push({ gate: g, id: x.id, lvl: x.lvl === 'FAIL' || v.state === 'FAIL' ? 'FAIL' : 'WARN', where: x.where || '', msg: x.msg || x.text || JSON.stringify(x),
        frame: Number.isFinite(x.frame) ? x.frame : Number.isFinite(x.f) ? x.f : ln ? Math.round(ln.t0 * FPS) : null }); }
    if (v.state === 'UNMEASURED') rows.push({ gate: g, lvl: 'WARN', where: '', msg: 'not measured here (needs a render)', frame: null });
  }
  const out = { t: Date.now(), tag, rows, green: !rows.some(r => r.lvl === 'FAIL') };
  fs.mkdirSync(path.join(D, 'review'), { recursive: true }); fs.writeFileSync(path.join(D, 'review/check.json'), JSON.stringify(out, null, 1)); return out;
}
export function checkState(root, film) {
  const D = dir(root, film), f = path.join(D, 'review/check.json'); if (!fs.existsSync(f)) return { ran: false, green: false };
  const c = JSON.parse(fs.readFileSync(f, 'utf8')), stale = c.tag !== sha(fs.readFileSync(path.join(D, 'film.json'), 'utf8'));
  return { ran: true, stale, green: c.green && !stale, t: c.t, rows: c.rows };
}

// one writer at a time per lane file, across processes (the studio's feedback, lane.mjs --next / --done): a lock dir made with mkdir (atomic), a stale one (a crashed writer) broken after 10 s
export function withLane(file, fn) {
  const lock = file + '.lock', t0 = Date.now(); fs.mkdirSync(path.dirname(file), { recursive: true });
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 10000) fs.rmSync(lock, { recursive: true, force: true });
      if (Date.now() - t0 > 15000) throw new Error(`lane ${file} is locked`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}
export function feedback(root, film, { stage, frame, selection, text }) {
  const s = Number(stage); if (!(s >= 1 && s <= 9)) throw new Error('stage must be 1-9'); if (!String(text || '').trim()) throw new Error('empty text');
  const f = path.join(dir(root, film), 'lanes', `${s}.jsonl`); fs.mkdirSync(path.dirname(f), { recursive: true });
  return withLane(f, () => {
    const n = readJsonl(f).length + 1, item = { id: `${s}-${n}`, t: Date.now(), stage: s, frame: frame ?? null, selection: selection ?? null, text: String(text).trim(), status: 'open' };
    fs.appendFileSync(f, JSON.stringify(item) + '\n'); return item;
  });
}
export const lanes = (root, film) => { const d = path.join(dir(root, film), 'lanes'); return fs.existsSync(d) ? fs.readdirSync(d).filter(n => n.endsWith('.jsonl')).flatMap(n => readJsonl(path.join(d, n))).sort((a, b) => b.t - a.t) : []; };
