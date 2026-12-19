// 网站助手免费额度。计数的是用户发给助手的消息，不是助手回复。
// 未登录：同一访客最多 3 条（HttpOnly cookie + D1）。同一 IP 也最多 3 条，避免清 cookie 或直接调接口绕过。
// 已登录：每个北京时间自然日最多 6 条。付费状态目前无法安全开通，表留空。

export const ANON_LIMIT = 3;
export const USER_DAILY_LIMIT = 6;
export const VISITOR_COOKIE = "aihub_chat_vid";

export const LOGIN_REQUIRED_MESSAGE = "未登录可以免费发送 3 条消息。请注册并登录后继续免费使用。";
export const DAILY_LIMIT_MESSAGE = "登录后每天可免费发送 6 条消息。你可以明天再来，或现在付费继续使用。";
export const QUOTA_UNAVAILABLE_MESSAGE = "助手额度暂时无法核对，请稍后再试。";

const VISITOR_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TABLE_SQL = [
  `CREATE TABLE IF NOT EXISTS "chat_anon_usage" (
    "visitor_id" TEXT NOT NULL PRIMARY KEY,
    "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
    "ip" TEXT,
    "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "chat_anon_ip" (
    "ip" TEXT NOT NULL PRIMARY KEY,
    "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
    "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "chat_user_daily" (
    "user_id" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
    "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("user_id", "day")
  )`,
  `CREATE TABLE IF NOT EXISTS "chat_entitlement" (
    "user_id" TEXT NOT NULL PRIMARY KEY,
    "paid_until" TEXT,
    "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`
];

const tablesReady = new WeakMap();

export function shanghaiDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}

function parseCookies(header) {
  const out = {};
  String(header || "").split(";").forEach(part => {
    const i = part.indexOf("=");
    if (i < 0) return;
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (key) out[key] = value;
  });
  return out;
}

async function hmacHex(secret, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  const left = String(a);
  const right = String(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export async function readVisitorId(request, env) {
  const raw = parseCookies(request.headers.get("Cookie"))[VISITOR_COOKIE];
  if (!raw) return null;
  const secret = env?.BETTER_AUTH_SECRET;
  if (secret) {
    const dot = raw.lastIndexOf(".");
    if (dot < 0) return null;
    const id = raw.slice(0, dot);
    const sig = raw.slice(dot + 1);
    if (!VISITOR_ID_RE.test(id)) return null;
    const expected = await hmacHex(secret, id);
    return timingSafeEqual(sig, expected) ? id : null;
  }
  return VISITOR_ID_RE.test(raw) ? raw : null;
}

export async function mintVisitorCookie(request, env, visitorId) {
  const secret = env?.BETTER_AUTH_SECRET;
  const value = secret ? `${visitorId}.${await hmacHex(secret, visitorId)}` : visitorId;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${VISITOR_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`;
}

export function attachCookie(response, cookie) {
  if (!cookie) return response;
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", cookie);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function prepareTables(db) {
  for (const sql of TABLE_SQL) await db.prepare(sql).run();
}

export function ensureQuotaTables(db) {
  let pending = tablesReady.get(db);
  if (!pending) {
    pending = prepareTables(db).catch(error => {
      tablesReady.delete(db);
      throw error;
    });
    tablesReady.set(db, pending);
  }
  return pending;
}

async function usedOf(db, sql, key) {
  const row = await db.prepare(sql).bind(key).first();
  return Number(row?.used) || 0;
}

async function takeCapped(db, insertSql, key, limit, extraBind = []) {
  const row = await db.prepare(insertSql).bind(key, ...extraBind, limit).first();
  return row ? Number(row.used) : null;
}

async function refundCapped(db, sql, key) {
  await db.prepare(sql).bind(key).run();
}

export async function isPaidUser(db, userId, day = shanghaiDay()) {
  if (!userId) return false;
  const row = await db.prepare(`SELECT "paid_until" FROM "chat_entitlement" WHERE "user_id" = ?`).bind(userId).first();
  const until = String(row?.paid_until || "").slice(0, 10);
  return Boolean(until && until >= day);
}

export async function readQuotaState(request, env, user) {
  const db = env?.DB;
  if (!db || typeof db.prepare !== "function") {
    return { ok: false, error: QUOTA_UNAVAILABLE_MESSAGE, code: "CHAT_QUOTA_UNAVAILABLE" };
  }
  await ensureQuotaTables(db);
  const day = shanghaiDay();
  if (user?.id) {
    const paid = await isPaidUser(db, user.id, day);
    const daily = await db.prepare(`SELECT "used" FROM "chat_user_daily" WHERE "user_id" = ? AND "day" = ?`).bind(user.id, day).first();
    const usedToday = Number(daily?.used) || 0;
    return {
      ok: true,
      loggedIn: true,
      paid,
      day,
      limit: paid ? null : USER_DAILY_LIMIT,
      used: usedToday,
      remaining: paid ? null : Math.max(0, USER_DAILY_LIMIT - usedToday)
    };
  }

  let visitorId = await readVisitorId(request, env);
  let setCookie = null;
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    setCookie = await mintVisitorCookie(request, env, visitorId);
  }
  const ip = clientIp(request);
  const visitorUsed = await usedOf(db, `SELECT "used" FROM "chat_anon_usage" WHERE "visitor_id" = ?`, visitorId);
  const ipUsed = ip === "unknown" ? 0 : await usedOf(db, `SELECT "used" FROM "chat_anon_ip" WHERE "ip" = ?`, ip);
  const used = Math.max(visitorUsed, ipUsed);
  return {
    ok: true,
    loggedIn: false,
    paid: false,
    visitorId,
    setCookie,
    ip,
    limit: ANON_LIMIT,
    used,
    remaining: Math.max(0, ANON_LIMIT - used)
  };
}

export async function consumeQuota(request, env, user) {
  const state = await readQuotaState(request, env, user);
  if (!state.ok) return state;
  const db = env.DB;

  if (state.loggedIn) {
    if (state.paid) return { ...state, consumed: false };
    const row = await db.prepare(
      `INSERT INTO "chat_user_daily" ("user_id", "day", "used", "updated_at")
       VALUES (?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT("user_id", "day") DO UPDATE SET
         "used" = "used" + 1,
         "updated_at" = CURRENT_TIMESTAMP
       WHERE "chat_user_daily"."used" < ?
       RETURNING "used"`
    ).bind(user.id, state.day, USER_DAILY_LIMIT).first();
    if (!row) {
      return {
        ok: false,
        loggedIn: true,
        paid: false,
        code: "CHAT_DAILY_LIMIT",
        error: DAILY_LIMIT_MESSAGE,
        day: state.day,
        limit: USER_DAILY_LIMIT,
        used: USER_DAILY_LIMIT,
        remaining: 0
      };
    }
    const used = Number(row.used);
    return { ...state, consumed: true, used, remaining: Math.max(0, USER_DAILY_LIMIT - used) };
  }

  if (state.remaining <= 0) {
    return {
      ok: false,
      loggedIn: false,
      code: "CHAT_LOGIN_REQUIRED",
      error: LOGIN_REQUIRED_MESSAGE,
      visitorId: state.visitorId,
      setCookie: state.setCookie,
      limit: ANON_LIMIT,
      used: ANON_LIMIT,
      remaining: 0
    };
  }

  const visitorUsed = await takeCapped(
    db,
    `INSERT INTO "chat_anon_usage" ("visitor_id", "used", "ip", "updated_at")
     VALUES (?, 1, ?, CURRENT_TIMESTAMP)
     ON CONFLICT("visitor_id") DO UPDATE SET
       "used" = "used" + 1,
       "ip" = excluded.ip,
       "updated_at" = CURRENT_TIMESTAMP
     WHERE "chat_anon_usage"."used" < ?
     RETURNING "used"`,
    state.visitorId,
    ANON_LIMIT,
    [state.ip]
  );
  if (visitorUsed == null) {
    return {
      ok: false,
      loggedIn: false,
      code: "CHAT_LOGIN_REQUIRED",
      error: LOGIN_REQUIRED_MESSAGE,
      visitorId: state.visitorId,
      setCookie: state.setCookie,
      limit: ANON_LIMIT,
      used: ANON_LIMIT,
      remaining: 0
    };
  }

  if (state.ip !== "unknown") {
    const ipUsed = await takeCapped(
      db,
      `INSERT INTO "chat_anon_ip" ("ip", "used", "updated_at")
       VALUES (?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT("ip") DO UPDATE SET
         "used" = "used" + 1,
         "updated_at" = CURRENT_TIMESTAMP
       WHERE "chat_anon_ip"."used" < ?
       RETURNING "used"`,
      state.ip,
      ANON_LIMIT
    );
    if (ipUsed == null) {
      await refundCapped(db, `UPDATE "chat_anon_usage" SET "used" = MAX("used" - 1, 0), "updated_at" = CURRENT_TIMESTAMP WHERE "visitor_id" = ?`, state.visitorId);
      return {
        ok: false,
        loggedIn: false,
        code: "CHAT_LOGIN_REQUIRED",
        error: LOGIN_REQUIRED_MESSAGE,
        visitorId: state.visitorId,
        setCookie: state.setCookie,
        limit: ANON_LIMIT,
        used: ANON_LIMIT,
        remaining: 0
      };
    }
  }

  const used = Math.max(visitorUsed, state.ip === "unknown" ? visitorUsed : await usedOf(db, `SELECT "used" FROM "chat_anon_ip" WHERE "ip" = ?`, state.ip));
  return {
    ...state,
    consumed: true,
    used,
    remaining: Math.max(0, ANON_LIMIT - used)
  };
}

export async function refundQuota(env, user, ticket) {
  const db = env?.DB;
  if (!db || !ticket?.consumed) return;
  await ensureQuotaTables(db);
  if (user?.id) {
    await db.prepare(
      `UPDATE "chat_user_daily" SET "used" = MAX("used" - 1, 0), "updated_at" = CURRENT_TIMESTAMP WHERE "user_id" = ? AND "day" = ?`
    ).bind(user.id, ticket.day || shanghaiDay()).run();
    return;
  }
  if (ticket.visitorId) {
    await refundCapped(db, `UPDATE "chat_anon_usage" SET "used" = MAX("used" - 1, 0), "updated_at" = CURRENT_TIMESTAMP WHERE "visitor_id" = ?`, ticket.visitorId);
  }
  if (ticket.ip && ticket.ip !== "unknown") {
    await refundCapped(db, `UPDATE "chat_anon_ip" SET "used" = MAX("used" - 1, 0), "updated_at" = CURRENT_TIMESTAMP WHERE "ip" = ?`, ticket.ip);
  }
}

export function quotaPublicView(state) {
  if (!state) return null;
  return {
    loggedIn: Boolean(state.loggedIn),
    paid: Boolean(state.paid),
    limit: state.limit ?? null,
    used: state.used ?? 0,
    remaining: state.remaining ?? null,
    day: state.day || null,
    anonLimit: ANON_LIMIT,
    dailyLimit: USER_DAILY_LIMIT
  };
}

export function quotaDeniedResponse(result) {
  const status = result.code === "CHAT_LOGIN_REQUIRED" ? 401 : result.code === "CHAT_DAILY_LIMIT" ? 402 : 503;
  return Response.json(
    { error: result.error, code: result.code, quota: quotaPublicView(result) },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}
