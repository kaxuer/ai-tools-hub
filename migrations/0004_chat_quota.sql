-- 网站助手免费额度。未登录按访客 cookie 计数；登录后按账号 + 北京时间日期计数。
-- 付费状态表先建好，但本迁移和当前代码都不会把任何人标成已付费。
CREATE TABLE IF NOT EXISTS "chat_anon_usage" (
  "visitor_id" TEXT NOT NULL PRIMARY KEY,
  "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
  "ip" TEXT,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "chat_anon_ip" (
  "ip" TEXT NOT NULL PRIMARY KEY,
  "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "chat_user_daily" (
  "user_id" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "used" INTEGER NOT NULL DEFAULT 0 CHECK ("used" >= 0),
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("user_id", "day")
);

CREATE TABLE IF NOT EXISTS "chat_entitlement" (
  "user_id" TEXT NOT NULL PRIMARY KEY,
  "paid_until" TEXT,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
