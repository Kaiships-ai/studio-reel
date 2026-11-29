// The stick-man pack (release/stickpack.mjs, kit.manifest [stick]) built from this checkout: it builds clean, it ships
// what option B promises and none of what stays private, and it is self-contained: every import of a shipped module
// resolves to a shipped file (a new import in the studio's engine that the pack lacks fails here, not on a buyer's Mac).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { parseManifest } from '../../release/build.mjs';
import { buildStick, scrubJs, scrubHash, pruneRegistry, parseEdit, jsComments, stickSources } from '../../release/stickpack.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const files = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\0').filter(f => f && existsSync(join(ROOT, f)));
const m = parseManifest(readFileSync(join(ROOT, 'kit.manifest'), 'utf8'));
const pack = buildStick(files, m, f => readFileSync(join(ROOT, f)));
const P = pack.files, text = f => P.get(f).toString('utf8');

test('the pack builds with no problem', () => assert.deepEqual(pack.errors, []));

test('it ships option B: engine, buyer skill, guide, tools, three sets, characters, sample, sounds, licences', () => {
  for (const f of ['START-stick-man.md', '.claude/skills/make-reel-stick-man/SKILL.md', '.claude/skills/make-reel-stick-man/REFERENCE.md',
    'styles/stick-man/engine/play.js', 'styles/stick-man/reel.html', 'styles/stick-man/faces.html', 'styles/stick-man/README.md', 'styles/stick-man/LICENSES.md',
    'styles/stick-man/kit/sets/room.js', 'styles/stick-man/kit/sets/street.js', 'styles/stick-man/kit/sets/grey-room.js', 'styles/stick-man/kit/cast/characters.js',
    'styles/stick-man/tools/pack/render.mjs', 'styles/stick-man/tools/pack/check.mjs', 'styles/stick-man/tools/pack/export.mjs', 'styles/stick-man/tools/pack/new.mjs',
    'styles/stick-man/series-bible/SERIES.md', 'styles/stick-man/examples/sample/reel.js', 'styles/stick-man/examples/sample/vo/vo.wav', 'styles/stick-man/sound/CREDITS'])
    assert.ok(P.has(f), `${f} ships`);
  assert.equal([...P.keys()].filter(f => /^styles\/stick-man\/sound\/lib\/.+\.ogg$/.test(f)).length, 62, '62 sounds');
  const clips = [...P.keys()].filter(f => /^styles\/stick-man\/motion-lib\/(body|shared)\/.+_v\d+\.js$/.test(f));
  assert.ok(clips.length >= 36, `${clips.length} clips`);
  for (const c of ['Move_Walk_Fwd_Loop', 'Move_Run_Fwd_Loop', 'Idle_Stand_Loop', 'Gest_Talk_Loop', 'Trans_SitDown_Once', 'Idle_Sit_Loop', 'Trans_StandUp_Once', 'Act_PickUp_Once', 'Act_PutDown_Once']) {
    const f = `styles/stick-man/motion-lib/body/adult/Adult_${c}_v01.js`;
    assert.ok(P.has(f), `the adult ${c} clip`); assert.match(text(f), /ref\/ual\//, `${c} is built from the CC0 capture`);
  }
});

test('nothing private ships: s2 faces, the hand camera, the hoodie, gates, bibles, the reference bench, captured clips', () => {
  for (const f of P.keys()) assert.doesNotMatch(f, /facestyles\/s2|acting\/director|hoodie|cloth\.js|tools\/(gates\/(?!jointstep)|review|series)|bible\/hot|bench\/|ref\/mixamo/, f);
  assert.match(text('styles/stick-man/engine/facestyles/index.js'), /DEFAULT_FACE_STYLE = 'kit'/);
  assert.doesNotMatch(text('styles/stick-man/engine/cast.js'), /export const KAI\b/);
  assert.doesNotMatch(text('styles/stick-man/motion-lib/index.js'), /Adult_Act_Jump_Once|Adult_Gest_Wave_Loop/);
});

// each shipped JS module, and each module script of a shipped page (its inline code, or the file its src names), as
// [file the imports are relative to, code]
const modules = () => [...P].flatMap(([f, b]) => {
  if (/\.m?js$/.test(f)) return [[f, b.toString('utf8')]];
  if (!/\.html$/.test(f)) return [];
  return [...b.toString('utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, attrs]) => /type=["']module["']/.test(attrs))
    .map(([, attrs, code]) => { const src = /src=["']([^"']+)["']/.exec(attrs)?.[1]; return [f, src ? `import '${src}';` : code]; });
});

test('every shipped JS module and page module script parses and every import resolves inside the pack', () => {
  const acorn = createRequire(import.meta.url)('acorn'), SM = 'styles/stick-man/', miss = [];
  const alias = s => s.replace(/^#(engine|kit|motion-lib|tools)\//, `${SM}$1/`).replace(/^\//, '');
  const pages = modules().filter(([f]) => f.endsWith('.html'));
  assert.ok(pages.some(([f]) => f === `${SM}reel.html`), 'the reel page\'s module script is walked');
  for (const [f, code] of modules()) {
    const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
    const specs = [];
    const walk = n => { if (!n || typeof n !== 'object') return; if ((n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration' || n.type === 'ExportNamedDeclaration') && n.source) specs.push(n.source.value);
      if (n.type === 'ImportExpression' && n.source.type === 'Literal') specs.push(n.source.value); for (const k in n) if (k !== 'type') { const v = n[k]; Array.isArray(v) ? v.forEach(walk) : v && typeof v === 'object' && walk(v); } };
    walk(ast);
    for (const s of specs) {
      if (/^(node:|three|playwright-core|acorn)/.test(s)) continue;
      const to = s.startsWith('.') ? normalize(join(dirname(f), s)) : alias(s);
      if (to.startsWith('films/')) continue;
      if (!P.has(to) && !(to.startsWith('kit/') || to.startsWith('core/')) ) miss.push(`${f} -> ${s}`);
    }
  }
  assert.deepEqual(miss, []);
});

test('the scrub drops a bad comment or its bad parenthetical, never code', () => {
  const bad = [/\bkai\b/i, /mixamo/i];
  assert.equal(scrubJs("// a walk (Kai's reference, 11/11) planted\nconst a = 'x // Kai';\n", bad), "// a walk planted\nconst a = 'x // Kai';\n");
  assert.equal(scrubJs('const b = 1;   // from Mixamo\n// Kai said so\nconst c = 2;\n', bad), 'const b = 1;\nconst c = 2;\n');
  assert.equal(scrubHash('x = 1  # Kai tuned this\n# from mixamo\ny = 2\n', bad), 'x = 1\ny = 2\n');
  assert.equal(pruneRegistry("import A from './body/a.js';\nimport B from './body/b.js';\nexport const ALL = [\n  A,\n  B,\n];", p => p.endsWith('/a.js')), "import A from './body/a.js';\nexport const ALL = [\n  A,\n];");
  assert.deepEqual(parseEdit('a/b.js :: x => y :: z'), { path: 'a/b.js', re: 'x => y', to: 'z' });
});

test("the build's own comment finder agrees with acorn on every shipped JS file (the build runs without node_modules)", () => {
  const acorn = createRequire(import.meta.url)('acorn'), { picked, overlay } = stickSources(files, m), bad = [];
  for (const f of [...picked, ...overlay].filter(f => /\.m?js$/.test(f))) {
    const t = readFileSync(join(ROOT, f), 'utf8'), want = [];
    acorn.parse(t, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, onComment: want });
    const got = jsComments(t), key = c => `${c.type}:${c.start}:${c.end}`;
    if (got.map(key).join() !== want.map(key).join()) bad.push(`${f}: ${got.length} comments found, acorn ${want.length}; first difference at ${(got.find((c, i) => key(c) !== key(want[i] || {})) || want[got.length] || {}).start}`);
  }
  assert.deepEqual(bad, []);
});

test('the finish look stays private: no contact shadows, act grade, motion blur, haze or camera key light in the pack', () => {
  const FINISH = /GTAOPass|\bao\s*[:=]\s*\d|uShoulder|uShadowK|uGrain|uBlur|mblur|camKey|R\.haze|grade\.shadow|uSoft\s*>|new THREE\.Fog/;
  for (const [f, b] of P) if (/\.(m?js|html)$/.test(f)) assert.doesNotMatch(b.toString('utf8'), FINISH, f);
  const look = text('styles/stick-man/engine/look.js'), play = text('styles/stick-man/engine/play.js');
  assert.match(look, /shafts = 0,/, 'no light shafts by default');
  assert.match(look, /airPass\.enabled = false;/, 'no air haze');
  assert.match(look, /const gr = \{\};/, 'an act grade is ignored');
  assert.doesNotMatch(play, /R1\.look/, 'an act look cannot switch a finish pass back on');
  assert.match(look, /uPrev|uFlash|uWhip/, 'the transitions stay');
});

test('no internal jargon in any pack file (the reference study, its clip ids, gate and review names, judge rounds)', () => {
  const JARGON = /the reference|reference (study|shots?|clips?|frames?|sets?)|\bQlDPM\b|\bVS1Z\b|colourgate|shotgate|cutgate|readgate|soundgate|kituse|facebeat|stagegate|whochecks|shotfaults|look_measure|◇|\bthe judge\b|\bjudge (t\d|round)|stick0\d|pilot A|KIT-DEPTH|study gap|render\/shot\.mjs/i;
  for (const [f, b] of P) if (/\.(m?js|html|py|md|json)$/.test(f) && !f.endsWith('CREDITS')) assert.doesNotMatch(b.toString('utf8'), JARGON, f);
});
