-- 接口黑名单与“连续被限流拦截次数”（/api/chat、/api/transcribe 共用，按 IP 记录）。
-- 代码里也会在首次使用时用 CREATE TABLE IF NOT EXISTS 自动建表，所以漏跑迁移也不会让黑名单失效。
CREATE TABLE IF NOT EXISTS "api_ip_guard" (
  "ip" TEXT NOT NULL PRIMARY KEY,
  "streak" INTEGER NOT NULL DEFAULT 0,
  "blocked" INTEGER NOT NULL DEFAULT 0 CHECK ("blocked" IN (0, 1)),
  "blocked_at" TEXT,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
