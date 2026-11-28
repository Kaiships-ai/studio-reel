// git hands a hook GIT_DIR and friends: a child that runs git of its own (a test in a temp repo, a slot reset) must not inherit
// them. How git reaches origin (GIT_SSH, GIT_SSH_COMMAND, GIT_ASKPASS) stays.
const TRANSPORT = ['GIT_SSH', 'GIT_SSH_COMMAND', 'GIT_ASKPASS'];
export const noGitEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_') || TRANSPORT.includes(k)));
