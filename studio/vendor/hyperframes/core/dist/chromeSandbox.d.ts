export declare const NO_SANDBOX_ARGS: string[];
export interface ChromeSandboxHost {
    platform: NodeJS.Platform;
    env: NodeJS.ProcessEnv;
    uid: number | undefined;
    exists: (path: string) => boolean;
    read: (path: string) => string | undefined;
}
/** Chrome keeps its sandbox unless the host can't give it one: root, serverless, a container, or blocked user namespaces. */
export declare function chromeSandboxEnabled(host?: ChromeSandboxHost): boolean;
export declare function chromeSandboxArgs(sandbox?: boolean): string[];
export declare function _resetChromeSandboxFallbackForTests(): void;
export declare function startsWithChromeSandboxFallback(args: readonly string[], starts: (args: string[]) => boolean, platform?: NodeJS.Platform, env?: NodeJS.ProcessEnv): boolean;
/**
 * A sandboxed Linux launch Chrome refuses at startup is retried once without the sandbox.
 * The sandbox stays off for the process once Chrome names it as the cause, or after a second
 * bare startup exit (a single one may be an unrelated kill). HYPERFRAMES_CHROME_SANDBOX=1 never retries.
 */
export declare function launchWithChromeSandboxFallback<T>(args: readonly string[], launch: (args: string[]) => Promise<T>, platform?: NodeJS.Platform, env?: NodeJS.ProcessEnv): Promise<T>;
