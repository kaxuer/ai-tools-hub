import { ADDITIONAL_HOSTS, ALIAS_HOSTS, CANONICAL_HOST } from "./site.js";

const HTTPS_HOSTS = new Set([CANONICAL_HOST, ...ADDITIONAL_HOSTS]);
const ALIASES = new Set(ALIAS_HOSTS);

function clientScheme(request) {
  const url = new URL(request.url);
  let scheme = url.protocol === "https:" ? "https" : "http";
  // Cloudflare 有时把 request.url 改写成 https，同时用 CF-Visitor 保留浏览器实际使用的协议。
  const visitor = request.headers.get("CF-Visitor");
  if (visitor) {
    try {
      const parsed = JSON.parse(visitor);
      if (parsed && (parsed.scheme === "http" || parsed.scheme === "https")) scheme = parsed.scheme;
    } catch {
      // 边缘没有给出可解析的协议时，使用请求 URL 的协议。
    }
  }
  return scheme;
}

export function httpsRedirect(request) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  const alias = ALIASES.has(host);
  const needsHttps = HTTPS_HOSTS.has(host) && clientScheme(request) === "http";
  if (!alias && !needsHttps) return null;
  if (alias) url.hostname = CANONICAL_HOST;
  if (url.port === "80" || url.port === "443") url.port = "";
  url.protocol = "https:";
  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
  return Response.redirect(url.href, status);
}
