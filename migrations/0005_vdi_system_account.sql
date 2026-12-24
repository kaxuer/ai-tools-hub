-- LINUX 云电脑的系统账号。绑定网站登录用户；密码只存哈希，接口不回传密码。
CREATE TABLE IF NOT EXISTS "vdi_system_account" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "os" TEXT NOT NULL DEFAULT 'linux',
  "username" TEXT NOT NULL,
  "display_name" TEXT,
  "password_hash" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
