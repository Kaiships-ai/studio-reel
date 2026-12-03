// A render's plan hash at this checkout: buildFilm's files for the run's plan, words and layers (none for bare). Two checkouts
// that print the same hash build the same reel.js/reel2.js for that render.
// node test/fixtures/s4-stop3/planhash.mjs <kind.oneline.json> <words.json>
import fs from 'node:fs'; import crypto from 'node:crypto';
import { buildFilm } from '../../../styles/stick-man/tools/run/oneline-plan.mjs';

const [log, wordsFile] = process.argv.slice(2);
if (!log || !wordsFile) { console.error('usage: planhash.mjs <kind.oneline.json> <words.json>'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(log, 'utf8')), words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
const { files } = buildFilm(structuredClone(L.plan), words, 'stop3', 30, L.template?.layers || [], {});
const h = crypto.createHash('sha256');
for (const k of Object.keys(files).sort()) h.update(k).update('\0').update(files[k]).update('\0');
console.log(h.digest('hex'));
