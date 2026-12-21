/** 只读转发 Debian 官方 apt 源。访客只能打到镜像里实际使用的 deb.debian.org。 */

import { applyIsolationHeaders } from "./linux.js";

export const APT_PROXY_PREFIX = "/linux/apt/";
export const APT_ALLOWED_HOSTS = Object.freeze(["deb.debian.org"]);
export const APT_ALLOWED_PATH_PREFIXES = Object.freeze(["/debian/", "/debian-security/"]);

const FORWARD_REQUEST_HEADERS = ["range", "if-range", "if-modified-since", "if-none-match"];
const COPY_RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control"
];

export function isAptProxyPath(pathname) {
  return pathname === "/linux/apt" || pathname.startsWith(APT_PROXY_PREFIX);
}

export function parseAptProxyPath(pathname) {
  if (!pathname.startsWith(APT_PROXY_PREFIX)) return null;
  const rest = pathname.slice(APT_PROXY_PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  const host = rest.slice(0, slash).toLowerCase();
  const path = rest.slice(slash);
  if (!APT_ALLOWED_HOSTS.includes(host)) return { error: "host" };
  if (!isSafeAptPath(path)) return { error: "path" };
  return { host, path };
}

export function isSafeAptPath(path) {
  if (typeof path !== "string" || !path.startsWith("/")) return false;
  if (path.includes("\\") || path.includes("\0") || path.includes("//")) return false;
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return false;
  }
  if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\0")) return false;
  if (!/^\/[A-Za-z0-9._+~/-]*$/.test(decoded)) return false;
  return APT_ALLOWED_PATH_PREFIXES.some(prefix => decoded === prefix.slice(0, -1) || decoded.startsWith(prefix));
}

function aptCacheTtl(path) {
  return path.includes("/pool/") ? 604800 : 600;
}

function aptResponseHeaders(upstream, path) {
  const headers = applyIsolationHeaders({
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": `public, max-age=${aptCacheTtl(path)}`
  });
  for (const name of COPY_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.get("Content-Type")) headers.set("Content-Type", "application/octet-stream");
  return headers;
}

function methodNotAllowed() {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: applyIsolationHeaders({ Allow: "GET, HEAD" })
  });
}

export async function serveAptProxy(request, env, fetchImpl = fetch) {
  if (request.method !== "GET" && request.method !== "HEAD") return methodNotAllowed();

  const url = new URL(request.url);
  const parsed = parseAptProxyPath(url.pathname);
  if (!parsed || parsed.error) {
    return new Response("Not Found", {
      status: 404,
      headers: applyIsolationHeaders({ "Content-Type": "text/plain; charset=utf-8" })
    });
  }

  const upstreamUrl = `https://${parsed.host}${parsed.path}${url.search}`;
  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(upstreamUrl, { method: "GET" });
  const canCache = request.method === "GET" && !request.headers.get("Range") && cache;
  if (canCache) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      return new Response(hit.body, {
        status: hit.status,
        headers: aptResponseHeaders(hit, parsed.path)
      });
    }
  }

  const upstream = await fetchImpl(upstreamUrl, {
    method: request.method,
    headers,
    redirect: "follow"
  });

  const response = new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: aptResponseHeaders(upstream, parsed.path)
  });

  if (canCache && upstream.ok && upstream.status === 200) {
    try {
      await cache.put(cacheKey, response.clone());
    } catch {
      // 缓存失败不影响这次转发。
    }
  }
  return response;
}
