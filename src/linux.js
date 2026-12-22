/** 网页 Linux（/linux）专用：跨域隔离头、静态资源，以及把超限的 Debian 镜像按 Range 拼回去。 */
import { serveAptProxy } from "./linux-apt.js";
import { isMacosPath, serveMacosRedirect } from "./linux-macos.js";
import { serveWispProxy, WISP_PATH } from "./linux-wisp.js";

export const LINUX_PAGE_PATHS = new Set(["/linux", "/linux/", "/linux.html"]);
export const LINUX_ASSET_PREFIX = "/linux/";
export const DEBIAN_IMAGE_PATH = "/linux/distros/debian.erofs";
export const DEBIAN_MANIFEST_PATH = "/linux/distros/debian.json";
export const REACTOS_IMAGE_PATH = "/linux/reactos/hda.img";
export const REACTOS_MANIFEST_PATH = "/linux/reactos/hda.json";
export const REACTOS_CHUNK_PREFIX = "/linux/reactos/";
export const WISP_OFFLINE_PATH = "/linux/wisp-offline";
export const MAX_STATIC_ASSET_BYTES = 25 * 1024 * 1024;
export const DEBIAN_CHUNK_BYTES = 20 * 1024 * 1024;
export const DEBIAN_IMAGE_CACHE_CONTROL = "public, max-age=31536000, immutable";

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
  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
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

async function readManifest(env, requestUrl, manifestPath = DEBIAN_MANIFEST_PATH, label = "Debian") {
  const manifestUrl = new URL(manifestPath, requestUrl);
  const response = await env.ASSETS.fetch(new Request(manifestUrl, { method: "GET" }));
  if (!response.ok) throw new Error(`${label} 镜像清单缺失`);
  const manifest = await response.json();
  if (!manifest || !Number.isInteger(manifest.size) || !Array.isArray(manifest.parts) || !manifest.parts.length) {
    throw new Error(`${label} 镜像清单无效`);
  }
  return manifest;
}

function chunkLength(manifest, index, chunkSize) {
  const start = index * chunkSize;
  return Math.max(0, Math.min(chunkSize, manifest.size - start));
}

async function readChunkSlice(env, requestUrl, partName, from, toInclusive, prefix = "/linux/distros/") {
  const chunkUrl = new URL(`${prefix}${partName}`, requestUrl);
  const ranged = await env.ASSETS.fetch(new Request(chunkUrl, {
    method: "GET",
    headers: { Range: `bytes=${from}-${toInclusive}` }
  }));
  if (ranged.status === 206) return new Uint8Array(await ranged.arrayBuffer());
  if (!ranged.ok) throw new Error(`Debian 镜像分片缺失：${partName}`);
  const chunk = new Uint8Array(await ranged.arrayBuffer());
  if (from >= chunk.length) return new Uint8Array();
  return chunk.subarray(from, Math.min(chunk.length, toInclusive + 1));
}

async function readImageRange(env, requestUrl, manifest, start, end, prefix = "/linux/distros/", label = "Debian") {
  const chunkSize = manifest.chunkSize || DEBIAN_CHUNK_BYTES;
  const length = end - start + 1;
  const out = new Uint8Array(length);
  let written = 0;
  let offset = start;
  while (offset <= end) {
    const index = chunkIndexForOffset(offset, chunkSize);
    const partName = manifest.parts[index];
    if (!partName) throw new Error(`${label} 镜像分片编号越界`);
    const chunkStart = index * chunkSize;
    const size = chunkLength(manifest, index, chunkSize);
    if (size <= 0) throw new Error(`${label} 镜像分片编号越界`);
    const from = offset - chunkStart;
    const to = Math.min(size - 1, end - chunkStart);
    const slice = await readChunkSlice(env, requestUrl, partName, from, to, prefix);
    if (!slice.byteLength) throw new Error(`${label} 镜像分片读取失败：${partName}`);
    out.set(slice, written);
    written += slice.byteLength;
    offset = chunkStart + from + slice.byteLength;
  }
  return out;
}

function imageHeaders(manifest, extra = {}) {
  const headers = {
    "Content-Type": "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": DEBIAN_IMAGE_CACHE_CONTROL,
    "CDN-Cache-Control": DEBIAN_IMAGE_CACHE_CONTROL,
    "X-Content-Type-Options": "nosniff",
    ...extra
  };
  if (manifest?.sha256) headers.ETag = `"${manifest.sha256}"`;
  return applyIsolationHeaders(headers);
}

function isDebianChunkPath(pathname) {
  return /^\/linux\/distros\/debian\.(?:json|erofs(?:\.\d+)?)$/.test(pathname);
}

function isReactosChunkPath(pathname) {
  return /^\/linux\/reactos\/hda\.(?:json|img(?:\.\d+)?)$/.test(pathname);
}

export function serveWispOffline(request) {
  const upgrade = String(request.headers.get("Upgrade") || "").toLowerCase();
  if (upgrade === "websocket" && typeof WebSocketPair === "function") {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    try { server.close(1013, "offline"); } catch {}
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: applyIsolationHeaders({ "Cache-Control": "no-store" })
    });
  }
  return new Response("offline", {
    status: 404,
    headers: applyIsolationHeaders({
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    })
  });
}

async function serveChunkedImage(request, env, { manifestPath, prefix, label, requireRange = false }) {
  const manifest = await readManifest(env, request.url, manifestPath, label);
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
  if (requireRange && !request.headers.get("Range")) {
    return new Response("Range required", {
      status: 400,
      headers: applyIsolationHeaders({ "Content-Type": "text/plain; charset=utf-8" })
    });
  }
  const range = parseByteRange(request.headers.get("Range"), size);
  if (range.unsatisfiable) {
    return new Response(null, {
      status: 416,
      headers: imageHeaders(manifest, { "Content-Range": `bytes */${size}` })
    });
  }
  const body = await readImageRange(env, request.url, manifest, range.start, range.end, prefix, label);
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

export async function serveDebianImage(request, env) {
  return serveChunkedImage(request, env, {
    manifestPath: DEBIAN_MANIFEST_PATH,
    prefix: "/linux/distros/",
    label: "Debian"
  });
}

export async function serveReactosImage(request, env) {
  return serveChunkedImage(request, env, {
    manifestPath: REACTOS_MANIFEST_PATH,
    prefix: REACTOS_CHUNK_PREFIX,
    label: "winRos",
    requireRange: true
  });
}

async function serveLinuxPage(request, env) {
  let asset = await env.ASSETS.fetch(new Request(new URL("/linux", request.url), { method: "GET" }));
  if (!asset.ok) asset = await env.ASSETS.fetch(new Request(new URL("/linux.html", request.url), { method: "GET" }));
  if (!asset.ok) {
    return new Response("云电脑页面尚未构建。", {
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
  if (isDebianChunkPath(pathname) || isReactosChunkPath(pathname) || pathname.endsWith(".wasm") || pathname.endsWith(".mjs") || pathname.endsWith(".bin") || pathname.endsWith(".zst")) {
    headers.set("Cache-Control", DEBIAN_IMAGE_CACHE_CONTROL);
  }
  return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
}

export async function serveLinux(request, env) {
  const { pathname } = new URL(request.url);
  if (LINUX_PAGE_PATHS.has(pathname)) return serveLinuxPage(request, env);
  if (pathname === DEBIAN_IMAGE_PATH) return serveDebianImage(request, env);
  if (pathname === REACTOS_IMAGE_PATH) return serveReactosImage(request, env);
  if (pathname === WISP_OFFLINE_PATH) return serveWispOffline(request);
  if (pathname === WISP_PATH) return serveWispProxy(request, env);
  if (isMacosPath(pathname)) return serveMacosRedirect(request, env);
  if (pathname.startsWith("/linux/apt/")) return serveAptProxy(request, env);
  if (pathname.startsWith(LINUX_ASSET_PREFIX)) return serveLinuxAsset(request, env);
  return null;
}
