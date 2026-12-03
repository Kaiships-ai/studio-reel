// A headless maker (`claude -p` running a skill that builds into this checkout) can change files and run tools, never
// publish: no GitHub login (no token in its env, an empty gh config; `gh auth token` still reads the keychain, so gh is denied as a tool too) and every push to GitHub rewritten to a URL git
// cannot reach, set in its env so it holds for any git or gh it starts, whatever path it calls them by (PR #288 was
// opened and merged by a maker told "no PR"). Permissions: acceptEdits with the tools a maker needs, not bypassPermissions.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

export const NO_PUSH = 'no-push://maker-cannot-publish/';
const TOKENS = ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN'];
export const MAKER_TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Skill', 'TodoWrite', 'Agent', 'WebSearch', 'WebFetch', 'mcp__blender'];
export const MAKER_DENY = ['Bash(gh:*)', 'Bash(git push:*)', 'Bash(git remote:*)', 'Bash(git config:*)'];

export function makerEnv(env = process.env) {
  const E = { ...env };
  for (const k of TOKENS) delete E[k];
  E.GH_CONFIG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'maker-gh-'));
  E.GH_PROMPT_DISABLED = '1'; E.GIT_TERMINAL_PROMPT = '0';
  let n = Number(E.GIT_CONFIG_COUNT) || 0;
  for (const from of ['https://github.com/', 'git@github.com:', 'ssh://git@github.com/']) {
    E[`GIT_CONFIG_KEY_${n}`] = `url.${NO_PUSH}.pushInsteadOf`; E[`GIT_CONFIG_VALUE_${n}`] = from; n++;
  }
  E.GIT_CONFIG_COUNT = String(n);
  return E;
}

export const makerArgs = brief => ['-p', '--model', 'opus', '--effort', 'medium', '--output-format', 'json', '--permission-mode', 'acceptEdits',
  '--allowedTools', ...MAKER_TOOLS, '--disallowedTools', ...MAKER_DENY, '--', brief];

/** each `spawnSync(<claude>, ...)` in a source that runs a headless maker without makerArgs and makerEnv -> its line numbers */
export const unguardedSpawns = src => src.split('\n').flatMap((l, i) => /spawnSync\((claude|cmd\[0\])/.test(l) && !(/makerEnv\(\)/.test(l) && /makerArgs|cmd\.slice\(1\)/.test(l)) ? [i + 1] : []);
