// The Sound tab's preview wavs, made once each in a folder. Two tabs asking for the same sound at once share the one pending
// request, and the file is made under a name of its own then renamed, so a reader never gets a half-written wav.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const pending = new Map();
export function cachedSfx(dir, name, make) {
  const f = path.join(dir, `${name}.wav`); if (fs.existsSync(f)) return Promise.resolve(f);
  if (!pending.has(f)) pending.set(f, (async () => {
    fs.mkdirSync(dir, { recursive: true }); const tmp = `${f}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try { await make(tmp); fs.renameSync(tmp, f); return f; } finally { fs.rmSync(tmp, { force: true }); pending.delete(f); }
  })());
  return pending.get(f);
}
