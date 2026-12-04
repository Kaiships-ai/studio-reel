// release/build.mjs: the release zips, straight from git (uncommitted changes never ship).
//   node release/build.mjs [--ref HEAD] [--tag v1.7] [--tier starter|pro|tmv|all] [--out dist] [--dry-run] [--worktree]
// --worktree builds from the files on disk (tracked and new, not ignored) instead of a commit: a local try-out, never a release.
// kit.manifest decides what ships. Writes dist/kaiships-studio-<tier>-<version>.zip (every entry under
// kaiships-studio/) and dist/SHA256SUMS. Same ref = same bytes (sorted entries, the commit's time on every file).
// Refuses to write anything when a check fails: unclassified files, a Pro or dev file in Starter, a forbidden string,
// anything that names this repository (in any file, binaries included),
// Chinese text in a buyer document, a skill a document names that the edition lacks, missing licences,
// a font a style's css/html loads that is not in the zip.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateRawSync, crc32 } from 'node:zlib';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { buildStick, stickSources } from './stickpack.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const REF = opt('ref', opt('tag', 'HEAD')), TAG = opt('tag', ''), OUT = resolve(opt('out', join(ROOT, 'dist')));
const TIERS = { starter: ['starter'], pro: ['starter', 'pro'] };
const tiers = opt('tier', 'all') === 'all' ? ['starter', 'pro'] : [opt('tier')];
const DRY = argv.includes('--dry-run'), WORKTREE = argv.includes('--worktree');
const git = (args, input) => {
  const r = spawnSync('git', args, { cwd: ROOT, input, maxBuffer: 1 << 30 });
  if (r.status !== 0) { console.error(`✗ git ${args.join(' ')}: ${String(r.stderr).trim()}`); process.exit(1); }
  return r.stdout;
};

// ---------- the manifest ----------
export function parseManifest(text) {
  const m = { dev: [], pro: [], starter: [], forbid: [], identity: [], vendored: [], stick: [], stick_edit: [], stick_forbid: [] }; let sec = null;
  for (const raw of text.split('\n')) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    const s = /^\[(\w+)\]$/.exec(line); if (s) { sec = s[1]; if (!m[sec]) throw new Error(`kit.manifest: unknown section [${sec}]`); continue; }
    if (!sec) throw new Error(`kit.manifest: "${line}" is outside a section`);
    m[sec].push(line);
  }
  return m;
}
const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*') + (g.endsWith('/') ? '.*' : '') + '$');
export function classify(files, m) {
  const order = ['dev', 'pro', 'starter'].map(s => [s, m[s].map(globRe)]);
  const by = { dev: [], pro: [], starter: [] }, none = [];
  for (const f of files) { const hit = order.find(([, res]) => res.some(r => r.test(f))); hit ? by[hit[0]].push(f) : none.push(f); }
  return { by, none };
}

// ---------- checks ----------
const TEXT = /\.(md|mjs|js|cjs|json|html|css|py|txt|toml|ya?ml|srt|sh|ps1)$|(^|\/)(LICENSE|CLAUDE\.md|AGENTS\.md)$/;
const EXEMPT = new Set(['LICENSE', 'THIRD_PARTY_NOTICES.md']);
const BUYER_DOC = f => /^[^/]+\.md$/.test(f) || /^\.claude\/skills\/[^/]+\/.*\.md$/.test(f) || f === 'workspace/README.md' || f === 'styles/README.md' || f === 'styles/catalog.md' || /^content-types\/.*\.md$/.test(f) || /^styles\/[^/]+\/(STYLE|DEMO|WORKFLOW|README)\.md$/.test(f);
const SKILL_REF = /(^|[\s`("'])\/(ig-[a-z]+|make-reel-stick-man|make-reel|studio|crowsnest|verify|episode|series)\b(?!-)/g;
const STORY_SKILLS = ['chapter-writing', 'character-management', 'feedback-triage', 'genre-craft', 'interactive-fiction', 'line-editing', 'plot-structure', 'premise-workshop', 'reader-panel', 'research', 'story-init', 'story-maintenance', 'submission', 'theme-craft', 'worldbuilding'];
const PRO_SKILLS = ['ig-plan', 'ig-reel', 'ig-human', 'ig-viral', 'ig-dm', 'ig-caption'];

// A style's page that names a font file the zip lacks renders in a browser fallback font, silently.
export function missingFonts(files, blob) {
  const set = new Set(files), out = [];
  for (const f of files) {
    if (!/^(styles|episode)\/.*\.(css|html)$/.test(f)) continue;
    for (const [, raw] of blob(f).toString('utf8').matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) {
      const url = raw.replace(/[?#].*$/, '');
      if (!/\.(woff2?|ttf|otf)$/i.test(url) || /^[a-z]+:/i.test(url) || url.startsWith('/core/fonts/')) continue;
      const parts = url.startsWith('/') ? [] : f.split('/').slice(0, -1);
      for (const p of url.replace(/^\//, '').split('/')) p === '..' ? parts.pop() : p !== '.' && parts.push(p);
      if (!set.has(parts.join('/'))) out.push(`${f}: font ${url} is not in the zip`);
    }
  }
  return [...new Set(out)];
}

// A name of this repository in the zip, in any file: a buyer must not be able to follow it back here.
export function repoLinks(files, blob, patterns) {
  const res = patterns.map(p => [p, new RegExp(p, 'i')]), out = [];
  for (const f of files) {
    const t = blob(f).toString('latin1');
    for (const [p, re] of res) if (re.test(f) || re.test(t)) out.push(`${f}: names this repository ("${p}")`);
  }
  return out;
}

const SECRET_KEYS = [/AIza[0-9A-Za-z_-]{35}/, /sk-ant-[0-9A-Za-z_-]{20,}/, /sk-(proj-)?[0-9A-Za-z]{32,}/, /sk_[0-9a-f]{48}/];
export function secrets(files, blob) {
  const out = [];
  for (const f of files) {
    if (/(^|\/)\.env$/.test(f)) out.push(`${f}: a .env file holds keys and never ships`);
    const t = blob(f).toString('latin1');
    for (const re of SECRET_KEYS) if (re.test(t)) out.push(`${f}: holds an API key (${re.source})`);
  }
  return out;
}

export function check(tier, files, blob, m) {
  const errors = [], warns = [], set = new Set(files);
  const skills = [...new Set(files.map(f => /^\.claude\/skills\/([^/]+)\//.exec(f)?.[1]).filter(Boolean))].sort();
  // the stick-man pack (release/stickpack.mjs) brings its own skill
  const stick = files.some(f => f.startsWith('styles/stick-man/')) ? ['make-reel-stick-man'] : [];
  const want = tier === 'pro' ? ['make-reel', 'studio', ...stick, ...PRO_SKILLS].sort() : ['make-reel', 'studio', ...stick].sort();
  if (skills.join() !== want.join()) errors.push(`skills are [${skills}] but ${tier} must have exactly [${want}]`);
  for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'README.md', 'pixi.toml', 'pixi.lock', 'kit/env.mjs', 'kit/studio.mjs', '.claude/skills/studio/SKILL.md'])
    if (!set.has(f)) errors.push(`${f} is missing`);
  if (set.has('THIRD_PARTY_NOTICES.md')) {
    const n = blob('THIRD_PARTY_NOTICES.md').toString('utf8');
    const owed = ['LemoLab', ...(files.some(f => f.startsWith('styles/kai-hand-draw/')) ? ['John Heibel'] : []),   // his engine ships only inside kai-hand-draw
      ...(files.some(f => STORY_SKILLS.some(k => f.startsWith(`.claude/skills/${k}/`))) ? ['Daniel Dewhurst'] : [])];
    for (const who of owed) if (!n.includes(who)) errors.push(`THIRD_PARTY_NOTICES.md does not credit ${who}`);
  }
  const forbid = m.forbid.map(p => [p, new RegExp(p)]), vendored = m.vendored.map(globRe);
  for (const f of files) {
    if (!TEXT.test(f) || EXEMPT.has(f)) continue;
    const t = blob(f).toString('utf8');
    for (const [p, re] of forbid) if (re.test(t)) errors.push(`${f}: contains forbidden "${p}"`);
    if (BUYER_DOC(f)) {
      // Chinese is allowed only as a quoted term of art in inline code (`留白` = empty space), never as running text
      const cjk = vendored.some(r => r.test(f)) ? 0 : (t.replace(/`[^`\n]*`/g, '').match(/\p{Script=Han}/gu) || []).length; if (cjk) errors.push(`${f}: ${cjk} Chinese characters outside inline code in a buyer document`);
      for (const [, , s] of t.matchAll(SKILL_REF)) {
        if (skills.includes(s)) continue;
        if (tier === 'starter' && PRO_SKILLS.includes(s)) warns.push(`${f}: names /${s} (Pro only)`);
        else errors.push(`${f}: names /${s}, which this edition does not have`);
      }
    }
  }
  errors.push(...missingFonts(files, blob), ...repoLinks(files, blob, m.identity), ...secrets(files, blob));
  return { errors, warns: [...new Set(warns)] };
}

export function tierFiles(tier, by, m, blobs, stick = null) {
  const list = TIERS[tier].flatMap(s => by[s]);
  if (!stick) return { list: list.sort(), blob: f => blobs.get(f) };
  return { list: [...new Set([...list, ...stick.keys()])].sort(), blob: f => stick.get(f) ?? blobs.get(f) };
}

// ---------- zip (stored or deflated, deterministic) ----------
export function zip(entries, date) {
  const dt = new Date(date), dosT = (dt.getUTCHours() << 11) | (dt.getUTCMinutes() << 5) | (dt.getUTCSeconds() >> 1);
  const dosD = ((dt.getUTCFullYear() - 1980) << 9) | ((dt.getUTCMonth() + 1) << 5) | dt.getUTCDate();
  const parts = [], central = []; let off = 0;
  for (const { name, data } of entries) {
    const nm = Buffer.from(name, 'utf8'), crc = crc32(data) >>> 0;
    const def = deflateRawSync(data, { level: 9 }), store = def.length >= data.length, body = store ? data : def;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6);
    h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt16LE(dosT, 10); h.writeUInt16LE(dosD, 12); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, nm, body);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x0314, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt16LE(dosT, 12); c.writeUInt16LE(dosD, 14); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28);
    c.writeUInt32LE((0o100644 << 16) >>> 0, 38); c.writeUInt32LE(off, 42);
    central.push(c, nm); off += 30 + nm.length + body.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}

// ---------- main ----------
if (import.meta.url === `file://${process.argv[1]}` || fileURLToPath(import.meta.url) === resolve(process.argv[1] || '')) {
  const commit = git(['rev-parse', '--verify', `${REF}^{commit}`]).toString().trim();
  const date = WORKTREE ? new Date().toISOString() : git(['show', '-s', '--format=%cI', commit]).toString().trim();
  const files = (WORKTREE ? git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).toString().split('\0').filter(f => f && existsSync(join(ROOT, f)))
    : git(['ls-tree', '-r', '-z', '--name-only', commit]).toString().split('\0').filter(Boolean)).sort();
  const m = parseManifest(WORKTREE ? readFileSync(join(ROOT, 'kit.manifest'), 'utf8') : git(['show', `${commit}:kit.manifest`]).toString());
  const { by, none } = classify(files, m);
  if (none.length) { console.error(`✗ ${none.length} tracked file(s) match no section of kit.manifest:\n  ${none.slice(0, 30).join('\n  ')}`); process.exit(1); }
  // read every shipped blob once
  const src = stickSources(files, m);
  const ship = [...new Set([...by.starter, ...by.pro, ...src.picked, ...src.overlay])];
  const blobs = new Map();
  if (WORKTREE) for (const f of ship) blobs.set(f, readFileSync(join(ROOT, f)));
  else {
    const out = git(['cat-file', '--batch'], ship.map(f => `${commit}:${f}`).join('\n') + '\n'); let p = 0;
    for (const f of ship) {
      const nl = out.indexOf(10, p), head = out.subarray(p, nl).toString(), size = +head.split(' ')[2];
      blobs.set(f, out.subarray(nl + 1, nl + 1 + size)); p = nl + 1 + size + 1;
    }
  }
  const stick = buildStick(files, m, f => blobs.get(f));
  if (stick.errors.length) { console.error(`✗ stick-man pack: ${stick.errors.length} problem(s)\n  ${stick.errors.join('\n  ')}`); process.exit(1); }
  const baseBlob = f => blobs.get(f), blob = baseBlob;
  const product = JSON.parse(blob('product.json')?.toString() || '{}');
  const version = TAG ? TAG.replace(/^v/, '') : `${product.version || '0'}-dev+${commit.slice(0, 7)}${WORKTREE ? '-worktree' : ''}`;
  if (TAG && product.version !== TAG.replace(/^v/, '')) { console.error(`✗ product.json says version ${product.version}, the tag is ${TAG}`); process.exit(1); }
  console.log(`Kaiships Studio ${version} from ${commit.slice(0, 10)} (${date})\n  tracked ${files.length}: starter ${by.starter.length}, pro ${by.pro.length}, dev ${by.dev.length}`);
  let failed = false; const sums = [];
  for (const tier of tiers) {
    if (!TIERS[tier]) { console.error(`✗ unknown tier ${tier}`); process.exit(2); }
    const { list, blob } = tierFiles(tier, by, m, blobs, stick.files.size ? stick.files : null);
    const { errors, warns } = check(tier, list, blob, m);
    for (const w of warns) console.log(`  ! ${tier}: ${w}`);
    if (errors.length) { failed = true; console.error(`✗ ${tier}: ${errors.length} problem(s)\n  ${errors.join('\n  ')}`); continue; }
    const bytes = list.reduce((n, f) => n + blob(f).length, 0);
    console.log(`  ✓ ${tier}: ${list.length} files, ${(bytes / 1e6).toFixed(1)} MB before compression, every check passed`);
    if (DRY) continue;
    const dir = 'kaiships-studio', name = `${dir}-${tier}-${version}.zip`;
    const z = zip(list.map(f => ({ name: `${dir}/${f}`, data: blob(f) })), date);
    mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, name), z);
    sums.push(`${createHash('sha256').update(z).digest('hex')}  ${name}`);
    console.log(`  → ${join(OUT, name)} (${(z.length / 1e6).toFixed(1)} MB)`);
  }
  if (failed) process.exit(1);
  if (sums.length) { writeFileSync(join(OUT, 'SHA256SUMS'), sums.join('\n') + '\n'); console.log(`  → ${join(OUT, 'SHA256SUMS')}`); }
}
