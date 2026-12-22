import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isBlockedHostname,
  isPrivateAddress,
  packetBytes,
  parseConnectPayload,
  serveWispProxy,
  WISP_PATH
} from "./linux-wisp.js";
import { serveLinux } from "./linux.js";

function wispRequest(headers = {}) {
  return new Request(`https://toai.work${WISP_PATH}`, {
    headers: {
      Origin: "https://toai.work",
      Upgrade: "websocket",
      ...headers
    }
  });
}

test("wisp proxy rejects logged-out visitors and cross-site origins", async () => {
  const loggedOut = await serveWispProxy(wispRequest(), {}, {
    getSession: async () => null
  });
  assert.equal(loggedOut.status, 401);
  assert.equal(await loggedOut.text(), "login required");

  const crossSite = await serveWispProxy(wispRequest({ Origin: "https://evil.example" }), {}, {
    getSession: async () => ({ user: { id: "u1" } })
  });
  assert.equal(crossSite.status, 403);

  const missingOrigin = await serveWispProxy(new Request(`https://toai.work${WISP_PATH}`, {
    headers: { Upgrade: "websocket" }
  }), {}, {
    getSession: async () => ({ user: { id: "u1" } })
  });
  assert.equal(missingOrigin.status, 403);
});

test("linux route sends the wisp path through the login check", async () => {
  const response = await serveLinux(wispRequest(), {});
  assert.equal(response.status, 401);
});

test("wisp destination checks block private and local targets", () => {
  assert.equal(isPrivateAddress("127.0.0.1"), true);
  assert.equal(isPrivateAddress("10.0.0.8"), true);
  assert.equal(isPrivateAddress("192.168.1.2"), true);
  assert.equal(isPrivateAddress("1.1.1.1"), false);
  assert.equal(isBlockedHostname("localhost"), true);
  assert.equal(isBlockedHostname("deb.debian.org"), false);
  const payload = new Uint8Array([1, 443, 1, ...new TextEncoder().encode("example.com")]);
  assert.deepEqual(parseConnectPayload(payload), { type: 1, port: 443, hostname: "example.com" });
});

test("wisp packets are read from Blob and ArrayBuffer", async () => {
  const raw = Uint8Array.of(1, 2, 3, 4, 5);
  assert.deepEqual(await packetBytes(raw.buffer), raw);
  assert.deepEqual(await packetBytes(new Blob([raw])), raw);
});

test("logged-in websocket upgrade is accepted only when the runtime supports it", async () => {
  const response = await serveWispProxy(wispRequest(), {}, {
    getSession: async () => ({ user: { id: "u1" } })
  });
  if (typeof WebSocketPair === "function") {
    assert.equal(response.status, 101);
  } else {
    assert.equal(response.status, 426);
  }
});
