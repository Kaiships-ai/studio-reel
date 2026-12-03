import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { NOTES } from '../../styles/stick-man/tools/run/maker.mjs';
import { tmp, fakeClaude, kitRepo, writes, GOOD, make, sh } from './maker-fixture.mjs';

const oldCopyNotes = (from, to) => { for (const e of fs.existsSync(from) ? fs.readdirSync(from, { withFileTypes: true }) : []) {
  const f = path.join(from, e.name);
  if (e.isDirectory()) oldCopyNotes(f, path.join(to, e.name)); else if (e.isFile() && /\.(md|png|jpe?g)$/i.test(e.name)) { fs.mkdirSync(to, { recursive: true }); fs.copyFileSync(f, path.join(to, e.name)); } } };
const listAll = d => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).sort() : [];

test('notes come back only from a made prop, only from a real out/ folder, never through a link, and capped (review 1 M1; control: the old copy follows the link)', async () => {
  const secret = tmp('secret-'); fs.mkdirSync(path.join(secret, 'sub')); fs.writeFileSync(path.join(secret, 'secret.md'), 's'); fs.writeFileSync(path.join(secret, 'sub', 'deep.png'), 'p');
  const K = kitRepo(), film = tmp('film-'), notes = path.join(film, 'notes');
  const linked = await make(K, {}, { film, notes, claude: fakeClaude('ok', 0.1, `rm -rf out; ln -s ${sh(secret)} out`).bin });
  assert.match(linked.fault, /wrote outside what it may hand back, nothing taken: out/);
  assert.deepEqual(listAll(notes), [], 'nothing copied through the link');
  const failed = await make(K, { [K.own]: "import fs from 'node:fs';\n" }, { film, notes, claude: fakeClaude('ok', 0.1, `${writes(K, { [K.own]: "import fs from 'node:fs';\n" })}\necho b > out/brief.md`).bin });
  assert.ok(failed.fault); assert.deepEqual(listAll(notes), [], 'a failed make copies no notes');
  const many = Array.from({ length: NOTES.files + 5 }, (_, i) => `echo n > out/n${String(i).padStart(3, '0')}.md`).join('\n');
  const made = await make(K, GOOD(K), { film, notes, claude: fakeClaude('ok', 0.1, `${writes(K, GOOD(K))}\n${many}\nln -s ${sh(path.join(secret, 'secret.md'))} out/zz-link.md\nln -s ${sh(secret)} out/zz-dir`).bin });
  assert.equal(made.fault, null);
  const got = listAll(notes);
  assert.equal(got.length, NOTES.files, 'capped at NOTES.files'); assert.ok(!got.some(f => /zz-|secret|deep/.test(f)), 'no link followed');
  const ctl = tmp('old-'); oldCopyNotes(path.join(tmp('scratch-'), 'none'), ctl);
  const S = tmp('scratch-'); fs.symlinkSync(secret, path.join(S, 'out')); oldCopyNotes(path.join(S, 'out'), ctl);
  assert.deepEqual(listAll(ctl), ['secret.md', 'sub', 'sub/deep.png'], 'control: the old copy follows the link');
});

