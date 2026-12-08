// src/helpers/requestIdentity.ts
import { hostname, networkInterfaces } from "os";
function isLoopbackHost(host) {
  if (!host) return false;
  const bracketed = /^\[([^\]]+)\]/.exec(host);
  const hostname2 = (bracketed ? bracketed[1] : host.split(":")[0])?.toLowerCase() ?? "";
  if (hostname2 === "localhost" || hostname2 === "::1" || hostname2 === "0:0:0:0:0:0:0:1") return true;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname2);
}
function hostnameOf(host) {
  if (!host) return "";
  const bracketed = /^\[([^\]]+)\]/.exec(host);
  return (bracketed ? bracketed[1] : host.split(":")[0])?.toLowerCase() ?? "";
}
function localNames() {
  const names = /* @__PURE__ */ new Set();
  try {
    for (const entries of Object.values(networkInterfaces())) {
      for (const entry of entries ?? []) names.add(entry.address.toLowerCase());
    }
    const self = hostname().toLowerCase();
    if (self !== "") {
      names.add(self);
      names.add(`${self}.local`);
      const short = self.split(".")[0];
      if (short !== void 0 && short !== "") {
        names.add(short);
        names.add(`${short}.local`);
      }
    }
  } catch {
  }
  return names;
}
function hostMatchesBind(host, bind) {
  const requested = hostnameOf(host);
  if (requested === "") return false;
  const bound = bind.toLowerCase();
  if (requested === bound) return true;
  return bound === "0.0.0.0" || bound === "::" || bound === "*" ? localNames().has(requested) : false;
}
var PREVIEW_ALLOWED_HOSTS_ENV = "HYPERFRAMES_PREVIEW_ALLOWED_HOSTS";
function previewAllowedHostsFromEnv(env = process.env) {
  return (env[PREVIEW_ALLOWED_HOSTS_ENV] ?? "").split(",").map((host) => host.trim()).filter((host) => host !== "");
}
function requestHost(headers) {
  return firstForwarded(headers.forwardedHost) ?? headers.host;
}
function identityAllowed(host) {
  if (isLoopbackHost(host)) return true;
  const bind = (process.env["HYPERFRAMES_PREVIEW_HOST"] ?? "").trim();
  if (bind === "" || isLoopbackHost(bind)) return false;
  return hostMatchesBind(host, bind);
}
function inAllowedHosts(host, allowedHosts) {
  if (!allowedHosts) return false;
  const name = hostnameOf(host);
  return name !== "" && allowedHosts.some((allowed) => hostnameOf(allowed) === name);
}
function hostAllowed(host, allowedHosts) {
  return identityAllowed(host) || inAllowedHosts(host, allowedHosts);
}
function hostHeaderAllowed(host, allowedHosts) {
  return host !== void 0 && host !== "" && hostAllowed(host, allowedHosts);
}
function wildcardBindHostAllowed(host, allowedHosts) {
  if (host === void 0 || host === "") return false;
  return isLoopbackHost(host) || hostMatchesBind(host, "0.0.0.0") || inAllowedHosts(host, allowedHosts);
}
var PAGE_DESTS = /* @__PURE__ */ new Set([
  "document",
  "iframe",
  "frame",
  "embed",
  "object",
  "fencedframe"
]);
function refererNamesHost(referer, host) {
  if (!referer) return false;
  try {
    return new URL(referer).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}
function requestFromAnotherSite(headers) {
  const site = headers.fetchSite;
  if (site !== void 0) return site === "cross-site" || site === "same-site";
  const { host } = headers;
  if (!host || isLoopbackHost(host)) return false;
  return !refererNamesHost(headers.referer, host);
}
function fileLoadFromAnotherSite(headers) {
  const { fetchSite, fetchDest, host } = headers;
  if (fetchSite !== "cross-site" && fetchSite !== "same-site") return false;
  if (fetchDest === void 0 || PAGE_DESTS.has(fetchDest)) return false;
  return !host || !refererNamesHost(headers.referer, host);
}
function proxyWorkFromAnotherSite(headers) {
  const site = headers.fetchSite;
  if (site !== void 0) return site !== "same-origin" && site !== "none";
  return !headers.host || !refererNamesHost(headers.referer, headers.host);
}
function documentFromAnotherSite(headers) {
  if (headers.fetchSite !== void 0 || !headers.host) return requestFromAnotherSite(headers);
  return !refererNamesHost(headers.referer, headers.host);
}
function firstForwarded(value) {
  const first = value?.split(",")[0]?.trim();
  return first === "" ? void 0 : first;
}
function originMatches(origin, host, proto) {
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  if (proto !== void 0 && parsed.protocol !== `${proto}:`) return false;
  return parsed.host.toLowerCase() === host.toLowerCase();
}
function sameOriginPost(headers) {
  const host = firstForwarded(headers.forwardedHost) ?? headers.host;
  if (!host || !hostAllowed(host, headers.allowedHosts)) return false;
  if (headers.fetchSite && headers.fetchSite !== "same-origin") return false;
  if (headers.origin === void 0) return true;
  const proto = firstForwarded(headers.forwardedProto) ?? headers.proto;
  return originMatches(headers.origin, host, proto);
}

export {
  isLoopbackHost,
  PREVIEW_ALLOWED_HOSTS_ENV,
  previewAllowedHostsFromEnv,
  requestHost,
  identityAllowed,
  hostHeaderAllowed,
  wildcardBindHostAllowed,
  PAGE_DESTS,
  requestFromAnotherSite,
  fileLoadFromAnotherSite,
  proxyWorkFromAnotherSite,
  documentFromAnotherSite,
  sameOriginPost
};
