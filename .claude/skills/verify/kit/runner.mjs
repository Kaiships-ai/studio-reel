import fs from 'node:fs'; import path from 'node:path'; import net from 'node:net'; import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, FILM, stamp, launch, tmpProfile, page, url, pausePlay } from '../studio-lib.mjs';
import { start } from '../../../../kit/env.mjs';
import { KitBlocked, KitStuck, KitFail, runStatus, verdictStatus, mdLine } from './pure.mjs';
import { jump, press, until, dump } from './helpers.mjs';

export const PORT = 5194;
export const COPY = 'films/verify-lines';
export const EVID = path.join(ROOT, 'films/verify-evidence/lines');
const PROFILE = path.join(EVID, 'profile'), PROFILE_JSON = path.join(EVID, 'profile.json');
const rel = p => path.relative(ROOT, p);

// the key is the tree hash of the code the studio serves, not HEAD: a kit-only commit keeps the warm profile and the control floor
export const gitHead = () => crypto.createHash('sha1').update(execFileSync('git', ['rev-parse', 'HEAD:core', 'HEAD:kit', 'HEAD:styles'], { cwd: ROOT, encoding: 'utf8' })).digest('hex').slice(0, 8);
const busy = port => new Promise(ok => { const c = net.connect(port, '127.0.0.1'); c.on('connect', () => { c.destroy(); ok(true); }); c.on('error', () => ok(false)); });
const chromes = () => { try { return execFileSync('pgrep', ['-f', 'Google Chrome'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).length; } catch { return 0; } };
const holder = port => { try { return execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).split('\n')[1]?.split(/\s+/).slice(0, 2).join(' pid ') ?? 'unknown'; } catch { return 'unknown'; } };

async function startServer() {
  if (await busy(PORT)) throw new KitBlocked(`port ${PORT} is busy (${holder(PORT)}): stop it, the kit pins this port`);
  const child = start('node', [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), COPY, '--port', String(PORT), '--no-open'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { child.stdout.on('data', d => /studio:/.test(String(d)) && ok()); child.on('exit', c => no(new KitBlocked(`studio server exited ${c}`))); setTimeout(() => no(new KitBlocked('studio server did not start in 20 s')), 20000); });
  return { stop: () => child.kill('SIGTERM') };
}
function prepareFilm(film) {
  fs.mkdirSync(path.join(ROOT, COPY), { recursive: true });
  execFileSync('rsync', ['-a', '--exclude', 'renders', '--exclude', 'review', path.join(ROOT, film) + '/', path.join(ROOT, COPY) + '/']);
  const bytes = fs.readFileSync(path.join(ROOT, film, 'film.json'));
  fs.mkdirSync(path.join(EVID, 'pristine'), { recursive: true });
  fs.writeFileSync(path.join(EVID, 'pristine', `${path.basename(film)}.json`), bytes);
  return bytes;
}
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

function newSession(env, run, runDir) {
  const s = { id: env.id, run, at: env.o.at, port: PORT, head: env.head, profile: env.o.profile, filmRel: COPY, filmJson: path.join(ROOT, COPY, 'film.json'), filmDir: path.join(ROOT, COPY),
    pristine: env.pristine, runDir, tag: '', F1: 0, floor: env.floor, headDir: env.headDir, page: null, state: { checks: [], last: null, errs: [], pages: [], ctxs: [] } };
  s.pageErrors = () => s.state.errs.filter(e => !/404/.test(e));
  s.restoreFilm = () => restoreFilm(s);
  s.reset = async () => { await closeAll(s); if (!restoreFilm(s)) throw new KitFail('restore did not give the pristine film.json'); if (env.cloneCtx && s.profile === 'warm') env.ctx = await env.cloneCtx(); await openMain(s, env); };   // kit fix: a reopen after an edit got a spoiled cache (profile not warm): every reopen gets a fresh clone
  s.fresh = async () => { const dir = tmpProfile(), ctx = await launch(dir); s.state.ctxs.push({ ctx, dir }); return openView(s, ctx, { fresh: true }); };
  s.needFloor = () => { if (!s.floor) throw new KitBlocked(`no control floor for head ${s.head}: run \`node .claude/skills/verify/kit/run.mjs control\` first`); return s.floor; };
  s.write = (name, v) => { fs.mkdirSync(s.headDir, { recursive: true }); fs.writeFileSync(path.join(s.headDir, name), typeof v === 'string' ? v : JSON.stringify(v, null, 1) + '\n'); };
  return s;
}
function restoreFilm(s) {
  const tmp = s.filmJson + '.tmp'; fs.writeFileSync(tmp, s.pristine); fs.renameSync(tmp, s.filmJson);
  return fs.readFileSync(s.filmJson).equals(s.pristine);
}
async function closeAll(s) {
  for (const p of s.state.pages) await p.close().catch(() => { }); s.state.pages = [];
  for (const { ctx, dir } of s.state.ctxs) { await ctx.close().catch(() => { }); fs.rmSync(dir, { recursive: true, force: true }); } s.state.ctxs = [];
}
async function openView(base, ctx, { fresh = false, cold = false } = {}) {
  const v = fresh ? Object.create(base) : base; v.page = await page(ctx); if (fresh) v.tag = 'fresh';
  base.state.pages.push(v.page);
  v.page.on('pageerror', e => base.state.errs.push(e.message)); v.page.on('console', m => { if (m.type() === 'error') base.state.errs.push('console: ' + m.text()); });
  await v.page.goto(url(PORT, COPY) + (fresh || base.profile === 'fresh' ? '&cache=0' : ''));
  await until(v, 'studio built (__studio.builtMs and __reel)', () => window.__studio?.builtMs != null && window.__reel);
  base.F1 = await v.page.evaluate(() => window.__F[1]);
  await v.page.bringToFront().catch(() => { });   // kit fix (suspected): a hidden page makes the studio's background fill (cacher) wait
  await v.page.evaluate(() => { window.__kit = 1; });
  await pausePlay(v.page);
  if (!fresh && base.profile === 'warm' && !cold) await until(v, `profile not warm for head ${base.head} port ${PORT}: run \`node .claude/skills/verify/kit/run.mjs warm\``, () => window.__studio.cachedMs != null);
  return v;
}
async function openMain(s, env) {
  await openView(s, env.ctx);
  await jump(s, s.at);
  if (env.o.tab) await press(s, { sel: `[data-tab="${env.o.tab}"]` });
  if (env.o.pick) await press(s, { a: 'p-pick', v: env.o.pick });
}

export async function withLine(id, o0, body, cli = {}) {
  const o = { film: FILM, at: 780, runs: 3, profile: 'warm', ...o0, ...(cli.runs ? { runs: cli.runs } : {}) };
  const head = gitHead(), headDir = path.join(EVID, head), evidence = path.join(headDir, id, stamp());
  fs.mkdirSync(evidence, { recursive: true });
  const v = { line: id, head, when: new Date().toISOString(), port: PORT, status: 'blocked', runs: [], cache: { cacheLeft: null, filmPath: COPY, filmTag: null }, restored: false, chromesAtStart: chromes(), evidence: rel(evidence) };
  const env = { id, o, head, headDir, ctx: null, pristine: null, floor: readJson(path.join(headDir, 'control.json')) };
  let srv = null, tmp = null, cur = null;
  const cleanup = async () => { if (cur) await closeAll(cur).catch(() => { }); await env.ctx?.close().catch(() => { }); srv?.stop(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); if (cur) v.restored = restoreFilm(cur); };
  // edits write into the browser's frame cache: every run works on its own APFS clone of the warm master, never on the master
  const cloneCtx = async () => { await env.ctx?.close().catch(() => { }); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); tmp = path.join(EVID, `run-profile-${process.pid}`); execFileSync('cp', ['-cR', PROFILE, tmp]); return launch(tmp); };
  env.cloneCtx = cloneCtx; env.restartServer = o.restartServer ?? true;
  const onSig = () => cleanup().finally(() => process.exit(130));
  process.once('SIGINT', onSig);
  try {
    env.pristine = prepareFilm(o.film);
    if (o.profile === 'warm') {
      const pj = readJson(PROFILE_JSON);
      if (!pj || pj.head !== head || pj.port !== PORT) throw new KitBlocked(`profile not warm for head ${head} port ${PORT} (has ${pj ? `${pj.head} port ${pj.port}` : 'none'}): run \`node .claude/skills/verify/kit/run.mjs warm\``);
    }
    srv = await startServer();
    if (o.profile === 'warm') env.ctx = await cloneCtx(); else { tmp = tmpProfile(); env.ctx = await launch(tmp); }
    for (let run = 1; run <= o.runs; run++) {
      if ((run > 1 || env.retried) && o.profile === 'warm') { env.ctx = await cloneCtx(); if (env.restartServer) { srv.stop(); await new Promise(r => setTimeout(r, 500)); srv = await startServer(); } }   // kit fix (suspected): server state after an effect edit kept the next run's cache from completing
      const runDir = path.join(evidence, `run-${run}`); fs.mkdirSync(runDir, { recursive: true });
      const s = cur = newSession(env, run, runDir), t0 = Date.now(); let err = null;
      try { if (!restoreFilm(s)) throw new KitFail('preflight: restore did not give the pristine film.json'); await openMain(s, env); await body(s, run); } catch (e) { err = e; if (!(e instanceof KitStuck || e instanceof KitFail || e instanceof KitBlocked)) { e.dump ??= await dump(s).catch(() => null); } }
      const r = { run, wall: `${((Date.now() - t0) / 1000).toFixed(1)} s`, status: runStatus(s.state.checks, err), checks: s.state.checks, errors: s.pageErrors() };
      if (err) { r.error = err.message; if (err instanceof KitStuck) r.stuck = { waitedOn: err.waitedOn, dump: err.dump }; if (err instanceof KitBlocked) r.blocked = err.reason; if (err.dump) fs.writeFileSync(path.join(runDir, 'dump.json'), JSON.stringify(err.dump, null, 1)); }
      try { const c = await s.page.evaluate(async film => ({ cacheLeft: window.__studio.cacheLeft ?? null, shownExact: !!window.__studio.shownExact, filmTag: (await (await fetch('/api/tag?film=' + encodeURIComponent(film))).json()).tag ?? null }), COPY); v.cache = { ...v.cache, ...c }; } catch { }
      await closeAll(s); v.restored = restoreFilm(s); r.restored = v.restored;
      if (err instanceof KitStuck && /profile not warm/.test(err.message) && !env.retried?.[run] && o.profile === 'warm') { (env.retried ??= {})[run] = 1; r.retried = 'cache did not fill on open (kit flake); run repeated once'; v.notes = [...(v.notes ?? []), `run ${run}: ${r.retried}`]; run--; continue; }   // kit: the open-time cache stall repeats once
      v.runs.push(r);
      if (r.status === 'stuck' || r.status === 'blocked') break;
    }
  } catch (e) {
    if (e instanceof KitBlocked) v.runs.push({ run: 0, status: 'blocked', blocked: e.reason, checks: [] }); else { v.runs.push({ run: 0, status: 'fail', error: String(e.stack || e), checks: [] }); }
  } finally {
    process.off('SIGINT', onSig); await cleanup();
  }
  v.status = verdictStatus(v.runs);
  const bad = v.runs.flatMap(r => r.checks.filter(c => !c.pass).map(c => `${c.name} measured ${JSON.stringify(c.measured)}, expected ${c.bar}`))[0];
  if (bad) v.repro = bad;
  fs.writeFileSync(path.join(evidence, 'result.json'), JSON.stringify(v, (k, x) => k === 'buf' ? undefined : x, 1) + '\n');
  const line = mdLine(v); fs.mkdirSync(headDir, { recursive: true }); fs.appendFileSync(path.join(headDir, 'results.md'), line + '\n'); console.log(line);
  return v;
}

export async function warm() {
  const head = gitHead(); prepareFilm(FILM); fs.mkdirSync(PROFILE, { recursive: true });
  const srv = await startServer(), ctx = await launch(PROFILE), t0 = Date.now();
  const base = { profile: 'warm', head, state: { checks: [], last: null, errs: [], pages: [], ctxs: [] }, runDir: PROFILE, F1: 0, tag: '', pageErrors: () => [] };
  try {
    const v = await openView(base, ctx, { cold: true });
    await v.page.waitForFunction(() => window.__studio.cachedMs != null, null, { timeout: 600000, polling: 1000 });
    const cachedMs = await v.page.evaluate(() => window.__studio.cachedMs);
    fs.writeFileSync(PROFILE_JSON, JSON.stringify({ head, port: PORT, cachedMs, film: COPY, when: new Date().toISOString() }, null, 1) + '\n');
    console.log(`warm · ${head} · port ${PORT} · cachedMs ${cachedMs} · ${((Date.now() - t0) / 1000).toFixed(0)} s wall`);
    return { head, cachedMs };
  } finally { await ctx.close().catch(() => { }); srv.stop(); }
}
