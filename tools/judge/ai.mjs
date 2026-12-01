// Frame strips and one headless model call. A strip is N frames spread over a window, tiled in one row (jpeg, base64),
// so a model sees a 5 s window the way a still reader can: N moments in order. The call is a fresh `claude -p` with no tools,
// no settings, no MCP and an empty temp cwd; it must answer with one JSON object, and resolves to it plus { cost_usd, ms }.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawn } from 'node:child_process';
import { run } from '../../kit/env.mjs';

const cache = new Map();
/** n frames of [start, start+dur) at w px wide, tiled cols x rows, as base64 jpeg. */
export function strip(file, start, dur, { n = 6, w = 180, cols = n } = {}) {
  const key = [file, start, dur, n, w, cols].join('|');
  if (cache.has(key)) return cache.get(key);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'judge-strip-')), 's.jpg');
  const rows = Math.ceil(n / cols), h = Math.round((w * 16) / 9 / 2) * 2;
  const r = run('ffmpeg', ['-v', 'error', '-y', '-ss', String(start + dur / (2 * n)), '-t', String(dur), '-i', file,
    '-vf', `fps=${n / dur},scale=${w}:${h},tile=${cols}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '4', out], { capture: true });
  if (r.status || !fs.existsSync(out)) throw new Error(`strip failed ${file}@${start}: ${String(r.stderr).slice(0, 300)}`);
  const b64 = fs.readFileSync(out).toString('base64');
  fs.rmSync(path.dirname(out), { recursive: true, force: true });
  cache.set(key, b64);
  return b64;
}

export const img = (b64) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } });

export function askJson(content, system, { model = 'sonnet', effort = 'low', timeoutMs = 120000 } = {}) {
  return new Promise((res, rej) => {
    const t0 = Date.now(), cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-ai-'));
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', model,
      '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--system-prompt', system];
    if (effort && model !== 'haiku') args.push('--effort', effort);
    const c = spawn(process.env.CLAUDE_BIN || 'claude', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    const kill = setTimeout(() => c.kill('SIGKILL'), timeoutMs);
    let so = '', se = ''; c.stdout.on('data', (d) => (so += d)); c.stderr.on('data', (d) => (se += d)); c.on('error', rej);
    c.on('close', (code) => {
      clearTimeout(kill); fs.rmSync(cwd, { recursive: true, force: true });
      const r = so.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((o) => o?.type === 'result');
      if (code || !r || r.is_error) return rej(new Error(`claude ${model} exit ${code} ${se.slice(0, 200)} ${r?.result || ''}`));
      try { const t = r.result; res({ ...JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), cost_usd: r.total_cost_usd, ms: Date.now() - t0 }); }
      catch { rej(new Error('reply is not JSON: ' + String(r.result).slice(0, 200))); }
    });
    c.stdin.end(JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n');
  });
}

/** Runs async jobs with at most k at once (Kai's Mac must not lag). */
export async function pool(jobs, k = 4) {
  const out = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(k, jobs.length) }, async () => {
    while (next < jobs.length) { const i = next++; try { out[i] = await jobs[i](); } catch (e) { out[i] = { error: String(e.message || e) }; } }
  }));
  return out;
}
