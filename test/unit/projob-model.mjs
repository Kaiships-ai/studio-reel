// A model of the Mac Pro queue (tools/run/projob.mjs on pueue) and an explicit-state checker for it. Every order in
// which pueue and the job runners can interleave is explored breadth-first; the runner's decision is the real
// `blockers` from projob.mjs. What it checks and how to read a failure: .claude/skills/pro-queue-model/SKILL.md.
import { blockers, GROUPS } from '../../tools/run/projob.mjs';

export const KINDS = ['gpu', 'cpu', 'exclusive'];
// Phases of one job. new: not added yet · queued: in pueue, not started · poll: pueue started it, its runner is at the
// top of exec()'s wait loop (`const st = daemon()`) · read: it holds that status and reads the job.json `go` of each
// other running job, one file per step · clear: blockers() came back empty · go: it saved go to its job.json, then
// resets its slot and runs the command · done: pueue marked the task finished.
const label = id => `j${id}`;
const live = j => !['new', 'queued', 'done'].includes(j.phase);
const running = (s, g) => s.jobs.filter(j => j.group === g && live(j)).length;
// What `pueue status --json` says of a job. `pueue pause -g` stops the group's running tasks too: they show Paused.
const pueueState = (s, j) => j.phase === 'queued' ? 'Queued' : j.phase === 'done' ? 'Success' : s.paused.includes(j.group) ? 'Paused' : 'Running';
const hasGo = j => j.phase === 'go' || j.phase === 'done';   // projob never clears go

const key = s => `${s.paused.join()}:${s.jobs.map(j => j.phase + (j.read ? `[${j.read.snap}|${Object.entries(j.read.seen).map(([k, v]) => k + (v ? '+' : '-'))}|${j.read.todo}]` : '')).join(' ')}`;
const clone = s => ({ paused: [...s.paused], jobs: s.jobs.map(j => ({ ...j, read: j.read && { snap: [...j.read.snap], seen: { ...j.read.seen }, todo: [...j.read.todo] } })) });

// pueue's task handler, one locked pass (pueue/src/daemon/task_handler.rs): finished tasks are marked done, then every
// queued task whose group is running and has a free worker starts, in task-id order.
function tick(n) {
  for (const j of n.jobs) if (j.phase === 'queued' && !n.paused.includes(j.group) && running(n, j.group) < GROUPS[j.group].parallel) j.phase = 'poll';
}
const startable = s => s.jobs.some(j => j.phase === 'queued' && !s.paused.includes(j.group) && running(s, j.group) < GROUPS[j.group].parallel);

// Every step one actor can take from s, as [words, next state]. `pauses`: someone may run `pueue pause -g <group>` and
// `pueue start -g <group>` on a gated group at any time.
function steps(s, decide, { pauses }) {
  const out = [], next = (why, f) => { const n = clone(s); f(n); out.push([why, n]); };
  const first = s.jobs.find(j => j.phase === 'new');
  if (first) next(`projob add ${label(first.id)} (${first.group})`, n => { n.jobs[first.id - 1].phase = 'queued'; });
  if (startable(s)) next(`pueue starts ${s.jobs.filter(j => j.phase === 'queued').map(j => label(j.id)).join(' ')} where a worker is free`, tick);
  if (pauses) for (const g of KINDS) if (s.jobs.some(j => j.group === g)) {
    if (!s.paused.includes(g)) next(`pueue pause -g ${g}`, n => { n.paused = [...n.paused, g].sort(); });
    else next(`pueue start -g ${g}`, n => { n.paused = n.paused.filter(x => x !== g); });
  }
  for (const j of s.jobs) {
    if (s.paused.includes(j.group)) continue;   // a paused task's runner is stopped with it
    const me = (why, f) => next(why, n => f(n.jobs[j.id - 1], n));
    if (j.phase === 'poll') me(`${label(j.id)} reads pueue status (running: ${s.jobs.filter(o => pueueState(s, o) === 'Running').map(o => label(o.id)).join(' ')})`, m => {
      m.phase = 'read';
      m.read = { snap: s.jobs.map(o => o.phase === 'new' ? '' : pueueState(s, o)), seen: {}, todo: s.jobs.filter(o => o.id !== j.id && pueueState(s, o) === 'Running').map(o => o.id) };
    });
    else if (j.phase === 'read' && j.read.todo.length) {
      const o = s.jobs[j.read.todo[0] - 1];
      me(`${label(j.id)} reads ${label(o.id)}/job.json (go: ${hasGo(o)})`, m => { m.read.todo.shift(); m.read.seen[o.id] = hasGo(o); });
    } else if (j.phase === 'read') {
      const st = { tasks: Object.fromEntries(s.jobs.filter(o => j.read.snap[o.id - 1]).map(o => [o.id, { id: o.id, group: o.group, label: label(o.id), status: j.read.snap[o.id - 1] }])) };
      const wait = decide(st.tasks[j.id], st, t => !!j.read.seen[t.id]);
      me(wait.length ? `${label(j.id)} waits for ${wait.join(', ')}, polls again in 2 s` : `${label(j.id)} sees nothing to wait for`, m => { m.phase = wait.length ? 'poll' : 'clear'; delete m.read; });
    } else if (j.phase === 'clear') me(`${label(j.id)} saves go to its job.json and starts its command`, m => { m.phase = 'go'; });
    else if (j.phase === 'go') me(`${label(j.id)}'s command ends; pueue marks it done and starts what fits, in one pass`, (m, n) => { m.phase = 'done'; tick(n); });
  }
  return out;
}

// ExclusiveAlone: an exclusive job in `go` never shares the machine with another gpu, cpu or exclusive job in `go`
// (a job of a paused group is stopped, so it counts again only once its group is started).
// AllFinish: from every reachable state some order of steps still ends with every job done (no wait that never ends).
// Breadth-first, so a violation comes with its shortest path.
export function check(groups, { decide = blockers, pauses = false } = {}) {
  const init = { paused: [], jobs: groups.map((group, i) => ({ id: i + 1, group, phase: 'new' })) };
  const from = new Map([[key(init), null]]), states = new Map([[key(init), init]]), edges = new Map(), queue = [init];
  const path = k => { const p = []; for (let e = from.get(k); e; e = from.get(e.from)) p.unshift(e.why); return p; };
  while (queue.length) {
    const s = queue.shift(), k = key(s), on = s.jobs.filter(j => j.phase === 'go' && !s.paused.includes(j.group)), ex = on.find(j => j.group === 'exclusive');
    if (ex && on.length > 1) return { ok: false, property: 'ExclusiveAlone', trace: path(k), states: from.size,
      what: `${label(ex.id)} (exclusive) runs beside ${on.filter(j => j !== ex).map(j => `${label(j.id)} (${j.group})`).join(', ')}` };
    const out = steps(s, decide, { pauses });
    edges.set(k, out.map(([, n]) => key(n)));
    for (const [why, n] of out) { const nk = key(n); if (!from.has(nk)) { from.set(nk, { from: k, why }); states.set(nk, n); queue.push(n); } }
  }
  const back = new Map();
  for (const [k, tos] of edges) for (const t of tos) (back.get(t) ?? back.set(t, []).get(t)).push(k);
  const can = new Set([...states.keys()].filter(k => states.get(k).jobs.every(j => j.phase === 'done'))), todo = [...can];
  while (todo.length) for (const f of back.get(todo.pop()) ?? []) if (!can.has(f)) { can.add(f); todo.push(f); }
  const stuck = [...states.keys()].filter(k => !can.has(k)).sort((a, b) => path(a).length - path(b).length)[0];
  if (stuck) return { ok: false, property: 'AllFinish', trace: path(stuck), states: from.size,
    what: `from here no order of steps ever finishes: ${states.get(stuck).jobs.filter(j => j.phase !== 'done').map(j => `${label(j.id)} ${j.phase}`).join(', ')}` };
  return { ok: true, states: from.size };
}

// Every mix of n jobs, in add order.
export const mixes = n => Array.from({ length: n }).reduce(out => out.flatMap(m => KINDS.map(k => [...m, k])), [[]]);

// check() on every mix of 1..max jobs; the first failure, with its mix, or { ok, states }.
export function sweep(max, opts) {
  let states = 0;
  for (let n = 1; n <= max; n++) for (const m of mixes(n)) {
    const r = check(m, opts);
    if (!r.ok) return { ...r, mix: m };
    states += r.states;
  }
  return { ok: true, states };
}

export const story = r => `${r.property} broken for ${r.mix.map((g, i) => `${label(i + 1)}=${g}`).join(' ')}: ${r.what}\n  ${r.trace.map((t, i) => `${i + 1}. ${t}`).join('\n  ')}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  // node test/unit/projob-model.mjs [max jobs, 3] [--pauses]: the same sweep as the test, at a bound you pick (4 takes ~2 min)
  const max = +(process.argv.find(a => /^\d+$/.test(a)) ?? 3), pauses = process.argv.includes('--pauses'), t = Date.now(), r = sweep(max, { pauses });
  console.log(r.ok ? `✓ ExclusiveAlone and AllFinish hold: every mix of 1-${max} jobs${pauses ? ', with pauses' : ''}, ${r.states} states, ${((Date.now() - t) / 1000).toFixed(1)} s` : `✗ ${story(r)}`);
  process.exit(r.ok ? 0 : 1);
}
