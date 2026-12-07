declare function isLoopbackHost(host: string | undefined): boolean;
declare const PREVIEW_ALLOWED_HOSTS_ENV = "HYPERFRAMES_PREVIEW_ALLOWED_HOSTS";
declare function previewAllowedHostsFromEnv(env?: {
    [key: string]: string | undefined;
}): string[];
declare function requestHost(headers: {
    host?: string;
    forwardedHost?: string;
}): string | undefined;
declare function identityAllowed(host: string | undefined): boolean;
declare function hostHeaderAllowed(host: string | undefined, allowedHosts?: readonly string[]): boolean;
declare function wildcardBindHostAllowed(host: string | undefined, allowedHosts?: readonly string[]): boolean;
declare const PAGE_DESTS: ReadonlySet<string>;
declare function requestFromAnotherSite(headers: {
    fetchSite?: string;
    host?: string;
    referer?: string;
}): boolean;
declare function fileLoadFromAnotherSite(headers: {
    fetchSite?: string;
    fetchDest?: string;
    host?: string;
    referer?: string;
}): boolean;
declare function proxyWorkFromAnotherSite(headers: {
    fetchSite?: string;
    host?: string;
    referer?: string;
}): boolean;
declare function documentFromAnotherSite(headers: {
    fetchSite?: string;
    host?: string;
    referer?: string;
}): boolean;
declare function sameOriginPost(headers: {
    host?: string;
    origin?: string;
    fetchSite?: string;
    proto?: string;
    forwardedProto?: string;
    forwardedHost?: string;
    allowedHosts?: readonly string[];
}): boolean;

export { PAGE_DESTS, PREVIEW_ALLOWED_HOSTS_ENV, documentFromAnotherSite, fileLoadFromAnotherSite, hostHeaderAllowed, identityAllowed, isLoopbackHost, previewAllowedHostsFromEnv, proxyWorkFromAnotherSite, requestFromAnotherSite, requestHost, sameOriginPost, wildcardBindHostAllowed };
