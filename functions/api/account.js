import { createAuth } from "../../src/auth.js";
import { isSameOrigin, json, readJson } from "../_lib/http.js";

export async function onRequestGet({ request, env }) {
  const result = await createAuth(env).api.getSession({ headers: request.headers });
  if (!result) return json({ error: "Authentication required" }, 401);
  return json({ user: result.user });
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request, env)) return json({ error: "Invalid request origin" }, 403);
  const result = await createAuth(env).api.getSession({ headers: request.headers });
  if (!result) return json({ error: "Authentication required" }, 401);

  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length < 1 || name.length > 80) {
    return json({ error: "Name must be between 1 and 80 characters" }, 400);
  }

  await env.DB.prepare("UPDATE user SET name = ?, updatedAt = ? WHERE id = ?")
    .bind(name, Date.now(), result.user.id)
    .run();

  return json({ user: { ...result.user, name } });
}
