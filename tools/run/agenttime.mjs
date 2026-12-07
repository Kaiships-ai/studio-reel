#!/usr/bin/env node
// Where subagent time goes in one project's Claude transcripts.
// --by groups the agents; per group: n, median minutes, sum hours, pushes, ciwait calls, sleep-poll loops.
// Playbook of an agent = the `Playbook: <name>` line in its first user message, else the last playbooks/<name>.md its parent
// session mentions before the Agent call whose tool_result carries `agentId: <id>`, else (none).

import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline'; import { parseArgs } from 'node:util'; import { fileURLToPath } from 'node:url';

export const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => typeof x === 'string' ? x : x.text ?? (typeof x.content === 'string' ? x.content : textOf(x.content))).join('\n') : '';

const parentCache = new Map();
export const parentMap = async file => {
  if (parentCache.has(file)) return parentCache.get(file); const map = {}; parentCache.set(file, map);
  if (!fs.existsSync(file)) return map; let last = null; const at = {};
  for await (const line of readline.createInterface({ input: fs.createReadStream(file) })) {
    let j; try { j = JSON.parse(line); } catch { continue; } const m = j.message;
    for (const x of line.matchAll(/playbooks\/([\w-]+)\.md/g)) last = x[1];
    if (j.type === 'assistant') for (const c of m?.content || []) if (c.type === 'tool_use' && c.name === 'Agent') at[c.id] = last;
    if (j.type === 'user' && Array.isArray(m?.content)) for (const c of m.content) if (c.type === 'tool_result') { const id = /agentId:\s*([\w-]+)/.exec(textOf(c.content))?.[1]; if (id && at[c.tool_use_id]) map[id] = at[c.tool_use_id]; }
  }
  return map;
};

const LOOP = /(^|[;&|(\n]\s*)(until|while)\b[\s\S]*\bdo\b[\s\S]*\bsleep\b/;
export const bareCommand = s => s.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g, '$3').replace(/"[^"]*"|'[^']*'/g, '""');
export const bashFlags = command => {
  const s = bareCommand(command);
  return { push: /\bgit\s+(-C\s+\S+\s+)?push\b/.test(s) ? 1 : 0, ci: /ciwait\.mjs/.test(s) ? 1 : 0, loop: LOOP.test(s) ? 1 : 0 };
};

export const collect = async ({ root, project, since, until }) => {
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.includes('/subagents/') && f.endsWith('.jsonl') && fs.statSync(f).mtimeMs >= since) files.push(f); } };
  for (const d of fs.readdirSync(root)) if (d.includes(project)) walk(path.join(root, d));
  const rows = [];
  for (const f of files) {
    const r = { playbook: null, t0: 0, t1: 0, model: {}, push: 0, ci: 0, loops: 0, bashMs: 0, modelMs: 0 }; const pend = new Map(); let lastRes = 0;
    for await (const line of readline.createInterface({ input: fs.createReadStream(f) })) {
      let j; try { j = JSON.parse(line); } catch { continue; }
      const ts = Date.parse(j.timestamp || ''); if (!ts) continue;
      if (j.type === 'user' && !r.t0) r.playbook = /^\s*Playbook:\s*([\w-]+)/m.exec(textOf(j.message?.content))?.[1] || ''; if (!r.t0) r.t0 = ts; r.t1 = ts; const m = j.message;
      if (j.type === 'assistant' && m) {
        if (lastRes) { r.modelMs += Math.min(ts - lastRes, 9e5); lastRes = 0; }
        if (m.model && !m.model.includes('synthetic')) r.model[m.model] = (r.model[m.model] || 0) + 1;
        for (const c of m.content || []) if (c.type === 'tool_use' && c.name === 'Bash') {
          const k = bashFlags(c.input?.command || ''); pend.set(c.id, ts);
          r.push += k.push; r.ci += k.ci; r.loops += k.loop;
        }
      }
      if (j.type === 'user' && Array.isArray(m?.content)) for (const c of m.content) if (c.type === 'tool_result') { if (pend.has(c.tool_use_id)) { r.bashMs += ts - pend.get(c.tool_use_id); pend.delete(c.tool_use_id); } lastRes = ts; }
    }
    if (!r.playbook) { const sd = path.dirname(path.dirname(f)); r.playbook = (await parentMap(sd + '.jsonl'))[path.basename(f).replace(/^agent-|\.jsonl$/g, '')] || '(none)'; }
    if (r.t0 < since || r.t0 >= until) continue;
    r.min = (r.t1 - r.t0) / 6e4; r.kind = r.push || r.ci ? 'push+CI' : r.loops > 2 ? 'sleep-poll' : 'code only';
    r.top = Object.entries(r.model).sort((a, b) => b[1] - a[1])[0]?.[0]?.replace('claude-', '') || '?'; rows.push(r);
  }
  return rows;
};

const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, sum = a => a.reduce((x, y) => x + y, 0), h = ms => (ms / 36e5).toFixed(1) + ' h';
export const render = (rows, by, project, sinceLabel, untilLabel) => {
  for (const r of rows) r.group = by === 'playbook' ? r.playbook : by === 'model' ? r.top : r.kind;
  const out = [], all = rows.map(r => r.min), wall = sum(rows.map(r => (r.t1 - r.t0)));
  out.push(`${rows.length} subagents, ${sinceLabel || '3 days'} → ${untilLabel || 'now'}, project ${project}`);
  out.push(`median ${med(all).toFixed(0)} min · p90 ${med(all.filter(x => x >= med(all))).toFixed(0)}+ · wall ${h(wall)} · model ${h(sum(rows.map(r => r.modelMs)))} · waiting on Bash ${h(sum(rows.map(r => r.bashMs)))}`);
  const groups = {}; for (const r of rows) (groups[r.group] ||= []).push(r);
  const order = by === 'kind' ? ['code only', 'push+CI', 'sleep-poll'] : Object.keys(groups).sort();
  for (const k of order) { const g = groups[k] || []; if (!g.length && by !== 'kind') continue; out.push(`  ${k.padEnd(12)} n=${String(g.length).padStart(3)}  median ${med(g.map(r => r.min)).toFixed(0)} min  sum ${h(sum(g.map(r => r.t1 - r.t0)))}  pushes ${sum(g.map(r => r.push))}  ciwait ${sum(g.map(r => r.ci))}  loops ${sum(g.map(r => r.loops))}`); }
  out.push(`sleep-poll loops ${sum(rows.map(r => r.loops))} · subagent pushes ${sum(rows.map(r => r.push))} · subagent ciwait calls ${sum(rows.map(r => r.ci))}`);
  const mix = {}; for (const r of rows) (mix[r.top] ||= []).push(r.min);
  out.push('models: ' + Object.entries(mix).map(([k, v]) => `${k} n=${v.length} median ${med(v).toFixed(0)} min`).join(' · '));
  return out;
};

export const main = async (argv, env, io) => {
  const { values: o } = parseArgs({ args: argv, options: { project: { type: 'string', default: 'studio-reel' }, since: { type: 'string' }, until: { type: 'string' }, json: { type: 'string' }, by: { type: 'string', default: 'kind' }, root: { type: 'string' } } });
  if (!['kind', 'playbook', 'model'].includes(o.by)) { io.error('--by must be kind, playbook or model'); return 1; }
  const root = o.root || path.join(env.CLAUDE_CONFIG_DIR || path.join(env.HOME, '.claude'), 'projects');
  const rows = await collect({ root, project: o.project, since: o.since ? Date.parse(o.since) : Date.now() - 3 * 864e5, until: o.until ? Date.parse(o.until) : Date.now() });
  io.log(render(rows, o.by, o.project, o.since, o.until).join('\n'));
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(rows, null, 1));
  return 0;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2), process.env, console);
