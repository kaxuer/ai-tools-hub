import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet, onRequestPost } from "../functions/api/agents-chat.js";
import { parseChatPayload, resolveCustomEndpoint } from "../functions/_lib/agents-proxy.js";

function post(body, origin = "https://toai.work") {
  return new Request("https://toai.work/api/agents/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body)
  });
}

test("agents chat status does not use site quota or store keys", async () => {
  const res = await onRequestGet();
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.usesSiteQuota, false);
  assert.equal(data.storesKeys, false);
});

test("custom endpoints must be public https hosts", () => {
  assert.equal(resolveCustomEndpoint("http://example.com/v1"), null);
  assert.equal(resolveCustomEndpoint("https://127.0.0.1/v1"), null);
  assert.equal(resolveCustomEndpoint("https://localhost/v1"), null);
  assert.equal(resolveCustomEndpoint("https://192.168.1.8/v1"), null);
  assert.equal(resolveCustomEndpoint("https://api.example.com/v1"), "https://api.example.com/v1/chat/completions");
});

test("chat payload requires the visitor's own key and never reads site secrets", () => {
  const missing = parseChatPayload({
    provider: "deepseek",
    model: "deepseek-flash",
    messages: [{ role: "user", content: "你好" }]
  });
  assert.equal(missing.error.status, 400);
  const parsed = parseChatPayload({
    provider: "deepseek",
    model: "deepseek-flash",
    apiKey: "user-owned-key",
    messages: [{ role: "user", content: "你好" }]
  });
  assert.equal(parsed.endpoint, "https://api.deepseek.com/chat/completions");
  assert.equal(parsed.apiKey, "user-owned-key");
});

test("POST rejects missing keys and does not call upstream or site xAI key", async () => {
  let called = false;
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("should not fetch");
  };
  try {
    const res = await onRequestPost({
      request: post({
        provider: "deepseek",
        model: "deepseek-flash",
        messages: [{ role: "user", content: "你好" }]
      }),
      env: { XAI_API_KEY: "site-key-must-not-be-used", SITE_AI_ENABLED: "true" }
    });
    assert.equal(res.status, 400);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = original;
  }
});

test("POST forwards only the visitor key", async () => {
  const original = globalThis.fetch;
  let seenAuth = "";
  let seenUrl = "";
  globalThis.fetch = async (url, init) => {
    seenUrl = String(url);
    seenAuth = init.headers.Authorization;
    return new Response(JSON.stringify({
      choices: [{ message: { content: "你好，我是测试回复" } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const res = await onRequestPost({
      request: post({
        provider: "deepseek",
        model: "deepseek-flash",
        apiKey: "visitor-key",
        stream: false,
        messages: [{ role: "user", content: "你好" }]
      }),
      env: { XAI_API_KEY: "site-key-must-not-be-used" }
    });
    assert.equal(res.status, 200);
    assert.equal(seenUrl, "https://api.deepseek.com/chat/completions");
    assert.equal(seenAuth, "Bearer visitor-key");
    assert.deepEqual(await res.json(), {
      content: "你好，我是测试回复",
      model: "deepseek-flash",
      provider: "deepseek"
    });
  } finally {
    globalThis.fetch = original;
  }
});
