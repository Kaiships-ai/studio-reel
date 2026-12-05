// A stand-in for `gh` (tools/run/ciwait.mjs runs it when CIWAIT_GH names it): answers from the JSON file in
// CIWAIT_FIXTURE, keyed by the first matching pattern of the call's arguments; an unknown call fails like gh does.
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2).join(' '), fx = JSON.parse(readFileSync(process.env.CIWAIT_FIXTURE, 'utf8'));
const hit = Object.entries(fx).find(([k]) => args.includes(k));
if (!hit) { process.stderr.write(`HTTP 404: Not Found (${args})\n`); process.exit(1); }
process.stdout.write(typeof hit[1] === 'string' ? hit[1] : JSON.stringify(hit[1]));
