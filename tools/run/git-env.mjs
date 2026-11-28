// git hands a hook GIT_DIR and friends: a child that runs git of its own (a test in a temp repo, a slot reset) must not inherit
// what locates a repository. Everything else stays: how git reaches origin (GIT_SSH_COMMAND, GIT_ASKPASS) and the push's
// `git -c` config (GIT_CONFIG_PARAMETERS, GIT_CONFIG_COUNT), which preflight must see.
const LOCATE = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_PREFIX', 'GIT_NAMESPACE', 'GIT_QUARANTINE_PATH'];
export const noGitEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !LOCATE.includes(k)));
