// 同源检查：浏览器发起的 POST 会带 Origin，别的网站页面无法借用本站接口。
// 注意这不是登录认证，只能挡住随手盗用。
export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}

// 按 IP 的每分钟限流：使用 Cloudflare Workers 的 Rate Limiting 绑定（60 秒周期）。
// 绑定缺失或调用出错时放行（fail-open），只记日志，避免限流组件故障把聊天和语音一起弄挂。
// 注意：计数是近似的，并且按 Cloudflare 节点分别统计，不保证严格不超。
// 返回 "limited"（被限流拦住）、"allowed"（未被拦）或 "skipped"（限流组件不可用，放行但不计入连续次数）。
export async function rateLimitOutcome(request, limiter, scope) {
  if (!limiter || typeof limiter.limit !== "function") {
    console.warn(`rate limit binding missing for ${scope}; allowing request`);
    return "skipped";
  }
  const ip = clientIp(request);
  try {
    const { success } = await limiter.limit({ key: `${scope}:${ip}` });
    return success ? "allowed" : "limited";
  } catch (error) {
    console.error(`rate limit check failed for ${scope}`, String(error?.message ?? error));
    return "skipped";
  }
}

function tooManyResponse(seconds) {
  const s = Math.max(1, Math.ceil(seconds));
  const wait = s >= 60 ? `${Math.ceil(s / 60)} 分钟` : `${s} 秒`;
  return Response.json(
    { error: `请求太频繁，请 ${wait}后再试`, code: "RATE_LIMITED", retryAfter: s },
    { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(s) } }
  );
}

// ---------- 阶梯处罚：同一 IP 第 1 次被限流拦住停用 1 分钟，第 2 次停用 10 分钟，第 3 次永久拉黑 ----------
// “次”按被拦的轮次算：只有在没有处于停用期时，请求超过每分钟上限，才算新的一次并开始相应的停用。
// 停用期间继续发来的请求一律拒绝（429，提示剩余等待时间），不计入新的一次，也不会延长停用。
// 次数一直累计，不随时间清零；聊天和语音两个接口合在一起算。
// 存在已有的 D1 数据库（绑定 DB）里，持久保存，重启或换节点后仍然有效。
const SUSPEND_SECONDS = [60, 600];   // 第 1 次、第 2 次被拦后的停用时长
const BLOCK_AT_OFFENSE = 3;          // 第 3 次被拦：永久拉黑
const TABLE_SQL = `CREATE TABLE IF NOT EXISTS "api_ip_guard" (
  "ip" TEXT NOT NULL PRIMARY KEY,
  "streak" INTEGER NOT NULL DEFAULT 0,
  "blocked" INTEGER NOT NULL DEFAULT 0 CHECK ("blocked" IN (0, 1)),
  "blocked_at" TEXT,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "offenses" INTEGER NOT NULL DEFAULT 0,
  "suspended_until" INTEGER NOT NULL DEFAULT 0
)`;
// 旧版（连续 3 次拉黑）建的表没有下面两列，首次使用时补上。
const EXTRA_COLUMNS = [
  [`offenses`, `ALTER TABLE "api_ip_guard" ADD COLUMN "offenses" INTEGER NOT NULL DEFAULT 0`],
  [`suspended_until`, `ALTER TABLE "api_ip_guard" ADD COLUMN "suspended_until" INTEGER NOT NULL DEFAULT 0`],
];

let tableReady = null;
async function prepareTable(db) {
  await db.prepare(TABLE_SQL).run();
  const info = await db.prepare(`PRAGMA table_info("api_ip_guard")`).all();
  const have = new Set((info.results || []).map(c => c.name));
  for (const [name, sql] of EXTRA_COLUMNS) {
    if (have.has(name)) continue;
    try {
      await db.prepare(sql).run();
    } catch (error) {
      // 另一个请求可能刚好同时补上了这一列
      if (!/duplicate column/i.test(String(error?.message ?? error))) throw error;
    }
  }
}
function ensureTable(db) {
  if (!tableReady) {
    tableReady = prepareTable(db).catch(error => { tableReady = null; throw error; });
  }
  return tableReady;
}

function blockedResponse() {
  return Response.json(
    { error: "该 IP 因多次触发频率限制，已被永久禁止使用本站的聊天和语音接口", code: "IP_BLOCKED" },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}

async function readState(db, ip) {
  return db.prepare(`SELECT "offenses", "suspended_until", "blocked" FROM "api_ip_guard" WHERE "ip" = ?`).bind(ip).first();
}

// 把当前状态转换成要返回的拒绝响应；不需要拒绝时返回 null。
function rejectionFor(row, now) {
  if (!row) return null;
  if (Number(row.blocked) === 1) return blockedResponse();
  const until = Number(row.suspended_until) || 0;
  if (until > now) return tooManyResponse(until - now);
  return null;
}

// 记录新的一次被拦：offenses + 1，并按次数设置停用或拉黑。
// 只在该 IP 当前既没被拉黑、也不在停用期时才生效（WHERE 条件），所以同一轮里并发或连续的超限请求只会算一次。
async function recordOffense(db, ip, now) {
  const first = SUSPEND_SECONDS[0], second = SUSPEND_SECONDS[1];
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await db.prepare(
      `INSERT INTO "api_ip_guard" ("ip", "offenses", "suspended_until", "blocked", "blocked_at")
       VALUES (?1, 1, ?2 + ?3, 0, NULL)
       ON CONFLICT("ip") DO UPDATE SET
         "offenses" = "offenses" + 1,
         "suspended_until" = CASE WHEN "offenses" + 1 = 1 THEN ?2 + ?3 WHEN "offenses" + 1 = 2 THEN ?2 + ?4 ELSE "suspended_until" END,
         "blocked" = CASE WHEN "offenses" + 1 >= ?5 THEN 1 ELSE "blocked" END,
         "blocked_at" = CASE WHEN "offenses" + 1 >= ?5 AND "blocked" = 0 THEN CURRENT_TIMESTAMP ELSE "blocked_at" END,
         "updated_at" = CURRENT_TIMESTAMP
       WHERE "api_ip_guard"."blocked" = 0 AND "api_ip_guard"."suspended_until" <= ?2
       RETURNING "offenses", "suspended_until", "blocked"`
    ).bind(ip, now, first, second, BLOCK_AT_OFFENSE).first();
    if (row) {
      const n = Number(row.offenses);
      if (Number(row.blocked) === 1) {
        console.warn(`IP blocked permanently at rate-limit offense ${n}: ${ip}`);
        return blockedResponse();
      }
      return tooManyResponse(Number(row.suspended_until) - now);
    }
    // 没有更新：这一轮已经被别的请求记过了，或者已被拉黑。按当前状态回复，不重复计数。
    const current = await readState(db, ip);
    const rejection = rejectionFor(current, now);
    if (rejection) return rejection;
  }
  // 极端情况（例如状态刚好在读取之间到期）：仍然拒绝这次超限请求，按第 1 档提示。
  return tooManyResponse(SUSPEND_SECONDS[0]);
}

// 聊天和语音接口的统一入口：先查拉黑和停用，再做每分钟限流，超限时记录被拦轮次。
// 数据库出错时放行到每分钟限流（fail-open），只记日志；此时超限请求按“请 1 分钟后再试”回复。
export async function guardApi(request, env, limiter, scope) {
  const db = env.DB;
  const ip = clientIp(request);
  let dbOk = Boolean(db && typeof db.prepare === "function");
  if (!dbOk) console.warn("D1 binding DB missing; IP suspension and blacklist disabled");

  if (dbOk) {
    try {
      await ensureTable(db);
      const rejection = rejectionFor(await readState(db, ip), Math.floor(Date.now() / 1000));
      if (rejection) return rejection;
    } catch (error) {
      dbOk = false;
      console.error("IP guard lookup failed", String(error?.message ?? error));
    }
  }

  const outcome = await rateLimitOutcome(request, limiter, scope);
  if (outcome !== "limited") return null;
  if (!dbOk) return tooManyResponse(SUSPEND_SECONDS[0]);

  try {
    return await recordOffense(db, ip, Math.floor(Date.now() / 1000));
  } catch (error) {
    console.error("IP guard update failed", String(error?.message ?? error));
    return tooManyResponse(SUSPEND_SECONDS[0]);
  }
}
