// A stage's agent reads and closes the feedback sent to it (the studio's Feedback button writes films/<film>/lanes/<stage>.jsonl):
//   node tools/run/lane.mjs <film> <stage>          every item of that stage's lane (open first)
//   node tools/run/lane.mjs <film> <stage> --next   the oldest open item, marked "taken" so no second agent takes it
//   node tools/run/lane.mjs <film> <stage> --done <id>   close an item (status "done")
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), [film, stage, flag, id] = process.argv.slice(2);
if (!film || !/^\d$/.test(stage || '')) { console.error('usage: lane.mjs <film> <stage 1-9> [--next | --done <id>]'); process.exit(2); }
const rel = film.replace(/^\.?\//, '');
if (!/^films\/(?!\.)[\w.-]+$/.test(rel)) { console.error(`bad film ${film}: must be films/<name>`); process.exit(2); }
const f = path.join(ROOT, rel, 'lanes', `${stage}.jsonl`);
const items = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const save = () => { fs.writeFileSync(f + '.tmp', items.map(i => JSON.stringify(i)).join('\n') + '\n'); fs.renameSync(f + '.tmp', f); };
if (flag === '--next') { const i = items.find(x => x.status === 'open'); if (!i) { console.log('none'); process.exit(0); } i.status = 'taken'; save(); console.log(JSON.stringify(i)); }
else if (flag === '--done') { const i = items.find(x => x.id === id); if (!i) { console.error(`no item ${id}`); process.exit(1); } i.status = 'done'; i.doneAt = Date.now(); save(); console.log(JSON.stringify(i)); }
else for (const i of [...items].sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1))) console.log(JSON.stringify(i));
