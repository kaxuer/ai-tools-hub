/** 网页 Linux（/linux）专用：跨域隔离头、静态资源，以及把超限的 Debian 镜像按 Range 拼回去。 */
import { serveAptProxy } from "./linux-apt.js";

export const LINUX_PAGE_PATHS = new Set(["/linux", "/linux/", "/linux.html"]);
export const LINUX_ASSET_PREFIX = "/linux/";
export const DEBIAN_IMAGE_PATH = "/linux/distros/debian.erofs";
export const DEBIAN_MANIFEST_PATH = "/linux/distros/debian.json";
export const MAX_STATIC_ASSET_BYTES = 25 * 1024 * 1024;
export const DEBIAN_CHUNK_BYTES = 20 * 1024 * 1024;

export const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Origin-Agent-Cluster": "?1"
};

export function isLinuxPath(pathname) {
  return LINUX_PAGE_PATHS.has(pathname) || pathname.startsWith(LINUX_ASSET_PREFIX);
}

export function linuxContentType(pathname) {
  if (pathname.endsWith(".wasm")) return "application/wasm";
  if (pathname.endsWith(".mjs") || pathname.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (pathname.endsWith(".css")) return "text/css; charset=utf-8";
  if (pathname.endsWith(".html")) return "text/html; charset=utf-8";
  if (pathname.endsWith(".json")) return "application/json; charset=utf-8";
  if (pathname.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

export function applyIsolationHeaders(headers) {
  const next = new Headers(headers);
  for (const [key, value] of Object.entries(ISOLATION_HEADERS)) next.set(key, value);
  return next;
}

export function withIsolation(response) {
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: applyIsolationHeaders(response.headers)
  });
}

/** Parse a single Range header. Multi-range requests fall back to the whole file. */
export function parseByteRange(header, size) {
  if (!header) return { start: 0, end: size - 1, partial: false };
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!match) return { start: 0, end: size - 1, partial: false };
  const [, startText, endText] = match;
  if (startText === "" && endText === "") return { start: 0, end: size - 1, partial: false };
  if (startText === "") {
    const suffix = Number(endText);
    if (!Number.isFinite(suffix) || suffix <= 0) return { unsatisfiable: true };
    const start = Math.max(0, size - suffix);
    return { start, end: size - 1, partial: true };
  }
  const start = Number(startText);
  const end = endText === "" ? size - 1 : Number(endText);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) {
    return { unsatisfiable: true };
  }
  return { start, end: Math.min(end, size - 1), partial: true };
}

export function chunkIndexForOffset(offset, chunkSize = DEBIAN_CHUNK_BYTES) {
  return Math.floor(offset / chunkSize);
}

async function readManifest(env, requestUrl) {
  const manifestUrl = new URL(DEBIAN_MANIFEST_PATH, requestUrl);
  const response = await env.ASSETS.fetch(new Request(manifestUrl, { method: "GET" }));
  if (!response.ok) throw new Error("Debian 镜像清单缺失");
  const manifest = await response.json();
  if (!manifest || !Number.isInteger(manifest.size) || !Array.isArray(manifest.parts) || !manifest.parts.length) {
    throw new Error("Debian 镜像清单无效");
  }
  return manifest;
}

async function readChunk(env, requestUrl, partName) {
  const chunkUrl = new URL(`/linux/distros/${partName}`, requestUrl);
  const response = await env.ASSETS.fetch(new Request(chunkUrl, { method: "GET" }));
  if (!response.ok) throw new Error(`Debian 镜像分片缺失：${partName}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function readImageRange(env, requestUrl, manifest, start, end) {
  const chunkSize = manifest.chunkSize || DEBIAN_CHUNK_BYTES;
  const length = end - start + 1;
  const out = new Uint8Array(length);
  let written = 0;
  let offset = start;
  while (offset <= end) {
    const index = chunkIndexForOffset(offset, chunkSize);
    const partName = manifest.parts[index];
    if (!partName) throw new Error("Debian 镜像分片编号越界");
    const chunk = await readChunk(env, requestUrl, partName);
    const chunkStart = index * chunkSize;
    const from = offset - chunkStart;
    const to = Math.min(chunk.length, end - chunkStart + 1);
    out.set(chunk.subarray(from, to), written);
    written += to - from;
    offset = chunkStart + to;
  }
  return out;
}

function imageHeaders(manifest, extra = {}) {
  return applyIsolationHeaders({
    "Content-Type": "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    ...extra
  });
}

export async function serveDebianImage(request, env) {
  const manifest = await readManifest(env, request.url);
  const size = manifest.size;
  if (request.method === "HEAD") {
    return new Response(null, {
      status: 200,
      headers: imageHeaders(manifest, { "Content-Length": String(size) })
    });
  }
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: applyIsolationHeaders({ Allow: "GET, HEAD" })
    });
  }
  const range = parseByteRange(request.headers.get("Range"), size);
  if (range.unsatisfiable) {
    return new Response(null, {
      status: 416,
      headers: imageHeaders(manifest, { "Content-Range": `bytes */${size}` })
    });
  }
  const body = await readImageRange(env, request.url, manifest, range.start, range.end);
  if (!range.partial) {
    return new Response(body, {
      status: 200,
      headers: imageHeaders(manifest, { "Content-Length": String(size) })
    });
  }
  return new Response(body, {
    status: 206,
    headers: imageHeaders(manifest, {
      "Content-Length": String(body.byteLength),
      "Content-Range": `bytes ${range.start}-${range.end}/${size}`
    })
  });
}

async function serveLinuxPage(request, env) {
  let asset = await env.ASSETS.fetch(new Request(new URL("/linux", request.url), { method: "GET" }));
  if (!asset.ok) asset = await env.ASSETS.fetch(new Request(new URL("/linux.html", request.url), { method: "GET" }));
  if (!asset.ok) {
    return new Response("网页 Linux 页面尚未构建。", {
      status: 404,
      headers: applyIsolationHeaders({ "Content-Type": "text/plain; charset=utf-8" })
    });
  }
  const headers = applyIsolationHeaders(asset.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "no-cache");
  return new Response(asset.body, { status: asset.status, headers });
}

async function serveLinuxAsset(request, env) {
  const asset = await env.ASSETS.fetch(request);
  if (!asset.ok) return withIsolation(asset);
  const headers = applyIsolationHeaders(asset.headers);
  const pathname = new URL(request.url).pathname;
  if (!headers.get("Content-Type") || headers.get("Content-Type") === "application/octet-stream") {
    headers.set("Content-Type", linuxContentType(pathname));
  } else if (pathname.endsWith(".wasm")) {
    headers.set("Content-Type", "application/wasm");
  } else if (pathname.endsWith(".mjs")) {
    headers.set("Content-Type", "text/javascript; charset=utf-8");
  }
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
}

export async function serveLinux(request, env) {
  const { pathname } = new URL(request.url);
  if (LINUX_PAGE_PATHS.has(pathname)) return serveLinuxPage(request, env);
  if (pathname === DEBIAN_IMAGE_PATH) return serveDebianImage(request, env);
  if (pathname.startsWith("/linux/apt/")) return serveAptProxy(request, env);
  if (pathname.startsWith(LINUX_ASSET_PREFIX)) return serveLinuxAsset(request, env);
  return null;
}
