// Void gate (P1q world r1, Kai 01/12: "1 world mà để lộ là chúng ta đang 'ở' mô phỏng thì dở"): the camera never sees past
// the edge of the world. Measured on the film's own page (tools/gates/voidpass.html): every frame posed as rendered, then
// drawn once more with an id material, per pixel what the lens hits:
//   void   the share of the frame where no place stands: sky or nothing below +3 deg (where a city should be), fog and air
//          that hide what is there (fade > 0.85), bare ground farther than 6 m from every built thing (past the sets)
//   back   the share where the lens sees the back of a one-sided face: a cut-away wall, a set's open side, a floor from under
// A fault: VOID_MAX or BACK_MAX passed RUN (3) frames in a row (one frame alone is unseen, Kai 18/11).
// Limits written before the first measure (01/12 11:10): VOID_MAX 0.10, BACK_MAX 0.005.
//   node styles/stick-man/tools/gates/voidgate.mjs films/<slug> [--size 90x160] [--step 1] [--frames a-b] [--json 1]
//        -> review/void.json (every frame measured) and review/void.md; exit 1 on a fault, 2 unmeasured
// --cached 1: judge review/void.json as it is (no page); the rows are only as fresh as the film they were measured on.
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { defineGate, cli } from './lib/gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CODE = ['tools/gates/voidgate.mjs', 'tools/gates/voidpass.html', 'tools/gates/voidid.js'];
const RUN = 3;

/** measure every frame of a film on its page: [{ f, sky, fog, bare, back, void, cam }] */
export async function measureFilm(film, { size = '90x160', step = 1, frames = null, log = () => {} } = {}) {
  const { serveFiles, launchGpu } = await import('../render/pageserver.mjs');
  const [w, h] = size.split('x').map(Number), server = await serveFiles(ROOT), browser = await launchGpu();
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    let fail; const failed = new Promise((_, no) => { fail = no; }); page.on('pageerror', e => fail(new Error(`void pass page: ${e}`)));
    await page.goto(`http://127.0.0.1:${server.address().port}/styles/stick-man/tools/gates/voidpass.html?film=${path.relative(ROOT, film)}&capture=1`);
    await Promise.race([page.waitForFunction(() => window.__voidReady || false, null, { timeout: 180000 }), failed]);
    const [F0, F1] = frames || await page.evaluate(() => window.__F), out = [];
    for (let f = F0; f <= F1; f += step) { out.push(await page.evaluate(n => window.__void(n), f)); if (f % 150 === 0) log(`void f${f} ${out.at(-1).void}`); }
    return out;
  } finally { await browser.close(); server.close(); }
}

async function load(A, film) {
  if (!film) return { error: GATE.usage };
  const file = path.join(film, 'review', 'void.json');
  let M;
  if (A.cached) { if (!fs.existsSync(file)) return { error: `no ${file}` }; M = JSON.parse(fs.readFileSync(file, 'utf8')).frames; }
  else {
    M = await measureFilm(film, { size: A.size, step: +(A.step || 1), log: s => console.error(s) });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ film: path.relative(ROOT, film), measured: new Date().toISOString(), size: A.size || '90x160', frames: M }) + '\n');
  }
  return { rows: M.map(m => ({ f: m.f, void: [{ share: m.void, sky: m.sky, fog: m.fog, bare: m.bare }], back: [{ share: m.back }] })) };
}

const num = x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1;
function judge(rows, L) {
  const faults = []; let checked = 0, unmeasured = 0;
  for (const [k, lim] of [['void', L.VOID_MAX], ['back', L.BACK_MAX]]) {
    let run = [];
    const close = () => { if (run.length >= RUN) faults.push({ kind: k, f: run[0].f, to: run.at(-1).f, frames: run.length, max: Math.max(...run.map(x => x.v)), want: `<= ${lim}` }); run = []; };
    for (const r of [...rows].sort((a, b) => a.f - b.f)) {
      const es = Array.isArray(r[k]) ? r[k] : [];
      if (!es.length) { unmeasured++; close(); continue; }
      for (const e of es) {
        if (!num(e.share)) { unmeasured++; close(); continue; }
        checked++;
        if (e.share > lim) run.push({ f: r.f, v: e.share }); else close();
      }
    }
    close();
  }
  return { faults, checked, unmeasured };
}

const row = (f, v, b = 0) => ({ f, void: [{ share: v }], back: [{ share: b }] });
export const GATE = defineGate({
  id: 'voidgate',
  usage: 'node styles/stick-man/tools/gates/voidgate.mjs films/<slug> [--size 90x160] [--step 1] [--frames a-b] [--cached 1] [--json 1]',
  limits: {
    VOID_MAX: { value: 0.10, resolution: 0.0001, worse: 'higher' },
    BACK_MAX: { value: 0.005, resolution: 0.0001, worse: 'higher' },
  },
  measures: {
    void: { value: 'share', limit: 'VOID_MAX', code: CODE, min: 0, required: true },
    back: { value: 'share', limit: 'BACK_MAX', code: CODE, min: 0, required: true },
  },
  load, judge,
  summary: v => `void ${v.state}: ${v.checked} frame measures, ${v.faults.length} runs over the limit, ${v.unmeasured} unmeasured`,
  report: v => v.faults.map(x => `${x.kind.toUpperCase()} f${x.f}-${x.to} (${(x.f / 30).toFixed(1)}-${(x.to / 30).toFixed(1)} s, ${x.frames} frames): max ${x.max} (wants ${x.want})`),
  after(v, film) {
    if (!film || !fs.existsSync(path.join(film, 'review'))) return;
    fs.writeFileSync(path.join(film, 'review', 'void.md'), ['# void (tools/gates/voidgate.mjs)', '', ...GATE.report(v).map(l => `- ${l}`), '', GATE.summary(v), ''].join('\n'));
  },
  controls: [
    { name: 'a street shot: buildings to the horizon', rows: [0, 1, 2, 3].map(f => row(f, 0.02)), must: 'PASS' },
    { name: 'A1 0:10: a box room floating on a purple void', rows: [0, 1, 2, 3].map(f => row(f, f ? 0.62 : 0.02)), must: 'FAIL' },
    { name: 'a room seen from outside its cut wall', rows: [0, 1, 2, 3].map(f => row(f, 0.01, 0.08)), must: 'FAIL' },
    { name: 'one frame of void alone (unseen)', rows: [0, 1, 2, 3].map(f => row(f, f === 2 ? 0.5 : 0.02)), must: 'PASS' },
  ],
});

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) process.exit(await cli(GATE, process.argv.slice(2)));
export default GATE;
