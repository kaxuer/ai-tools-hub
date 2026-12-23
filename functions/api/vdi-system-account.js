import { createAuth } from "../../src/auth.js";
import {
  ensureVdiSystemAccountTable,
  hashSystemPassword,
  publicSystemAccount,
  validateSystemAccountInput
} from "../../src/vdi-system-account.js";
import { isSameOrigin, json, readJson } from "../_lib/http.js";

async function getUser(request, env) {
  const result = await createAuth(env).api.getSession({ headers: request.headers });
  return result?.user ?? null;
}

async function readAccount(env, userId) {
  await ensureVdiSystemAccountTable(env.DB);
  return env.DB.prepare(
    `SELECT os, username, display_name FROM "vdi_system_account" WHERE user_id = ?`
  ).bind(userId).first();
}

export async function onRequestGet({ request, env }) {
  const user = await getUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);
  if (!env.DB) return json({ error: "系统账号暂时无法读取" }, 503);

  const row = await readAccount(env, user.id);
  if (!row) return json({ created: false, account: null });
  return json({ created: true, account: publicSystemAccount(row) });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request, env)) return json({ error: "Invalid request origin" }, 403);
  const user = await getUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);
  if (!env.DB) return json({ error: "系统账号暂时无法保存" }, 503);

  const existing = await readAccount(env, user.id);
  if (existing) {
    return json({ created: true, account: publicSystemAccount(existing) });
  }

  const parsed = validateSystemAccountInput(await readJson(request));
  if (parsed.error) return json({ error: parsed.error }, 400);

  const passwordHash = await hashSystemPassword(parsed.password);
  await env.DB.prepare(
    `INSERT INTO "vdi_system_account" (user_id, os, username, display_name, password_hash, created_at, updated_at)
     VALUES (?, 'linux', ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
  ).bind(user.id, parsed.username, parsed.displayName || null, passwordHash).run();

  return json({
    created: true,
    account: publicSystemAccount({
      os: "linux",
      username: parsed.username,
      display_name: parsed.displayName
    })
  });
}
