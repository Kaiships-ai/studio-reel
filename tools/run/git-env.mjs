// git hands a hook GIT_DIR, and a push run as `git -c k=v push` hands it GIT_CONFIG_PARAMETERS: a child that runs git of its own
// (a test in a temp repo, a slot reset, a job) must see neither, or its git works on the pushed repository or with its config.
// Only how git reaches origin stays. preflight is the one step that must see the push's `git -c` config (core.hooksPath).
const TRANSPORT = ['GIT_SSH', 'GIT_SSH_COMMAND', 'GIT_ASKPASS'];
const CONFIG = /^GIT_CONFIG_(PARAMETERS|COUNT|KEY_\d+|VALUE_\d+)$/;
const keep = (env, ok) => Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_') || TRANSPORT.includes(k) || ok(k)));
export const noGitEnv = (env = process.env) => keep(env, () => false);
export const preflightEnv = (env = process.env) => keep(env, k => CONFIG.test(k));
