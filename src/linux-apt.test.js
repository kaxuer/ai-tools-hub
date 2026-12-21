import assert from "node:assert/strict";
import { test } from "node:test";
import { isLinuxPath } from "./linux.js";
import {
  isAptProxyPath,
  isSafeAptPath,
  parseAptProxyPath,
  serveAptProxy
} from "./linux-apt.js";

test("apt proxy paths stay under /linux and reject other hosts", () => {
  assert.equal(isLinuxPath("/linux/apt/deb.debian.org/debian/dists/trixie/InRelease"), true);
  assert.equal(isAptProxyPath("/linux/apt/deb.debian.org/debian/pool/main/t/tree/tree.deb"), true);
  assert.deepEqual(parseAptProxyPath("/linux/apt/deb.debian.org/debian/dists/trixie/InRelease"), {
    host: "deb.debian.org",
    path: "/debian/dists/trixie/InRelease"
  });
  assert.deepEqual(parseAptProxyPath("/linux/apt/example.com/debian/dists/trixie/InRelease"), { error: "host" });
  assert.equal(isSafeAptPath("/debian/../../etc/passwd"), false);
  assert.equal(isSafeAptPath("/ubuntu/pool/x.deb"), false);
  assert.equal(isSafeAptPath("/debian-security/dists/trixie-security/InRelease"), true);
});

test("apt proxy only forwards GET/HEAD to the allowlisted Debian host", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method, range: init.headers.get("range") });
    return new Response("ok", {
      status: 200,
      headers: { "Content-Type": "text/plain", ETag: '"abc"' }
    });
  };

  const denied = await serveAptProxy(new Request("https://toai.work/linux/apt/deb.debian.org/debian/pool/x.deb", {
    method: "POST"
  }), {}, fetchImpl);
  assert.equal(denied.status, 405);

  const blockedHost = await serveAptProxy(new Request("https://toai.work/linux/apt/example.com/debian/pool/x.deb"), {}, fetchImpl);
  assert.equal(blockedHost.status, 404);

  const ok = await serveAptProxy(new Request("https://toai.work/linux/apt/deb.debian.org/debian/dists/trixie/InRelease", {
    headers: { Range: "bytes=0-9" }
  }), {}, fetchImpl);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("Cross-Origin-Resource-Policy"), "same-origin");
  assert.equal(ok.headers.get("Cross-Origin-Embedder-Policy"), "credentialless");
  assert.equal(await ok.text(), "ok");
  assert.deepEqual(calls, [{
    url: "https://deb.debian.org/debian/dists/trixie/InRelease",
    method: "GET",
    range: "bytes=0-9"
  }]);
});
