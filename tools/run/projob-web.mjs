// A live board of the Mac Pro's projob jobs in a browser (Kai 03/12, docs/pro-queue.md): one page, pushed every second over
// Server-Sent Events, no libraries. Read only: `pueue status --json`, each job's job.json, the last line of its run.log and the
// film's oneline.json (the stage it is in). It writes nothing and sends no file beyond that last line.
//   node tools/run/projob-web.mjs [--host 127.0.0.1,192.168.0.102] [--port 8790]
// Its own file, not a projob.mjs subcommand: projob.mjs is what pueued runs for every task and slot, and a long-lived server
// beside it should not change when that file does more than its exports.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { GROUPS, jobDir, jobInfo, outcome, sorted, stateOf, tail } from './projob.mjs';
import { proCheckout } from './preflight.mjs';

// oneline.mjs's stages in the order they run (its header; `stations` only with --stations on|dry; rows+render counts as both)
export const STAGES = ['film', 'script', 'voice', 'storyreel', 'stations', 'build', 'music', 'mix', 'rows', 'render', 'sheet', 'check'];

/** oneline.json -> { stage (running now, or the one that failed), done, total, failed } or null */
export function progress(log) {
  if (!log?.stages) return null;
  const have = new Set(Object.keys(log.stages).flatMap(k => k === 'rows+render' ? ['rows', 'render'] : [k]));
  const want = STAGES.filter(s => s !== 'stations' || have.has(s) || log.stations);
  const done = want.filter(s => have.has(s)).length, finished = !!log.outputs || !!log.stopped;
  return { stage: log.failed?.stage ?? (finished ? null : want.find(s => !have.has(s)) ?? null), done: finished && !log.failed ? want.length : done, total: want.length, failed: !!log.failed };
}

const FILM = /films\/([a-z0-9][a-z0-9-]*)\//g;
/** the oneline.json of this run: a film run.log names (the last one first), then the job's own film; only one started after the task did */
export function onelineOf(repo, job, startIso, log = join(jobDir(repo, job.id), 'run.log')) {
  const named = [...tail(log, 400, 1 << 16).matchAll(FILM)].map(m => m[1]).reverse();
  for (const film of [...new Set([...named, job.film])]) {
    const f = join(repo, 'films', film, 'oneline.json');
    if (!existsSync(f)) continue;
    try { const o = JSON.parse(readFileSync(f, 'utf8')); if (!startIso || Date.parse(o.started) >= Date.parse(startIso) - 60000) return o; } catch { /* half written: next tick */ }
  }
  return null;
}

const name = t => t.label ?? `#${t.id}`, secs = (a, b) => a ? Math.max(0, Math.round((b - Date.parse(a)) / 1000)) : null;
/** pueue's state + each job's folder -> what the page shows. read(task) gives { job, slot, last, logAge, oneline } or {} */
export function snapshot(st, read, now = Date.now()) {
  const { running, queued, other, finished } = sorted(st);
  const row = (t, extra) => {
    const r = read(t), job = r.job || {};
    return { id: name(t), task: t.id, group: t.group, slot: r.slot ?? null, by: job.by == null ? null : String(job.by).slice(0, 60), timeout: Number(job.timeout) > 0 ? Number(job.timeout) * 60 : null,
      last: r.last || '', logAge: r.logAge ?? null, progress: progress(r.oneline), ...extra(job) };
  };
  return {
    at: new Date(now).toISOString(),
    groups: Object.keys(GROUPS).map(g => ({ name: g, busy: running.filter(t => t.group === g).length, parallel: st.groups[g]?.parallel_tasks ?? null, paused: st.groups[g]?.status === 'Paused' })),
    running: running.map(t => row(t, job => {
      const elapsed = secs(t.status[stateOf(t)]?.start, now);
      return { state: stateOf(t) === 'Paused' ? 'paused' : Number(job.timeout) > 0 && elapsed > Number(job.timeout) * 60 ? 'over time' : 'running', elapsed };
    })),
    queued: queued.map(t => row(t, () => ({ state: 'queued', elapsed: secs(t.status.Queued?.enqueued_at, now), place: queued.filter(q => q.group === t.group).indexOf(t) + 1 }))),
    other: Object.entries(other).flatMap(([s, list]) => list.map(t => row(t, () => ({ state: s.toLowerCase(), elapsed: null })))),
    finished: finished.map(t => row(t, () => { const o = outcome(t), d = t.status.Done; return { state: o.file, result: o.text, elapsed: secs(d.start, Date.parse(d.end)), ended: d.end }; })),
  };
}

/** the job's folder for one task; a finished task's never changes, so it is read once */
export function reader(repo) {
  const kept = new Map();
  return t => {
    const done = stateOf(t) === 'Done', key = `${t.label}@${done ? t.status.Done.end : ''}`;
    if (!t.label) return {};
    if (done && kept.has(key)) return kept.get(key);
    let r = {};
    try { const info = jobInfo(repo, t.label); if (info.job) r = { ...info, oneline: null }; } catch { /* a broken folder empties its own row only */ }
    try { if (r.job) r.oneline = onelineOf(repo, { ...r.job, id: t.label, film: String(r.job.film) }, t.status[stateOf(t)]?.start); } catch { /* no stage bar */ }
    if (done) { kept.set(key, r); if (kept.size > 64) kept.delete(kept.keys().next().value); }
    return r;
  };
}

const status = () => new Promise((ok, no) => execFile('pueue', ['status', '--json'], { timeout: 5000, maxBuffer: 1 << 28 }, (e, out) => e ? no(e) : ok(JSON.parse(out))));

export function serve({ hosts, port, repo = proCheckout(), pueue = status, every = 1000 }) {
  const clients = new Set(), read = reader(repo);
  let timer = null, last = '', flight = null;
  // one pueue call at a time: a request or a tick while one runs shares it, never starts another
  const tick = () => flight ||= (async () => {
    let data;
    try { data = snapshot(await pueue(), read); } catch (e) { data = { at: new Date().toISOString(), error: `pueue status: ${String(e.message).split('\n')[0].slice(0, 200)}` }; }
    last = JSON.stringify(data);
    for (const res of clients) res.write(`data: ${last}\n\n`);
  })().finally(() => { flight = null; });
  const handler = (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (path === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(PAGE); return; }
    if (path === '/state') { tick().then(() => res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(last)); return; }
    if (path !== '/events') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    if (last) res.write(`data: ${last}\n\n`);
    clients.add(res);
    timer ||= setInterval(tick, every);
    if (!last) tick();
    req.on('close', () => { clients.delete(res); if (!clients.size) { clearInterval(timer); timer = null; last = ''; } });
  };
  const servers = hosts.map(h => createServer(handler));
  const listening = Promise.all(servers.map((s, i) => new Promise(ok => {
    s.once('error', e => { console.error(`projob-web: ${hosts[i]}:${port}: ${e.code || e.message}`); ok(null); });
    s.listen(port, hosts[i], () => ok(`http://${hosts[i]}:${s.address().port}/`));
  })));
  return { servers, listening, close: () => { clearInterval(timer); for (const c of clients) c.end(); for (const s of servers) s.close(); } };
}

const PAGE = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>projob</title><style>
:root{color-scheme:light dark;--bg:#fafaf9;--fg:#1c1917;--mute:#78716c;--line:#e7e5e4;--card:#fff;--run:#2563eb;--ok:#15803d;--bad:#b91c1c;--warn:#b45309;--bar:#e7e5e4}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--fg:#e7e5e4;--mute:#a8a29e;--line:#292524;--card:#1c1917;--run:#60a5fa;--ok:#4ade80;--bad:#f87171;--warn:#fbbf24;--bar:#292524}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace}
header{position:sticky;top:0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:8px 12px;background:var(--card);border-bottom:1px solid var(--line)}
header b{font-size:14px}#groups{display:flex;flex-wrap:wrap;gap:4px 14px}.g{display:flex;gap:4px;align-items:center}.dots{display:flex;gap:2px}.dot{width:9px;height:9px;border-radius:2px;background:var(--bar)}.dot.on{background:var(--run)}
#at{margin-left:auto;color:var(--mute)}#off{display:none;background:var(--bad);color:#fff;padding:2px 8px;border-radius:3px}body.off #off{display:inline}body.off main{opacity:.5}
main{padding:0 12px 20px}th{text-align:left;font-size:11px;letter-spacing:.06em;color:var(--mute);padding:14px 0 4px;font-weight:600}
table{width:100%;border-collapse:collapse}td{padding:3px 8px 3px 0;border-bottom:1px solid var(--line);white-space:nowrap;vertical-align:middle}
td.last{white-space:normal;word-break:break-all;color:var(--mute);width:100%}.s{font-weight:600}.running{color:var(--run)}.DONE{color:var(--ok)}.FAILED,.over{color:var(--bad)}.queued,.paused{color:var(--warn)}
.pb{display:inline-block;width:70px;height:6px;background:var(--bar);border-radius:3px;vertical-align:middle;overflow:hidden}.pb i{display:block;height:100%;background:var(--run)}.pb.f i{background:var(--bad)}
.m{color:var(--mute)}.empty{color:var(--mute);padding:10px 0}
@media (max-width:640px){td.hide{display:none}}
</style></head><body class="off"><header><b>projob</b><span id="groups"></span><span id="off">mất kết nối</span><span id="at"></span></header>
<main id="main"><div class="empty">đang kết nối…</div></main>
<script>
const $=s=>document.querySelector(s),T=s=>s==null?'-':s>=3600?Math.floor(s/3600)+'h'+String(Math.floor(s%3600/60)).padStart(2,'0')+'m':s>=60?Math.floor(s/60)+'m'+String(s%60).padStart(2,'0')+'s':s+'s';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function bar(p){const td=el('td','hide');if(!p)return td;const b=el('span','pb'+(p.failed?' f':''));const i=el('i');i.style.width=Math.round(100*p.done/p.total)+'%';b.append(i);td.append(b,el('span','m',' '+p.done+'/'+p.total+(p.stage?' '+p.stage:'')));return td}
function row(r){const tr=el('tr');const st=r.state==='over time'?'over':r.state;
tr.append(el('td','m',r.task),el('td','',r.id),el('td','m',r.group),el('td','m hide',r.slot||'-'),el('td','m hide',r.by||'-'),el('td','s '+st,r.state==='queued'&&r.place?'queued #'+r.place:r.state),
el('td','',T(r.elapsed)+(r.timeout&&r.state!=='DONE'&&r.state!=='FAILED'?' / '+T(r.timeout):'')+(r.result&&r.state==='FAILED'?' '+r.result:'')),bar(r.progress),el('td','last',r.last));return tr}
function part(title,rows,t){if(!rows.length)return;const h=el('tr'),th=el('th','',title+' '+rows.length);th.colSpan=9;h.append(th);t.append(h);rows.forEach(r=>t.append(row(r)))}
let seen=0;function draw(d){seen=Date.now();document.body.classList.remove('off');$('#at').textContent=new Date(d.at).toLocaleTimeString();
const main=el('main');main.id='main';if(d.error){main.append(el('div','empty',d.error))}else{
const g=$('#groups');g.textContent='';for(const x of d.groups){const s=el('span','g');s.append(el('span','',x.name));const ds=el('span','dots');for(let i=0;i<(x.parallel||0);i++)ds.append(el('span','dot'+(i<x.busy?' on':'')));s.append(ds,el('span','m',x.busy+'/'+(x.parallel??'?')+(x.paused?' paused':'')));g.append(s)}
if(!d.running.length&&!d.queued.length&&!d.other.length)main.append(el('div','empty','không có job'));
const t=el('table');part('RUNNING',d.running,t);part('QUEUED',d.queued,t);part('OTHER',d.other,t);part('FINISHED',d.finished,t);main.append(t)}
$('#main').replaceWith(main)}
const es=new EventSource('events');es.onmessage=e=>draw(JSON.parse(e.data));es.onerror=()=>document.body.classList.add('off');
setInterval(()=>{if(Date.now()-seen>4000)document.body.classList.add('off')},1000);
</script></body></html>`;

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const { values: v } = parseArgs({ options: { host: { type: 'string', default: '127.0.0.1,192.168.0.102' }, port: { type: 'string', default: '8790' } } });
  const hosts = v.host.split(',').filter(Boolean);
  if (hosts.some(h => h === '0.0.0.0' || h === '::')) { console.error('projob-web: bind a named address (the LAN one or 127.0.0.1), never every interface'); process.exit(2); }
  const s = serve({ hosts, port: Number(v.port) });
  s.listening.then(urls => { const up = urls.filter(Boolean); if (!up.length) process.exit(1); console.log(`projob-web: ${up.join(' ')}`); });
}
