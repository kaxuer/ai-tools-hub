import assert from "node:assert/strict";
import { test } from "node:test";
import { isSameOrigin } from "../functions/_lib/http.js";
import { httpsRedirect } from "./https-redirect.js";
import { authBaseConfig, isAllowedSiteOrigin } from "./site.js";

function redirect(url, { method = "GET", visitor } = {}) {
  const headers = new Headers();
  if (visitor) headers.set("CF-Visitor", JSON.stringify({ scheme: visitor }));
  const response = httpsRedirect(new Request(url, { method, headers }));
  if (!response) return null;
  return { status: response.status, location: response.headers.get("Location") };
}

test("http on the canonical host upgrades to https", () => {
  assert.deepEqual(redirect("http://toai.work/tutorials/kimi?x=1"), {
    status: 301,
    location: "https://toai.work/tutorials/kimi?x=1"
  });
  assert.equal(redirect("https://toai.work/"), null);
});

test("ai.zezhi.work redirects to the same path on https://toai.work", () => {
  assert.deepEqual(redirect("http://ai.zezhi.work/"), {
    status: 301,
    location: "https://toai.work/"
  });
  assert.deepEqual(redirect("https://ai.zezhi.work/cases/demo?x=1"), {
    status: 301,
    location: "https://toai.work/cases/demo?x=1"
  });
  assert.deepEqual(redirect("https://AI.ZEZHI.WORK/tutorials/kimi"), {
    status: 301,
    location: "https://toai.work/tutorials/kimi"
  });
  assert.deepEqual(redirect("https://ai.zezhi.work/api/auth/sign-in/email", { method: "POST" }), {
    status: 308,
    location: "https://toai.work/api/auth/sign-in/email"
  });
});

test("www.toai.work redirects to the apex, including one hop from http", () => {
  assert.deepEqual(redirect("https://www.toai.work/path?q=1"), {
    status: 301,
    location: "https://toai.work/path?q=1"
  });
  assert.deepEqual(redirect("http://www.toai.work/path", { visitor: "http" }), {
    status: 301,
    location: "https://toai.work/path"
  });
  assert.deepEqual(redirect("https://www.toai.work/api/auth/sign-in/email", { method: "POST" }), {
    status: 308,
    location: "https://toai.work/api/auth/sign-in/email"
  });
});

test("Cloudflare may already show https while CF-Visitor still says http", () => {
  assert.deepEqual(redirect("https://ai.zezhi.work/account", { visitor: "http" }), {
    status: 301,
    location: "https://toai.work/account"
  });
  assert.equal(redirect("https://toai.work/", { visitor: "https" }), null);
});

test("local and workers.dev hosts are not redirected", () => {
  assert.equal(redirect("http://localhost:8788/"), null);
  assert.equal(redirect("https://ai-tools-hub.example.workers.dev/"), null);
});

test("account and progress APIs accept the public site hosts and local auth URL only", () => {
  const env = { BETTER_AUTH_URL: "http://localhost:8788" };
  const check = origin => isSameOrigin(new Request("https://toai.work/api/account", { headers: origin ? { Origin: origin } : {} }), env);
  assert.equal(check("https://toai.work"), true);
  assert.equal(check("https://www.toai.work"), true);
  assert.equal(check("https://ai.zezhi.work"), true);
  assert.equal(check("http://localhost:8788"), true);
  assert.equal(check("http://toai.work"), false);
  assert.equal(check("https://evil.example"), false);
  assert.equal(check("https://ai-tools-hub.example.workers.dev"), false);
  assert.equal(check(""), false);
  assert.equal(isAllowedSiteOrigin("https://toai.work:8443"), false);
});

test("auth allows each public host and falls back to the configured canonical URL", () => {
  const config = authBaseConfig("https://toai.work");
  assert.deepEqual(config.allowedHosts.sort(), ["ai.zezhi.work", "toai.work", "www.toai.work"]);
  assert.equal(config.fallback, "https://toai.work");
  const local = authBaseConfig("http://localhost:8788");
  assert.ok(local.allowedHosts.includes("localhost:8788"));
  assert.equal(local.fallback, "http://localhost:8788");
});
