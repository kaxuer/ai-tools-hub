import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { onRequestGet as chatGet, onRequestPost as chatPost } from "../functions/api/chat.js";
import {
  ANON_LIMIT,
  DAILY_LIMIT_MESSAGE,
  LOGIN_REQUIRED_MESSAGE,
  USER_DAILY_LIMIT,
  consumeQuota,
  ensureQuotaTables,
  shanghaiDay
} from "../functions/_lib/chat-quota.js";

function d1(sqlite) {
  return {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      const bound = (...args) => ({
        async first() {
          return stmt.get(...args) ?? null;
        },
        async run() {
          stmt.run(...args);
          return { success: true };
        },
        async all() {
          return { results: stmt.all(...args) };
        }
      });
      return {
        bind: (...args) => bound(...args),
        first: () => bound().first(),
        run: () => bound().run(),
        all: () => bound().all()
      };
    }
  };
}

function makeEnv(extra = {}) {
  const sqlite = new DatabaseSync(":memory:");
  return {
    sqlite,
    env: {
      SITE_AI_ENABLED: "true",
      CHAT_DEV_MOCK: "1",
      BETTER_AUTH_SECRET: "test-secret-for-chat-quota-hmac-32b",
      DB: d1(sqlite),
      ...extra
    }
  };
}

function chatRequest(body, { cookie, ip = "203.0.113.10" } = {}) {
  const headers = {
    "Content-Type": "application/json",
    Origin: "https://toai.work",
    "CF-Connecting-IP": ip
  };
  if (cookie) headers.Cookie = cookie;
  return new Request("https://toai.work/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

function cookieFrom(res) {
  const raw = res.headers.get("Set-Cookie") || "";
  return raw.split(";")[0];
}

test("Shanghai calendar day uses Asia/Shanghai", () => {
  assert.equal(shanghaiDay(new Date("2026-12-18T16:30:00Z")), "2026-12-19");
  assert.equal(shanghaiDay(new Date("2026-12-18T15:30:00Z")), "2026-12-18");
});

test("anonymous visitors can send 3 messages, the 4th requires login", async () => {
  const { env } = makeEnv();
  let cookie = "";
  for (let i = 1; i <= ANON_LIMIT; i++) {
    const res = await chatPost({
      request: chatRequest({ messages: [{ role: "user", content: `问${i}` }] }, { cookie }),
      env
    });
    assert.equal(res.status, 200);
    cookie = cookieFrom(res) || cookie;
    const data = await res.json();
    assert.match(data.reply, /本地模拟回复/);
    assert.equal(data.quota.remaining, ANON_LIMIT - i);
  }

  const blocked = await chatPost({
    request: chatRequest({ messages: [{ role: "user", content: "第四条" }] }, { cookie }),
    env
  });
  assert.equal(blocked.status, 401);
  const denied = await blocked.json();
  assert.equal(denied.code, "CHAT_LOGIN_REQUIRED");
  assert.equal(denied.error, LOGIN_REQUIRED_MESSAGE);
});

test("clearing the visitor cookie cannot bypass the anonymous IP cap", async () => {
  const { env } = makeEnv();
  let cookie = "";
  for (let i = 0; i < ANON_LIMIT; i++) {
    const res = await chatPost({
      request: chatRequest({ messages: [{ role: "user", content: "你好" }] }, { cookie }),
      env
    });
    cookie = cookieFrom(res) || cookie;
  }
  const blocked = await chatPost({
    request: chatRequest({ messages: [{ role: "user", content: "换 cookie 再问" }] }),
    env
  });
  assert.equal(blocked.status, 401);
  assert.equal((await blocked.json()).code, "CHAT_LOGIN_REQUIRED");
});

test("logged-in users get 6 messages per Shanghai day, then see the daily limit", async () => {
  const { env } = makeEnv();
  const user = { id: "user-1" };
  const request = new Request("https://toai.work/api/chat", {
    headers: { "CF-Connecting-IP": "203.0.113.20" }
  });
  for (let i = 1; i <= USER_DAILY_LIMIT; i++) {
    const ticket = await consumeQuota(request, env, user);
    assert.equal(ticket.ok, true);
    assert.equal(ticket.remaining, USER_DAILY_LIMIT - i);
  }
  const blocked = await consumeQuota(request, env, user);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, "CHAT_DAILY_LIMIT");
  assert.equal(blocked.error, DAILY_LIMIT_MESSAGE);
});

test("paid entitlement is unused unless a future paid_until date is stored", async () => {
  const { env, sqlite } = makeEnv();
  await ensureQuotaTables(env.DB);
  sqlite.exec(`INSERT INTO chat_entitlement (user_id, paid_until) VALUES ('paid-user', '2099-01-01')`);
  const request = new Request("https://toai.work/api/chat");
  for (let i = 0; i < USER_DAILY_LIMIT + 2; i++) {
    const ticket = await consumeQuota(request, env, { id: "paid-user" });
    assert.equal(ticket.ok, true);
    assert.equal(ticket.paid, true);
  }
});

test("enabled chat GET issues a visitor cookie and reports remaining quota", async () => {
  const { env } = makeEnv();
  const res = await chatGet({
    request: new Request("https://toai.work/api/chat", { headers: { "CF-Connecting-IP": "203.0.113.30" } }),
    env
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.enabled, true);
  assert.equal(data.quota.remaining, ANON_LIMIT);
  assert.match(res.headers.get("Set-Cookie") || "", /aihub_chat_vid=/);
});

test("quota check happens before any xAI call", async () => {
  const { env } = makeEnv({ CHAT_DEV_MOCK: "", XAI_API_KEY: "test-key-must-not-be-used" });
  let cookie = "";
  for (let i = 0; i < ANON_LIMIT; i++) {
    const ticketEnv = { ...env, CHAT_DEV_MOCK: "1" };
    const res = await chatPost({
      request: chatRequest({ messages: [{ role: "user", content: "先用完" }] }, { cookie }),
      env: ticketEnv
    });
    cookie = cookieFrom(res) || cookie;
  }

  let called = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("xAI should not be called after quota is exhausted");
  };
  try {
    const blocked = await chatPost({
      request: chatRequest({ messages: [{ role: "user", content: "再问" }] }, { cookie }),
      env
    });
    assert.equal(blocked.status, 401);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
