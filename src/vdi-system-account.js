/** LINUX 云电脑系统账号：校验、密码哈希，以及对外可见字段。 */

export const VDI_SYSTEM_ACCOUNT_TABLE_SQL = `CREATE TABLE IF NOT EXISTS "vdi_system_account" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "os" TEXT NOT NULL DEFAULT 'linux',
  "username" TEXT NOT NULL,
  "display_name" TEXT,
  "password_hash" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

const USERNAME_RE = /^[a-z_][a-z0-9_-]{0,31}$/;
const PBKDF2_ITERATIONS = 100000;
const encoder = new TextEncoder();

export function publicSystemAccount(row) {
  if (!row) return null;
  return {
    os: row.os || "linux",
    username: row.username,
    displayName: row.display_name || row.displayName || ""
  };
}

export function validateSystemAccountInput(body) {
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const confirmPassword = typeof body?.confirmPassword === "string" ? body.confirmPassword : "";

  if (!USERNAME_RE.test(username)) {
    return { error: "系统用户名须以小写字母或下划线开头，只能包含小写字母、数字、下划线和短横线，最长 32 位。" };
  }
  if (displayName.length > 80) {
    return { error: "系统显示名称最长 80 个字符。" };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "系统密码长度须为 8 到 128 位。" };
  }
  if (password !== confirmPassword) {
    return { error: "两次输入的系统密码不一致。" };
  }
  return { username, displayName, password };
}

function bytesToBase64(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

export async function hashSystemPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

export async function ensureVdiSystemAccountTable(db) {
  await db.prepare(VDI_SYSTEM_ACCOUNT_TABLE_SQL).run();
}
