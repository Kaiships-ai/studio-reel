import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import { readRecord } from './readrecord.mjs';

export const WAIVER_SHAPE = '{ "waives": "<id>", "by": "kai", "status": "approved", "at": "<date>", "quote": "<Kai\'s exact words>", "file": "<path in the film>", "sha256": "<that file\'s sha256>" }';

export const readDecisions = file => readRecord(file, 'object');

export function filmDecisions(file, warn = console.error) {
  const r = readDecisions(file);
  if (!r.ok) { warn(`DECISIONS not read, nothing waived: ${r.why}`); return null; }
  return { ...r.value, dir: path.dirname(file) };
}

export function realDay(at, now = new Date()) {
  const m = typeof at === 'string' && /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.exec(at);
  if (!m) return false;
  const day = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (day.toISOString().slice(0, 10) !== at.slice(0, 10)) return false;
  return Number.isFinite(Date.parse(at)) && at.slice(0, 10) <= now.toISOString().slice(0, 10);
}

export function checkWaiver(d, dir) {
  if (!d || typeof d !== 'object') return 'not an object';
  if (d.status !== 'approved') return 'status is not "approved"';
  if (d.by !== 'kai') return 'by is not "kai"';
  if (typeof d.quote !== 'string' || !d.quote.trim()) return 'quote (Kai\'s exact words) is missing or empty';
  if (!realDay(d.at)) return 'at is not a real date (YYYY-MM-DD, optional ISO time, not after today)';
  if (typeof d.file !== 'string' || !d.file) return 'file (what the waiver applies to) is missing';
  if (typeof d.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(d.sha256)) return 'sha256 is missing or not 64 lowercase hex';
  if (!dir) return 'no film folder to find file in';
  let f; try { f = fs.realpathSync(path.resolve(dir, d.file)); } catch { return `file ${d.file} cannot be read`; }
  const rel = path.relative(fs.realpathSync(dir), f);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return `file ${d.file} is outside the film folder`;
  let got; try { got = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch { return `file ${d.file} cannot be read`; }
  return got === d.sha256 ? null : `sha256 is not ${d.file}'s (the file changed or the hash is wrong)`;
}

export function waiverFor(decisions, id, dir) {
  const rows = Array.isArray(decisions?.decisions) ? decisions.decisions.filter(d => d && d.waives === id) : [];
  const why = [];
  for (const d of rows) { const bad = checkWaiver(d, dir); if (!bad) return { waiver: d, why: null }; why.push(`${d.id || id}: ${bad}`); }
  return { waiver: null, why: why.length ? `waiver not counted: ${why.join('; ')}` : null };
}
