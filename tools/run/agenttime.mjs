#!/usr/bin/env node
// Where subagent time goes in one project's Claude transcripts.
//   node tools/run/agenttime.mjs [--project studio-reel] [--since 2026-12-03] [--until 2026-12-07] [--by kind|playbook|model] [--root <projects dir>] [--json out.json]
// --by groups the agents; per group: n, median minutes, sum hours, pushes, ciwait calls, sleep-poll loops.
// Playbook of an agent = the `Playbook: <name>` line in its first user message, else the last playbooks/<name>.md its parent
// session mentions before the Agent call whose tool_result carries `agentId: <id>`, else (none).
// Prints per-agent medians by kind (code only / push+CI / sleep-poll), wall split (model vs waiting on Bash),
// the sleep-poll loops, subagent pushes and ciwait calls, and the model mix. Targets from the 06/12 rules audit:
// builder median <= 10 min, 0 sleep-poll loops, 0 subagent pushes.
import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline'; import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { project: { type: 'string', default: 'studio-reel' }, since: { type: 'string' }, until: { type: 'string' }, json: { type: 'string' }, by: { type: 'string', default: 'kind' }, root: { type: 'string' } } });
if (!['kind', 'playbook', 'model'].includes(o.by)) { console.error('--by must be kind, playbook or model'); process.exit(1); }
const root = o.root || path.join(process.env.CLAUDE_CONFIG_DIR || path.join(process.env.HOME, '.claude'), 'projects');
const since = o.since ? Date.parse(o.since) : Date.now() - 3 * 864e5, until = o.until ? Date.parse(o.until) : Date.now();
const files = [];
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.includes('/subagents/') && f.endsWith('.jsonl') && fs.statSync(f).mtimeMs >= since) files.push(f); } };
for (const d of fs.readdirSync(root)) if (d.includes(o.project)) walk(path.join(root, d));

const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => typeof x === 'string' ? x : x.text ?? (typeof x.content === 'string' ? x.content : textOf(x.content))).join('\n') : '';
const parentCache = new Map();
const parentMap = async file => { // agentId -> playbook name, from the session transcript that spawned the agents
  if (parentCache.has(file)) return parentCache.get(file); const map = {}; parentCache.set(file, map);
  if (!fs.existsSync(file)) return map; let last = null; const at = {};
  for await (const line of readline.createInterface({ input: fs.createReadStream(file) })) {
    let j; try { j = JSON.parse(line); } catch { continue; } const m = j.message;
    if (j.type === 'assistant') for (const c of m?.content || []) if (c.type === 'tool_use' && c.name === 'Agent') at[c.id] = last;
    if (j.type === 'user' && Array.isArray(m?.content)) for (const c of m.content) if (c.type === 'tool_result') { const id = /agentId:\s*([\w-]+)/.exec(textOf(c.content))?.[1]; if (id && at[c.tool_use_id]) map[id] = at[c.tool_use_id]; }
    for (const x of line.matchAll(/playbooks\/([\w-]+)\.md/g)) last = x[1];
  }
  return map;
};
const LOOP = /(^|[;&|(\n]\s*)(until|while)\b[\s\S]*\bdo\b[\s\S]*\bsleep\b/;
const rows = [];
for (const f of files) {
  const r = { playbook: null, t0: 0, t1: 0, model: {}, push: 0, ci: 0, loops: 0, bashMs: 0, modelMs: 0 }; const pend = new Map(); let lastRes = 0;
  for await (const line of readline.createInterface({ input: fs.createReadStream(f) })) {
    let j; try { j = JSON.parse(line); } catch { continue; }
    const ts = Date.parse(j.timestamp || ''); if (!ts) continue;
    if (j.type === 'user' && r.playbook === null && !r.t0) r.playbook = /^\s*Playbook:\s*([\w-]+)/m.exec(textOf(j.message?.content))?.[1] || ''; if (!r.t0) r.t0 = ts; r.t1 = ts; const m = j.message;
    if (j.type === 'assistant' && m) {
      if (lastRes) { r.modelMs += Math.min(ts - lastRes, 9e5); lastRes = 0; }
      if (m.model && !m.model.includes('synthetic')) r.model[m.model] = (r.model[m.model] || 0) + 1;
      for (const c of m.content || []) if (c.type === 'tool_use' && c.name === 'Bash') {
        const s = c.input?.command || ''; pend.set(c.id, ts);
        if (/\bgit\s+(-C\s+\S+\s+)?push\b/.test(s)) r.push++; if (/ciwait\.mjs/.test(s)) r.ci++; if (LOOP.test(s)) r.loops++;
      }
    }
    if (j.type === 'user' && Array.isArray(m?.content)) for (const c of m.content) if (c.type === 'tool_result') { if (pend.has(c.tool_use_id)) { r.bashMs += ts - pend.get(c.tool_use_id); pend.delete(c.tool_use_id); } lastRes = ts; }
  }
  if (!r.playbook) { const sd = path.dirname(path.dirname(f)); r.playbook = (await parentMap(sd + '.jsonl'))[path.basename(f).replace(/^agent-|\.jsonl$/g, '')] || '(none)'; }
  if (r.t0 < since || r.t0 >= until) continue;
  r.min = (r.t1 - r.t0) / 6e4; r.kind = r.push || r.ci ? 'push+CI' : r.loops > 2 ? 'sleep-poll' : 'code only';
  r.top = Object.entries(r.model).sort((a, b) => b[1] - a[1])[0]?.[0]?.replace('claude-', '') || '?'; rows.push(r);
}
for (const r of rows) r.group = o.by === 'playbook' ? r.playbook : o.by === 'model' ? r.top : r.kind;
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, sum = a => a.reduce((x, y) => x + y, 0), h = ms => (ms / 36e5).toFixed(1) + ' h';
const all = rows.map(r => r.min), wall = sum(rows.map(r => (r.t1 - r.t0)));
console.log(`${rows.length} subagents, ${o.since || '3 days'} → ${o.until || 'now'}, project ${o.project}`);
console.log(`median ${med(all).toFixed(0)} min · p90 ${med(all.filter(x => x >= med(all))).toFixed(0)}+ · wall ${h(wall)} · model ${h(sum(rows.map(r => r.modelMs)))} · waiting on Bash ${h(sum(rows.map(r => r.bashMs)))}`);
const groups = {}; for (const r of rows) (groups[r.group] ||= []).push(r);
const order = o.by === 'kind' ? ['code only', 'push+CI', 'sleep-poll'] : Object.keys(groups).sort();
for (const k of order) { const g = groups[k] || []; if (!g.length && o.by !== 'kind') continue; console.log(`  ${k.padEnd(12)} n=${String(g.length).padStart(3)}  median ${med(g.map(r => r.min)).toFixed(0)} min  sum ${h(sum(g.map(r => r.t1 - r.t0)))}  pushes ${sum(g.map(r => r.push))}  ciwait ${sum(g.map(r => r.ci))}  loops ${sum(g.map(r => r.loops))}`); }
console.log(`sleep-poll loops ${sum(rows.map(r => r.loops))} · subagent pushes ${sum(rows.map(r => r.push))} · subagent ciwait calls ${sum(rows.map(r => r.ci))}`);
const mix = {}; for (const r of rows) (mix[r.top] ||= []).push(r.min);
console.log('models: ' + Object.entries(mix).map(([k, v]) => `${k} n=${v.length} median ${med(v).toFixed(0)} min`).join(' · '));
if (o.json) fs.writeFileSync(o.json, JSON.stringify(rows, null, 1));
