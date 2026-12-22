import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEBIAN_CHUNK_BYTES,
  DEBIAN_IMAGE_CACHE_CONTROL,
  ISOLATION_HEADERS,
  WISP_OFFLINE_PATH,
  chunkIndexForOffset,
  isLinuxPath,
  linuxContentType,
  parseByteRange,
  serveLinux
} from "./linux.js";

test("isolation applies only to /linux paths", () => {
  assert.equal(isLinuxPath("/"), false);
  assert.equal(isLinuxPath("/js/chat.js"), false);
  assert.equal(isLinuxPath("/tutorials/kimi"), false);
  assert.equal(isLinuxPath("/linux"), true);
  assert.equal(isLinuxPath("/linux/"), true);
  assert.equal(isLinuxPath("/linux.html"), true);
  assert.equal(isLinuxPath("/linux/app.js"), true);
  assert.equal(isLinuxPath("/linux/ime.js"), true);
  assert.equal(isLinuxPath("/linux/boot-error.js"), true);
  assert.equal(isLinuxPath("/linux/distros/debian.erofs"), true);
  assert.equal(isLinuxPath("/linux/reactos/hda.img"), true);
  assert.equal(isLinuxPath("/linux/macos"), true);
});

test("linux assets get the right MIME types", () => {
  assert.equal(linuxContentType("/linux/vendor/unkernel/unkernel.wasm"), "application/wasm");
  assert.equal(linuxContentType("/linux/vendor/unkernel/web.mjs"), "text/javascript; charset=utf-8");
  assert.equal(linuxContentType("/linux/ime.js"), "text/javascript; charset=utf-8");
  assert.equal(linuxContentType("/linux/boot-error.js"), "text/javascript; charset=utf-8");
  assert.equal(linuxContentType("/linux/distros/debian.erofs"), "application/octet-stream");
  assert.equal(linuxContentType("/linux/assets/wallpaper.jpg"), "image/jpeg");
});

test("byte ranges cover open, closed, and suffix forms", () => {
  assert.deepEqual(parseByteRange(null, 100), { start: 0, end: 99, partial: false });
  assert.deepEqual(parseByteRange("bytes=0-9", 100), { start: 0, end: 9, partial: true });
  assert.deepEqual(parseByteRange("bytes=90-", 100), { start: 90, end: 99, partial: true });
  assert.deepEqual(parseByteRange("bytes=-10", 100), { start: 90, end: 99, partial: true });
  assert.deepEqual(parseByteRange("bytes=100-120", 100), { unsatisfiable: true });
  assert.equal(chunkIndexForOffset(0), 0);
  assert.equal(chunkIndexForOffset(DEBIAN_CHUNK_BYTES), 1);
});

function assetStore(files, seen = []) {
  return {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        const body = files[url.pathname];
        seen.push({ path: url.pathname, range: request.headers.get("Range"), method: request.method });
        if (body == null) return new Response("missing", { status: 404 });
        const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
        const range = request.headers.get("Range");
        const match = range ? /^bytes=(\d+)-(\d+)$/.exec(range) : null;
        if (match && request.method !== "HEAD") {
          const start = Number(match[1]);
          const end = Math.min(Number(match[2]), bytes.byteLength - 1);
          const slice = bytes.subarray(start, end + 1);
          return new Response(slice, {
            status: 206,
            headers: {
              "Content-Type": "application/octet-stream",
              "Content-Length": String(slice.byteLength),
              "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`
            }
          });
        }
        return new Response(request.method === "HEAD" ? null : bytes, {
          status: 200,
          headers: { "Content-Type": "application/octet-stream", "Content-Length": String(bytes.byteLength) }
        });
      }
    }
  };
}

test("debian image is served from chunks with Range and isolation headers", async () => {
  const part0 = new Uint8Array([1, 2, 3, 4]);
  const part1 = new Uint8Array([5, 6, 7]);
  const seen = [];
  const env = assetStore({
    "/linux/distros/debian.json": JSON.stringify({
      size: 7,
      chunkSize: 4,
      sha256: "abc123",
      parts: ["debian.erofs.0", "debian.erofs.1"]
    }),
    "/linux/distros/debian.erofs.0": part0,
    "/linux/distros/debian.erofs.1": part1
  }, seen);

  const full = await serveLinux(new Request("https://toai.work/linux/distros/debian.erofs?kwb=1"), env);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("Cross-Origin-Opener-Policy"), ISOLATION_HEADERS["Cross-Origin-Opener-Policy"]);
  assert.equal(full.headers.get("Cross-Origin-Embedder-Policy"), "credentialless");
  assert.equal(full.headers.get("Accept-Ranges"), "bytes");
  assert.equal(full.headers.get("Cache-Control"), DEBIAN_IMAGE_CACHE_CONTROL);
  assert.equal(full.headers.get("ETag"), '"abc123"');
  assert.deepEqual(new Uint8Array(await full.arrayBuffer()), new Uint8Array([1, 2, 3, 4, 5, 6, 7]));

  seen.length = 0;
  const ranged = await serveLinux(new Request("https://toai.work/linux/distros/debian.erofs", {
    headers: { Range: "bytes=2-5" }
  }), env);
  assert.equal(ranged.status, 206);
  assert.equal(ranged.headers.get("Content-Range"), "bytes 2-5/7");
  assert.equal(ranged.headers.get("Cache-Control"), DEBIAN_IMAGE_CACHE_CONTROL);
  assert.deepEqual(new Uint8Array(await ranged.arrayBuffer()), new Uint8Array([3, 4, 5, 6]));
  assert.deepEqual(seen.filter((item) => item.path.endsWith(".0") || item.path.endsWith(".1")), [
    { path: "/linux/distros/debian.erofs.0", range: "bytes=2-3", method: "GET" },
    { path: "/linux/distros/debian.erofs.1", range: "bytes=0-1", method: "GET" }
  ]);
});

test("debian chunk assets and the offline wisp endpoint stay isolated", async () => {
  const env = assetStore({
    "/linux/distros/debian.erofs.0": new Uint8Array([1, 2, 3])
  });
  const chunk = await serveLinux(new Request("https://toai.work/linux/distros/debian.erofs.0"), env);
  assert.equal(chunk.status, 200);
  assert.equal(chunk.headers.get("Cache-Control"), DEBIAN_IMAGE_CACHE_CONTROL);
  assert.equal(chunk.headers.get("Cross-Origin-Embedder-Policy"), "credentialless");

  const offline = await serveLinux(new Request(`https://toai.work${WISP_OFFLINE_PATH}`), env);
  assert.equal(offline.status, 404);
  assert.equal(await offline.text(), "offline");
  assert.equal(isLinuxPath(WISP_OFFLINE_PATH), true);
});

test("reactos disk requires Range and is served from chunks", async () => {
  const env = assetStore({
    "/linux/reactos/hda.json": JSON.stringify({
      size: 7,
      chunkSize: 4,
      sha256: "ros123",
      parts: ["hda.img.0", "hda.img.1"]
    }),
    "/linux/reactos/hda.img.0": new Uint8Array([1, 2, 3, 4]),
    "/linux/reactos/hda.img.1": new Uint8Array([5, 6, 7])
  });
  const denied = await serveLinux(new Request("https://toai.work/linux/reactos/hda.img"), env);
  assert.equal(denied.status, 400);
  const ranged = await serveLinux(new Request("https://toai.work/linux/reactos/hda.img", {
    headers: { Range: "bytes=2-5" }
  }), env);
  assert.equal(ranged.status, 206);
  assert.deepEqual(new Uint8Array(await ranged.arrayBuffer()), new Uint8Array([3, 4, 5, 6]));
});

test("the /linux document is isolated and other pages are left to the caller", async () => {
  const env = assetStore({
    "/linux.html": "<!DOCTYPE html><title>linux</title>"
  });
  const page = await serveLinux(new Request("https://toai.work/linux"), env);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(page.headers.get("Cross-Origin-Embedder-Policy"), "credentialless");
  assert.match(await page.text(), /linux/);
  assert.equal(await serveLinux(new Request("https://toai.work/"), env), null);
});
