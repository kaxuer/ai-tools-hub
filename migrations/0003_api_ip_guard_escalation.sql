-- 阶梯处罚：同一 IP 第 1 次被限流拦住停用 1 分钟，第 2 次停用 10 分钟，第 3 次永久拉黑（取代“连续 3 次被拦拉黑”）。
-- offenses：累计被拦轮次（停用期间的请求不计入；不随时间清零；聊天和语音合算）。
-- suspended_until：停用截止时间（Unix 秒），0 表示当前没有停用。
-- 旧列 streak 不再使用，保留不动。
-- 代码首次使用时也会自动建表或补上这两列，所以漏跑迁移也不会让规则失效。
ALTER TABLE "api_ip_guard" ADD COLUMN "offenses" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "api_ip_guard" ADD COLUMN "suspended_until" INTEGER NOT NULL DEFAULT 0;
