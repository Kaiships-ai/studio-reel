/** Whether `fetch` follows the proxy variables (`NODE_USE_ENV_PROXY=1` or `--use-env-proxy`). */
export declare function envProxyEnabled(env?: NodeJS.ProcessEnv, execArgv?: readonly string[]): boolean;
/** Whether `fetch` reaches the network through `HTTPS_PROXY`, which then does the name resolution. */
export declare function fetchGoesThroughEnvProxy(env?: NodeJS.ProcessEnv, execArgv?: readonly string[]): boolean;
