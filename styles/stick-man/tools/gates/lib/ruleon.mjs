// Whether a rule of the registry (styles/stick-man/rules/<id>.json) is on. Its own module, so a gate can ask without
// importing lib/rules.mjs, which imports the gates to read their numbers. A rule with no entry is on.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../rules');

export function isOn(id, dir = STORE) {
  const f = path.join(dir, `${id}.json`);
  return !fs.existsSync(f) || JSON.parse(fs.readFileSync(f, 'utf8')).on !== false;
}
