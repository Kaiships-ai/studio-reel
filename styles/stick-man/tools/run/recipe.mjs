//   node styles/stick-man/tools/run/recipe.mjs readme   writes the format -> recipe table into formats/README.md
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYERS as TEMPLATE } from '#kit/templates/h2.js';
import { LOOK as RICKSCLIPS } from '../../looks/ricksclips.js';

const STYLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPES = path.join(STYLE, 'recipes'), FORMATS = path.join(STYLE, 'formats'), README = path.join(FORMATS, 'README.md');

export const LOOKS = { [RICKSCLIPS.id]: RICKSCLIPS };
export const LAYER_NAMES = [...TEMPLATE, 'hero', 'beat', 'surface', 'mood', 'fill', 'cast', 'pantry', 'roles', 'place', 'clutter', 'palette', 'establish', 'hero1', 'jobs', 'hook', 'tex', 'unify', 'acting', 'crowd', 'dress', 'stage', 'cover', 'emanata'];
export const STATUS = { candidate: 'ứng viên (candidate)', default: 'mặc định (default)' };
export const WORLDS = ['per-beat', 'one'];
const RECIPE_KEYS = ['format', 'look', 'version', 'status', 'layers', 'world'];
export const LOOK_FLAGS = ['template', 'layers', 'world', 'link', 'join', 'dof', 'pantry'];

export function readRecipe(id, dir = RECIPES) {
  const f = path.join(dir, `${id}.json`);
  if (!/^[a-z0-9-]+$/.test(id) || !fs.existsSync(f)) return { error: `no recipe "${id}" in styles/stick-man/recipes (${recipeIds().join(', ') || 'none'})` };
  let R; try { R = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { error: `${f}: not valid JSON (${e.message})` }; }
  if (!R || typeof R !== 'object' || Array.isArray(R)) return { error: `${f}: must be one JSON object` };
  const E = Object.keys(R).filter(k => !RECIPE_KEYS.includes(k)).map(k => `unknown key "${k}" (${RECIPE_KEYS.join(', ')})`);
  if (!fs.existsSync(path.join(FORMATS, `${R.format}.json`))) E.push(`format "${R.format}" has no formats/${R.format}.json`);
  if (!LOOKS[R.look]) E.push(`look "${R.look}" is not one of ${Object.keys(LOOKS).join(', ')}`);
  if (!Number.isInteger(R.version) || R.version < 1) E.push('version must be a whole number from 1');
  if (!STATUS[R.status]) E.push(`status "${R.status}" is not one of ${Object.keys(STATUS).join(', ')}`);
  if (!WORLDS.includes(R.world)) E.push(`world "${R.world}" is not one of ${WORLDS.join(', ')}`);
  if (!Array.isArray(R.layers) || !R.layers.length || R.layers.some(l => !LAYER_NAMES.includes(l))) E.push(`layers must be some of ${LAYER_NAMES.join(', ')}`);
  else if (new Set(R.layers).size !== R.layers.length) E.push(`layers lists ${R.layers.find((l, i) => R.layers.indexOf(l) !== i)} twice`);
  return E.length ? { error: `${f}: ${E.join('; ')}` } : { recipe: { id, ...R } };
}

export const recipeIds = () => fs.readdirSync(RECIPES).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)).sort();
const formatIds = () => fs.readdirSync(FORMATS).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)).sort();

export function resolveLook(A, format) {
  if (A.template && A.template !== 'h2') return { error: `no template "${A.template}" (h2)` };
  const own = recipeIds().includes(format) ? readRecipe(format) : null;
  if (own?.error) return own;
  const named = A.recipe && A.recipe !== 'none' ? readRecipe(A.recipe) : null;
  if (named?.error) return named;
  const shown = named?.recipe || own?.recipe || null, base = A.recipe === 'none' ? null : shown;
  const layers = A.layers != null ? A.layers.split(',').filter(Boolean) : A.template ? TEMPLATE : base ? base.layers : [];
  if (layers.some(l => !LAYER_NAMES.includes(l))) return { error: `--layers: ${LAYER_NAMES.join(', ')}` };
  const overridden = Object.fromEntries([...(A.recipe === 'none' ? [['recipe', 'none']] : []), ...LOOK_FLAGS.filter(k => A[k] != null).map(k => [k, A[k]])]);
  const recipe = shown && { id: shown.id, look: LOOKS[shown.look].name, version: shown.version, status: shown.status, overridden };
  return { layers, look: base?.look || RICKSCLIPS.id, world: A.world ?? (base?.world === 'one' ? 'one' : null), recipe };
}

export function table() {
  const rows = formatIds().map(f => {
    const r = recipeIds().includes(f) ? readRecipe(f) : null;
    if (r?.error) throw new Error(r.error);
    return r ? `| \`${f}\` | \`recipes/${f}.json\` v${r.recipe.version} | ${LOOKS[r.recipe.look].name} (\`looks/${r.recipe.look}.js\`) | ${r.recipe.layers.join(', ')} | ${STATUS[r.recipe.status]} |`
      : `| \`${f}\` | chưa có công thức (no recipe) | | | |`;
  });
  return ['| Format | Recipe | Look | Layers | Status |', '|---|---|---|---|---|', ...rows].join('\n');
}

const START = '<!-- recipes:start (recipe.mjs readme) -->', END = '<!-- recipes:end -->';
export function readmeBlock(text = fs.readFileSync(README, 'utf8')) {
  const a = text.indexOf(START), b = text.indexOf(END);
  return a < 0 || b < a ? null : text.slice(a + START.length, b).trim();
}

export function setStatus(id, status) {
  const f = path.join(RECIPES, `${id}.json`), R = JSON.parse(fs.readFileSync(f, 'utf8'));
  fs.writeFileSync(f, JSON.stringify({ ...R, status }, null, 1).replace(/\[\n\s+([^\]]*?)\n\s*\]/g, (_, xs) => `[${xs.split(/,\n\s+/).join(', ')}]`) + '\n');
  const r = readRecipe(id); if (r.error) throw new Error(r.error);
}

export function writeReadme() {
  const text = fs.readFileSync(README, 'utf8');
  if (readmeBlock(text) == null) throw new Error(`${README}: no ${START} ... ${END} markers`);
  fs.writeFileSync(README, text.slice(0, text.indexOf(START) + START.length) + `\n${table()}\n` + text.slice(text.indexOf(END)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] !== 'readme') { console.error('usage: recipe.mjs readme'); process.exit(2); }
  try { writeReadme(); } catch (e) { console.error(e.message); process.exit(2); }
  console.log(`wrote the recipe table into ${path.relative(process.cwd(), README)}`);
}
