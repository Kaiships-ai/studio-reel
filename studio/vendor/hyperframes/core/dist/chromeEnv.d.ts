/** The only variables Chrome starts with; a trailing `*` matches a prefix. Names match without regard
 * to case, as Windows treats them, and proxy variables appear in both cases. */
export declare const CHROME_ENV_ALLOWLIST: readonly string[];
export declare function buildChromeLaunchEnv(env?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
