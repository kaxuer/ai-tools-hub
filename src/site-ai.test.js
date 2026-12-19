import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet as chatGet, onRequestPost as chatPost } from "../functions/api/chat.js";
import { onRequestPost as transcribePost } from "../functions/api/transcribe.js";
import { SITE_AI_CLOSED_MESSAGE, siteAiEnabled } from "../functions/_lib/site-ai.js";

function chatRequest(body, origin = "https://toai.work") {
  return new Request("https://toai.work/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body)
  });
}

test("SITE_AI_ENABLED is the single switch: only the string false turns AI off", () => {
  assert.equal(siteAiEnabled({}), true);
  assert.equal(siteAiEnabled({ SITE_AI_ENABLED: "true" }), true);
  assert.equal(siteAiEnabled({ SITE_AI_ENABLED: "false" }), false);
  assert.equal(siteAiEnabled({ SITE_AI_ENABLED: "FALSE" }), false);
});

test("disabled chat GET reports the temporary shutdown", async () => {
  const res = await chatGet({ env: { SITE_AI_ENABLED: "false" } });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { enabled: false, error: SITE_AI_CLOSED_MESSAGE });
});

test("disabled chat POST stops before any xAI call, including empty bodies", async () => {
  let called = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("xAI should not be called while site AI is disabled");
  };
  try {
    const env = { SITE_AI_ENABLED: "false", XAI_API_KEY: "test-key-must-not-be-used" };
    const empty = await chatPost({ request: chatRequest({}), env });
    assert.equal(empty.status, 503);
    assert.equal((await empty.json()).error, SITE_AI_CLOSED_MESSAGE);

    const withMessage = await chatPost({
      request: chatRequest({ messages: [{ role: "user", content: "你好" }] }),
      env
    });
    assert.equal(withMessage.status, 503);
    assert.equal((await withMessage.json()).code, "SITE_AI_DISABLED");
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("enabled chat still rejects an empty POST without calling xAI", async () => {
  let called = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("xAI should not be called for an empty chat body");
  };
  try {
    const res = await chatPost({
      request: chatRequest({}),
      env: { SITE_AI_ENABLED: "true", XAI_API_KEY: "test-key" }
    });
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "缺少消息" });
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("disabled transcribe POST stops before Whisper", async () => {
  let called = false;
  const res = await transcribePost({
    request: new Request("https://toai.work/api/transcribe", {
      method: "POST",
      headers: { "Content-Type": "audio/wav", Origin: "https://toai.work" },
      body: new Uint8Array(16)
    }),
    env: {
      SITE_AI_ENABLED: "false",
      AI: {
        run: async () => {
          called = true;
          throw new Error("Whisper should not be called while site AI is disabled");
        }
      }
    }
  });
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, SITE_AI_CLOSED_MESSAGE);
  assert.equal(called, false);
});
